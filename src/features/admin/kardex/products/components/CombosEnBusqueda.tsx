import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { get } from '@/utils/fetch';
import { useDebounce } from '@/hooks/useDebounce';

export interface ComboEnBusqueda {
    id: number;
    nombre: string;
    imagenUrl?: string | null;
    precioCombo: number;
    precioRegular: number;
    /** Combos completos que se pueden armar con el stock de sus productos. */
    stockDisponible: number;
    items: { productoId: number; codigo?: string | null; descripcion: string; cantidad: number; stock: number }[];
}

/** El servidor viejo (sin /combos/buscar) responde 400 por `:id`: sin combos, sin error. */
export const combosDeRespuesta = (resp: any): ComboEnBusqueda[] =>
    resp?.code === 1 && Array.isArray(resp.data) ? resp.data : [];

const MIN_LETRAS = 2;

/**
 * Los combos viven aparte de los productos, así que el buscador de Productos no
 * los traía: el vendedor buscaba "horno" y no veía el kit que lo lleva. Este
 * bloque los muestra junto a la tabla, con cuántos se pueden armar.
 */
export default function CombosEnBusqueda({ busqueda, sedeId }: { busqueda: string; sedeId: number | null }) {
    const termino = useDebounce(busqueda.trim(), 600);
    const [verTodos, setVerTodos] = useState(false);
    const [combos, setCombos] = useState<ComboEnBusqueda[]>([]);
    const [abierto, setAbierto] = useState<number | null>(null);

    const buscar = termino.length >= MIN_LETRAS;
    const activo = buscar || verTodos;

    useEffect(() => {
        if (!activo) { setCombos([]); return; }
        let vigente = true;
        const params = new URLSearchParams({ search: buscar ? termino : '', sedeId: sedeId ? String(sedeId) : 'todas' });
        get(`combos/buscar?${params}`)
            .then((resp: any) => { if (vigente) setCombos(combosDeRespuesta(resp)); })
            .catch(() => { if (vigente) setCombos([]); });
        return () => { vigente = false; };
    }, [activo, buscar, termino, sedeId]);

    return (
        <div className="px-4 sm:px-5 pt-3" data-testid="combos-en-busqueda">
            {!buscar && (
                <button
                    type="button"
                    onClick={() => setVerTodos(v => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 dark:border-violet-500/30 bg-violet-50 dark:bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-500/20 transition-colors"
                    data-testid="combos-ver-todos"
                >
                    <Icon icon="solar:box-bold-duotone" className="text-sm" />
                    {verTodos ? 'Ocultar combos' : 'Ver combos / packs'}
                </button>
            )}

            {activo && combos.length === 0 && verTodos && !buscar && (
                <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">No hay combos activos.</p>
            )}

            {activo && combos.length > 0 && (
                <div className={`${buscar ? '' : 'mt-3 '}rounded-xl border border-violet-100 dark:border-violet-500/20 bg-violet-50/40 dark:bg-violet-500/5`}>
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-violet-100 dark:border-violet-500/20">
                        <Icon icon="solar:box-bold-duotone" className="text-violet-600 dark:text-violet-400" />
                        <span className="text-xs font-bold text-violet-700 dark:text-violet-300">
                            {combos.length} combo{combos.length !== 1 ? 's' : ''}{buscar ? ` con "${termino}"` : ''}
                        </span>
                        <span className="text-[11px] text-gray-400 dark:text-gray-500">Stock = combos completos que se pueden armar</span>
                    </div>
                    <ul className="divide-y divide-violet-100 dark:divide-violet-500/10 max-h-72 overflow-y-auto">
                        {combos.map(c => (
                            <li key={c.id} data-testid="combo-fila">
                                <button
                                    type="button"
                                    onClick={() => setAbierto(abierto === c.id ? null : c.id)}
                                    className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-violet-50 dark:hover:bg-violet-500/10"
                                >
                                    {c.imagenUrl
                                        ? <img src={c.imagenUrl} alt="" className="h-8 w-8 rounded-md object-cover shrink-0" />
                                        : <span className="h-8 w-8 rounded-md bg-violet-100 dark:bg-violet-500/20 flex items-center justify-center shrink-0"><Icon icon="solar:box-linear" className="text-violet-500" /></span>}
                                    <span className="flex-1 min-w-0">
                                        <span className="block truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{c.nombre}</span>
                                        <span className="block text-[11px] text-gray-500 dark:text-gray-400">{c.items.length} producto{c.items.length !== 1 ? 's' : ''}</span>
                                    </span>
                                    <span className="text-sm font-bold text-gray-800 dark:text-gray-100 whitespace-nowrap">S/ {Number(c.precioCombo).toFixed(2)}</span>
                                    <span
                                        data-testid="combo-stock"
                                        className={`min-w-[64px] text-center rounded-full px-2 py-0.5 text-xs font-bold ${c.stockDisponible > 0
                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                            : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'}`}
                                    >
                                        {c.stockDisponible > 0 ? `${c.stockDisponible} disp.` : 'Sin stock'}
                                    </span>
                                    <Icon icon={abierto === c.id ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} className="text-gray-400" />
                                </button>
                                {abierto === c.id && (
                                    <ul className="px-3 pb-2 pl-14 space-y-0.5" data-testid="combo-items">
                                        {c.items.map(i => (
                                            <li key={i.productoId} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                                                <span className="font-semibold">{i.cantidad}×</span>
                                                <span className="flex-1 truncate">{i.descripcion}</span>
                                                <span className={i.stock >= i.cantidad ? 'text-gray-500 dark:text-gray-400' : 'text-red-600 dark:text-red-400 font-semibold'}>
                                                    stock {i.stock}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
