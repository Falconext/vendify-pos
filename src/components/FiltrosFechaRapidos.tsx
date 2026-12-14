import { RANGOS_RAPIDOS, rangoActivo, rangoRapido } from '@/utils/rangosFecha';
import { useOpcionVenta } from '@/utils/opcionesVentaEmpresa';

/**
 * Botones Hoy / Ayer / Esta semana / Este mes junto a los calendarios de las
 * listas de ventas. Solo con la opción `filtrosFechaRapidos` de la empresa;
 * cambian las mismas fechas que los calendarios.
 */
export default function FiltrosFechaRapidos({ inicio, fin, onCambiar, className = '' }: {
    inicio: string;
    fin: string;
    onCambiar: (inicio: string, fin: string) => void;
    className?: string;
}) {
    const activa = useOpcionVenta('filtrosFechaRapidos');
    if (!activa) return null;
    const marcado = rangoActivo(inicio, fin);
    return (
        <div className={`flex flex-wrap items-center gap-2 ${className}`} data-testid="rangos-rapidos">
            {RANGOS_RAPIDOS.map(({ id, label }) => (
                <button
                    key={id}
                    type="button"
                    data-testid={`rango-${id}`}
                    aria-pressed={marcado === id}
                    onClick={() => {
                        const r = rangoRapido(id);
                        onCambiar(r.inicio, r.fin);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${marcado === id
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-violet-300 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200'}`}
                >
                    {label}
                </button>
            ))}
        </div>
    );
}
