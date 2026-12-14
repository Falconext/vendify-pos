import { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import useAlertStore from '@/zustand/alert';
import { descargarArchivo } from '@/utils/descargarArchivo';

export type FormatoExport = 'xlsx' | 'pdf';

interface Props {
    /**
     * Endpoint del backend que devuelve el archivo. Recibe `formato=xlsx|pdf`
     * junto con `params`.
     */
    endpoint?: string;
    /**
     * Filtros ACTIVOS de la pantalla. Función para que se lean en el momento del
     * clic: así el archivo sale con lo que se ve, no con lo que había al montar.
     */
    params?: Record<string, unknown> | (() => Record<string, unknown>);
    /** Nombre del archivo sin extensión. */
    nombre?: string;
    /**
     * En vez de `endpoint`: la pantalla exporta por su cuenta. Devuelve el
     * mensaje de error, o nada si salió bien.
     */
    onExportar?: (formato: FormatoExport) => Promise<string | null | void>;
    /** Qué formatos ofrece (por defecto los dos). */
    formatos?: FormatoExport[];
    etiqueta?: string;
    disabled?: boolean;
    className?: string;
    /** Prefijo de los data-testid (`<testId>`, `<testId>-xlsx`, `<testId>-pdf`). */
    testId?: string;
}

const OPCIONES: Record<FormatoExport, { texto: string; icono: string; color: string }> = {
    xlsx: { texto: 'Excel', icono: 'solar:document-add-bold-duotone', color: 'text-emerald-500' },
    pdf: { texto: 'PDF', icono: 'solar:file-text-bold-duotone', color: 'text-rose-500' },
};

/**
 * Botón "Exportar" con menú Excel / PDF. Descarga del backend con los filtros
 * que la pantalla tenga activos y avisa si falla.
 */
export default function BotonExportar({
    endpoint,
    params,
    nombre = 'reporte',
    onExportar,
    formatos = ['xlsx', 'pdf'],
    etiqueta = 'Exportar',
    disabled = false,
    className = '',
    testId = 'btn-exportar',
}: Props) {
    const { alert } = useAlertStore();
    const [abierto, setAbierto] = useState(false);
    const [exportando, setExportando] = useState<FormatoExport | null>(null);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!abierto) return;
        const cerrar = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
        };
        document.addEventListener('mousedown', cerrar);
        return () => document.removeEventListener('mousedown', cerrar);
    }, [abierto]);

    const exportar = async (formato: FormatoExport) => {
        setAbierto(false);
        if (exportando) return;
        setExportando(formato);
        try {
            let error: string | null | void = null;
            if (onExportar) {
                error = await onExportar(formato);
            } else if (endpoint) {
                const filtros = typeof params === 'function' ? params() : (params ?? {});
                error = await descargarArchivo(endpoint, `${nombre}.${formato}`, {
                    params: { ...filtros, formato },
                });
            }
            if (error) alert(error, 'error');
        } catch {
            alert('No se pudo exportar', 'error');
        } finally {
            setExportando(null);
        }
    };

    return (
        <div className={`relative inline-block ${className}`} ref={ref}>
            <button
                type="button"
                onClick={() => setAbierto((v) => !v)}
                disabled={disabled || exportando !== null}
                data-testid={testId}
                aria-haspopup="menu"
                aria-expanded={abierto}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-200 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-slate-700 transition disabled:opacity-50"
                title="Exportar lo que se ve, con los filtros activos"
            >
                <Icon icon={exportando ? 'svg-spinners:180-ring' : 'solar:download-minimalistic-bold-duotone'} className="text-lg" />
                {exportando ? 'Exportando…' : etiqueta}
                <Icon icon={abierto ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} width={14} />
            </button>
            {abierto && (
                <div role="menu" className="absolute right-0 mt-2 w-40 bg-white dark:bg-[#1E2435] border border-gray-100 dark:border-slate-700 rounded-xl shadow-lg z-50 overflow-hidden py-1">
                    {formatos.map((f) => (
                        <button
                            key={f}
                            type="button"
                            role="menuitem"
                            onClick={() => void exportar(f)}
                            data-testid={`${testId}-${f}`}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                        >
                            <Icon icon={OPCIONES[f].icono} className={`text-lg ${OPCIONES[f].color}`} />
                            <span className="flex-1 text-left">{OPCIONES[f].texto}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
