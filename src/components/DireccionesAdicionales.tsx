import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import { useExtentionsStore } from '@/zustand/extentions';
import InputPro from '@/components/InputPro';
import SelectUbigeo from '@/components/Select/SelectUbigeo';

/**
 * Otras direcciones de un cliente o proveedor (22-11). La principal es la
 * fiscal, la que da SUNAT (campo Dirección del formulario); aquí se guardan
 * almacenes, obras o sucursales, que luego se eligen con un clic como punto de
 * llegada en la guía de remisión. Solo con el cliente ya creado: necesita su id.
 */
export interface DireccionCliente {
    id: number | null;
    etiqueta: string | null;
    direccion: string;
    ubigeo: string | null;
    principal: boolean;
}

const unwrap = (r: any) => r?.data?.data ?? r?.data;

export const direccionesCliente = {
    listar: async (clienteId: number): Promise<DireccionCliente[]> => unwrap(await apiClient.get(`/clientes/${clienteId}/direcciones`)) ?? [],
    agregar: async (clienteId: number, d: { etiqueta?: string; direccion: string; ubigeo?: string }) =>
        unwrap(await apiClient.post(`/clientes/${clienteId}/direcciones`, d)),
    quitar: async (clienteId: number, id: number) => unwrap(await apiClient.delete(`/clientes/${clienteId}/direcciones/${id}`)),
};

export default function DireccionesAdicionales({ clienteId }: { clienteId?: number | null }) {
    const { alert } = useAlertStore();
    const { ubigeos } = useExtentionsStore();
    const [lista, setLista] = useState<DireccionCliente[]>([]);
    const [abierto, setAbierto] = useState(false);
    const [etiqueta, setEtiqueta] = useState('');
    const [direccion, setDireccion] = useState('');
    const [ubigeo, setUbigeo] = useState<{ codigo: string; texto: string } | null>(null);
    const [guardando, setGuardando] = useState(false);

    const cargar = useCallback(async () => {
        if (!clienteId) return;
        try { setLista(await direccionesCliente.listar(clienteId)); } catch { /* sin direcciones extra */ }
    }, [clienteId]);
    useEffect(() => { void cargar(); }, [cargar]);

    if (!clienteId) {
        return (
            <p className="text-[11px] text-gray-400" data-testid="direcciones-adicionales-nuevo">
                Después de guardarlo podrás agregarle otras direcciones (almacén, obra, sucursal).
            </p>
        );
    }

    const adicionales = lista.filter((d) => !d.principal);
    const textoUbigeo = (codigo?: string | null) => {
        const u: any = (ubigeos as any[])?.find((x: any) => String(x.codigo).padStart(6, '0') === String(codigo ?? '').padStart(6, '0'));
        return u ? `${u.departamento}/${String(u.provincia).trim()}/${u.distrito}` : '';
    };

    const agregar = async () => {
        if (!direccion.trim()) { alert('Escribe la dirección.', 'warning'); return; }
        setGuardando(true);
        try {
            await direccionesCliente.agregar(clienteId, {
                etiqueta: etiqueta.trim() || undefined,
                direccion: direccion.trim(),
                ubigeo: ubigeo ? String(ubigeo.codigo).padStart(6, '0') : undefined,
            });
            setEtiqueta(''); setDireccion(''); setUbigeo(null); setAbierto(false);
            await cargar();
            alert('Dirección guardada', 'success');
        } catch (e: any) {
            alert(e?.response?.data?.message || 'No se pudo guardar la dirección.', 'error');
        } finally {
            setGuardando(false);
        }
    };

    const quitar = async (id: number) => {
        try {
            await direccionesCliente.quitar(clienteId, id);
            await cargar();
        } catch (e: any) {
            alert(e?.response?.data?.message || 'No se pudo quitar la dirección.', 'error');
        }
    };

    return (
        <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-slate-700" data-testid="direcciones-adicionales">
            <div className="flex items-center gap-2">
                <Icon icon="solar:map-point-add-bold-duotone" className="text-base text-emerald-500" />
                <p className="flex-1 text-xs font-bold text-gray-700 dark:text-gray-200">Otras direcciones</p>
                {!abierto && (
                    <button type="button" onClick={() => setAbierto(true)} className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400" data-testid="direccion-agregar">
                        + Agregar
                    </button>
                )}
            </div>
            <p className="text-[11px] leading-4 text-gray-400">La fiscal es la de arriba (la de SUNAT). Aquí guarda almacenes, obras o sucursales: en la guía de remisión las eliges con un clic.</p>
            {adicionales.length > 0 && (
                <ul className="space-y-1.5">
                    {adicionales.map((d) => (
                        <li key={d.id} className="flex items-start gap-2 rounded-lg bg-gray-50 px-2.5 py-2 text-xs dark:bg-slate-800/60">
                            <div className="min-w-0 flex-1">
                                {d.etiqueta && <p className="font-bold text-gray-700 dark:text-gray-200">{d.etiqueta}</p>}
                                <p className="text-gray-600 dark:text-gray-300">{d.direccion}</p>
                                {d.ubigeo && <p className="text-[11px] text-gray-400">{textoUbigeo(d.ubigeo) || d.ubigeo}</p>}
                            </div>
                            <button type="button" onClick={() => void quitar(d.id!)} title="Quitar" className="shrink-0 text-gray-400 hover:text-red-500">
                                <Icon icon="solar:trash-bin-minimalistic-linear" width={16} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {abierto && (
                <div className="space-y-2 rounded-lg border border-dashed border-gray-300 p-2.5 dark:border-slate-600">
                    <InputPro autocomplete="off" value={etiqueta} name="etiquetaDireccion" onChange={(e: any) => setEtiqueta(e.target.value)} isLabel label="Nombre (opcional) — ej. Almacén, Obra Chincha" />
                    <InputPro autocomplete="off" value={direccion} name="direccionAdicional" onChange={(e: any) => setDireccion(e.target.value)} isLabel label="Dirección" />
                    <SelectUbigeo
                        value={ubigeo?.texto ?? ''}
                        defaultValue={ubigeo?.texto ?? ''}
                        isSearch
                        options={ubigeos}
                        name="ubigeoDireccionAdicional"
                        id="ubigeoDireccionAdicional"
                        onChange={(codigo: any, texto: string) => setUbigeo({ codigo: String(codigo), texto })}
                        label="Ubigeo (para la guía de remisión)"
                    />
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setAbierto(false)} className="h-8 rounded-lg px-3 text-xs font-bold text-gray-500">Cancelar</button>
                        <button type="button" onClick={() => void agregar()} disabled={guardando} className="h-8 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white disabled:opacity-50" data-testid="direccion-guardar">
                            {guardando ? 'Guardando…' : 'Guardar dirección'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
