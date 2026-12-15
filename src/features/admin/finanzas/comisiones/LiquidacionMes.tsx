import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { get, put } from '@/utils/fetch';
import useAlertStore from '@/zustand/alert';

interface FilaLiquidacion {
    vendedorId: number;
    nombre: string;
    sueldoFijo: number;
    comisiones: number;
    comisionesPendientes: number;
    totalAPagar: number;
}

interface Liquidacion {
    mes: number;
    anio: number;
    filas: FilaLiquidacion[];
    totales: { sueldos: number; comisiones: number; totalAPagar: number };
    otros: Array<{ id: number; nombre: string }>;
}

const soles = (n: number) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const INPUT = 'h-9 w-28 rounded-lg border border-gray-200 bg-white px-2 text-right text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white';

/**
 * Lo que se le paga a cada vendedor en el mes: sueldo fijo + comisiones. El
 * sueldo se edita acá mismo; las comisiones salen de las ventas del mes.
 */
export default function LiquidacionMes({ mes, anio, label, recarga }: { mes: number; anio: number; label: string; recarga: number }) {
    const alertFn = useAlertStore((s) => s.alert);
    const [data, setData] = useState<Liquidacion | null>(null);
    const [editando, setEditando] = useState<{ id: number; valor: string } | null>(null);
    const [agregarId, setAgregarId] = useState('');
    const [guardando, setGuardando] = useState(false);

    const cargar = useCallback(
        () =>
            get<Liquidacion>(`/comisiones/liquidacion?mes=${mes}&anio=${anio}`)
                .then((r) => setData(r.data ?? null))
                .catch(() => setData(null)),
        [mes, anio],
    );

    useEffect(() => { void cargar(); }, [cargar, recarga]);

    const guardarSueldo = async (id: number, valor: string) => {
        const n = valor.trim() === '' ? null : Number(valor);
        if (n !== null && (!Number.isFinite(n) || n < 0)) {
            alertFn('Pon un sueldo válido (0 o más)', 'warning');
            return;
        }
        setGuardando(true);
        try {
            const r = await put(`/comisiones/sueldo/${id}`, { sueldoFijo: n });
            if (!r.success) throw new Error(r.error);
            setEditando(null);
            setAgregarId('');
            await cargar();
        } catch (e: any) {
            alertFn(e?.message || 'No se pudo guardar el sueldo', 'error');
        } finally {
            setGuardando(false);
        }
    };

    if (!data) return null;

    return (
        <div data-liquidacion className="overflow-hidden rounded-2xl border border-gray-100/50 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
                <div>
                    <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
                        <Icon icon="solar:wallet-money-bold-duotone" className="text-emerald-500" width={20} /> Liquidación de {label}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-slate-400">Sueldo fijo + comisiones del mes = lo que le pagas a cada vendedor.</p>
                </div>
                <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wide text-gray-400">Total a pagar</p>
                    <p data-total-liquidacion className="text-xl font-bold text-gray-900 dark:text-white">{soles(data.totales.totalAPagar)}</p>
                </div>
            </div>

            {data.filas.length === 0 ? (
                <p className="px-4 py-4 text-sm text-gray-400 sm:px-5">Aún no hay sueldos ni comisiones este mes.</p>
            ) : (
                <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[560px] text-sm">
                        <thead>
                            <tr className="border-b border-gray-100 text-left text-[12px] text-gray-400 dark:border-slate-800">
                                <th className="px-4 py-2 font-semibold sm:px-5">Vendedor</th>
                                <th className="px-3 py-2 text-right font-semibold">Sueldo fijo</th>
                                <th className="px-3 py-2 text-right font-semibold">Comisiones</th>
                                <th className="px-4 py-2 text-right font-semibold sm:px-5">Total a pagar</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 dark:divide-slate-800/60">
                            {data.filas.map((f) => (
                                <tr key={f.vendedorId} data-fila-liquidacion>
                                    <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-100 sm:px-5">{f.nombre}</td>
                                    <td className="px-3 py-3 text-right">
                                        {editando?.id === f.vendedorId ? (
                                            <span className="inline-flex items-center gap-1">
                                                <input autoFocus className={INPUT} type="number" min={0} value={editando.valor} onChange={(e) => setEditando({ id: f.vendedorId, valor: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') void guardarSueldo(f.vendedorId, editando.valor); if (e.key === 'Escape') setEditando(null); }} aria-label="Sueldo fijo" />
                                                <button type="button" disabled={guardando} onClick={() => void guardarSueldo(f.vendedorId, editando.valor)} className="rounded-lg bg-indigo-600 px-2 py-1.5 text-xs font-semibold text-white disabled:opacity-50">OK</button>
                                            </span>
                                        ) : (
                                            <button type="button" onClick={() => setEditando({ id: f.vendedorId, valor: f.sueldoFijo ? String(f.sueldoFijo) : '' })} className="group inline-flex items-center gap-1 text-gray-700 hover:text-indigo-600 dark:text-gray-200" title="Cambiar sueldo">
                                                {f.sueldoFijo ? soles(f.sueldoFijo) : <span className="text-gray-400">Sin sueldo</span>}
                                                <Icon icon="solar:pen-linear" width={14} className="text-gray-300 group-hover:text-indigo-500" />
                                            </button>
                                        )}
                                    </td>
                                    <td className="px-3 py-3 text-right text-gray-600 dark:text-gray-300">
                                        {soles(f.comisiones)}
                                        {f.comisionesPendientes > 0 && <p className="text-[11px] text-amber-600">{soles(f.comisionesPendientes)} por pagar</p>}
                                    </td>
                                    <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white sm:px-5">{soles(f.totalAPagar)}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="border-t border-gray-100 text-sm dark:border-slate-800">
                                <td className="px-4 py-2.5 font-semibold text-gray-500 sm:px-5">Total</td>
                                <td className="px-3 py-2.5 text-right font-semibold text-gray-700 dark:text-gray-200">{soles(data.totales.sueldos)}</td>
                                <td className="px-3 py-2.5 text-right font-semibold text-gray-700 dark:text-gray-200">{soles(data.totales.comisiones)}</td>
                                <td className="px-4 py-2.5 text-right font-bold text-gray-900 dark:text-white sm:px-5">{soles(data.totales.totalAPagar)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            )}

            {data.otros.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-4 py-3 text-sm dark:border-slate-800 sm:px-5">
                    <span className="text-gray-500">Poner sueldo a:</span>
                    <select aria-label="Vendedor sin sueldo" value={agregarId} onChange={(e) => { setAgregarId(e.target.value); if (e.target.value) setEditando({ id: Number(e.target.value), valor: '' }); }} className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200">
                        <option value="">Elegir…</option>
                        {data.otros.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                    </select>
                    {agregarId && editando?.id === Number(agregarId) && (
                        <span className="inline-flex items-center gap-1">
                            <input autoFocus className={INPUT} type="number" min={0} placeholder="S/ al mes" value={editando.valor} onChange={(e) => setEditando({ id: Number(agregarId), valor: e.target.value })} aria-label="Sueldo nuevo" />
                            <button type="button" disabled={guardando} onClick={() => void guardarSueldo(Number(agregarId), editando.valor)} className="rounded-lg bg-indigo-600 px-2 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Guardar</button>
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}
