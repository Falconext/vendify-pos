import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { get, put } from '@/utils/fetch';
import useAlertStore from '@/zustand/alert';
import type { TurnoEditable } from './HorariosModel';

const INPUT = 'h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white';

/** Ejemplo para quien hace lives (los horarios del pedido del cliente, 20-11). */
const EJEMPLO: TurnoEditable[] = [
    { nombre: 'Live día', desde: '05:30', hasta: '08:30' },
    { nombre: 'Live tarde', desde: '14:30', hasta: '16:30' },
    { nombre: 'Live noche', desde: '20:30', hasta: '23:00' },
];

/**
 * Turnos propios del negocio (horarios de lives o de atención). Sin turnos, el
 * reporte usa madrugada, mañana, tarde y noche.
 */
export default function TurnosEditor({ onGuardado, onCerrar }: { onGuardado: () => void; onCerrar: () => void }) {
    const alertFn = useAlertStore((s) => s.alert);
    const [turnos, setTurnos] = useState<TurnoEditable[] | null>(null);
    const [error, setError] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        get<{ turnos: TurnoEditable[] }>('/finanzas/turnos')
            .then((r) => setTurnos((r.data?.turnos ?? []).map(({ nombre, desde, hasta }) => ({ nombre, desde, hasta }))))
            .catch(() => setTurnos([]));
    }, []);

    const cambiar = (i: number, campo: keyof TurnoEditable, valor: string) =>
        setTurnos((t) => t!.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)));

    const guardar = async (lista: TurnoEditable[]) => {
        setGuardando(true);
        setError('');
        try {
            const r = await put('/finanzas/turnos', { turnos: lista });
            if (!r.success) throw new Error(r.error);
            alertFn(lista.length ? 'Turnos guardados' : 'Volviste a mañana, tarde y noche', 'success');
            onGuardado();
        } catch (e: any) {
            setError(e?.message || 'No se pudieron guardar los turnos');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 dark:border-indigo-500/20 dark:bg-indigo-500/5">
            <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Tus turnos</p>
                    <p className="text-xs text-gray-500 dark:text-slate-400">Los horarios de tus lives o de atención. Cada pedido cuenta en el turno en que se registró.</p>
                </div>
                <button type="button" aria-label="Cerrar" onClick={onCerrar} className="rounded-lg p-1 text-gray-400 hover:bg-white hover:text-gray-700 dark:hover:bg-slate-800">
                    <Icon icon="solar:close-circle-linear" width={20} />
                </button>
            </div>

            {turnos === null ? (
                <p className="py-4 text-center text-sm text-gray-400">Cargando…</p>
            ) : (
                <>
                    {turnos.length === 0 && (
                        <p className="mb-3 text-sm text-gray-500">
                            Hoy se usan madrugada, mañana, tarde y noche.{' '}
                            <button type="button" onClick={() => setTurnos(EJEMPLO)} className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                                Empezar con turnos de live
                            </button>
                        </p>
                    )}
                    <div className="space-y-2">
                        {turnos.map((t, i) => (
                            <div key={i} data-turno className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_120px_120px_auto]">
                                <input className={`${INPUT} col-span-2 sm:col-span-1`} placeholder="Ej: Live tarde" maxLength={40} value={t.nombre} onChange={(e) => cambiar(i, 'nombre', e.target.value)} aria-label="Nombre del turno" />
                                <div className="col-span-2 grid grid-cols-[1fr_1fr_auto] gap-2 sm:contents">
                                    <input className={INPUT} type="time" value={t.desde} onChange={(e) => cambiar(i, 'desde', e.target.value)} aria-label="Desde" />
                                    <input className={INPUT} type="time" value={t.hasta} onChange={(e) => cambiar(i, 'hasta', e.target.value)} aria-label="Hasta" />
                                    <button type="button" aria-label="Quitar turno" onClick={() => setTurnos(turnos.filter((_, j) => j !== i))} className="rounded-xl px-2 text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10">
                                        <Icon icon="solar:trash-bin-minimalistic-linear" width={18} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    {turnos.length < 8 && (
                        <button type="button" onClick={() => setTurnos([...turnos, { nombre: '', desde: '', hasta: '' }])} className="mt-2 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                            + Agregar turno
                        </button>
                    )}
                    {error && <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p>}
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                        <button type="button" disabled={guardando} onClick={() => void guardar([])} className="mr-auto text-xs font-semibold text-gray-500 hover:underline disabled:opacity-50">
                            Usar mañana, tarde y noche
                        </button>
                        <button type="button" onClick={onCerrar} className="rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-white dark:hover:bg-slate-800">Cancelar</button>
                        <button type="button" disabled={guardando || turnos.length === 0} onClick={() => void guardar(turnos)} className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                            {guardando ? 'Guardando…' : 'Guardar turnos'}
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
