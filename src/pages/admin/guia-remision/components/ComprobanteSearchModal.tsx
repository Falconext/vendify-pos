import { useState, useEffect } from "react";
import Modal from "@/components/Modal";
import InputPro from "@/components/InputPro";
import Button from "@/components/Button";
import { useInvoiceStore } from "@/zustand/invoices";
import { useDebounce } from "@/hooks/useDebounce";

interface IProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (comprobante: any) => void;
}

/**
 * Documentos de los que sale la guía: factura/boleta, y también la nota de
 * pedido o de venta (PUNTO FERRETERO 19-11: al cliente que no pide boleta se le
 * despacha con la guía desde su nota de pedido). Se busca por serie-número,
 * nombre o DNI/RUC del cliente.
 */
const TIPOS = [
    { key: "FORMAL", label: "Factura / Boleta", params: { tipoComprobante: "FORMAL" } },
    { key: "NP", label: "Nota de pedido", params: { tipoComprobante: "INFORMAL", tipoDoc: "NP" } },
    { key: "NV", label: "Nota de venta", params: { tipoComprobante: "INFORMAL", tipoDoc: "NV" } },
] as const;

/** Selector de documentos para precargar la guía (destinatario, llegada e ítems). */
const ComprobanteSearchModal = ({ isOpen, onClose, onSelect }: IProps) => {
    const { getAllInvoices, invoices } = useInvoiceStore();
    const [searchTerm, setSearchTerm] = useState("");
    const [tipo, setTipo] = useState<(typeof TIPOS)[number]["key"]>("FORMAL");
    const debouncedSearchTerm = useDebounce(searchTerm, 500);
    const [isLoading, setIsLoading] = useState(false);

    const handleSearch = async (query: string) => {
        setIsLoading(true);
        await getAllInvoices({
            ...(TIPOS.find((t) => t.key === tipo)?.params ?? TIPOS[0].params),
            search: query,
            page: 1,
            limit: 20,
        });
        setIsLoading(false);
    };

    useEffect(() => {
        if (isOpen) handleSearch(debouncedSearchTerm);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, debouncedSearchTerm, tipo]);

    return (
        <Modal
            isOpenModal={isOpen}
            closeModal={onClose}
            title="Importar desde un documento"
            width="640px"
        >
            <div className="p-4">
                <div className="flex flex-wrap gap-2 mb-3">
                    {TIPOS.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setTipo(t.key)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${tipo === t.key
                                ? "bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-gray-900 dark:border-white"
                                : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50 dark:bg-slate-900 dark:text-gray-300 dark:border-slate-700"}`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                <div className="mb-4">
                    <InputPro
                        label="Buscar por número, nombre o DNI/RUC del cliente"
                        name="search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Ej: NP01-25, Juan Pérez o 45879632"
                        isLabel
                    />
                </div>

                <div className="overflow-y-auto max-h-[420px] border dark:border-slate-800 rounded-lg">
                    {isLoading ? (
                        <div className="p-4 text-center dark:text-gray-400">Cargando...</div>
                    ) : invoices && invoices.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[520px] text-sm text-left">
                                <thead className="text-xs text-gray-700 dark:text-gray-200 uppercase bg-gray-50 dark:bg-slate-800">
                                    <tr>
                                        <th className="px-4 py-3">Comprobante</th>
                                        <th className="px-4 py-3">Cliente</th>
                                        <th className="px-4 py-3">Acción</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {invoices.map((c: any) => (
                                        <tr key={c.id} className="bg-white dark:bg-[#111827] border-b dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
                                            <td className="px-4 py-3 font-medium dark:text-white">
                                                <span className="block">{c.serie}-{String(c.correlativo).padStart(8, "0")}</span>
                                                <span className="text-[11px] text-gray-400 uppercase">{c.comprobante}</span>
                                            </td>
                                            <td className="px-4 py-3 dark:text-gray-300">
                                                <span className="block">{c.cliente?.nombre || "—"}</span>
                                                <span className="text-[11px] text-gray-400">{c.cliente?.nroDoc || ""}</span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Button
                                                    size="sm"
                                                    color="secondary"
                                                    onClick={() => {
                                                        onSelect(c);
                                                        onClose();
                                                    }}
                                                >
                                                    Usar
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="p-4 text-center text-gray-500 dark:text-gray-400">
                            No se encontraron documentos
                        </div>
                    )}
                </div>

                <div className="flex justify-end mt-4">
                    <Button color="gray" onClick={onClose}>Cerrar</Button>
                </div>
            </div>
        </Modal>
    );
};

export default ComprobanteSearchModal;
