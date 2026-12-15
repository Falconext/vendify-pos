import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { del, get, patch, post } from '@/utils/fetch';
import useAlertStore from '@/zustand/alert';
import { coberturaCompromisos, cuotaDesdePrestamo, type Compromiso } from './compromisos';

const soles = (n: number) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const INPUT = 'h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white';

/**
 * ¿La ganancia del mes alcanza para lo que tengo que pagar cada mes (interés o
 * cuota de un préstamo, alquiler…)? Y si no, cuánto habría que recargar por
 * unidad vendida para llegar.
 */
export default function CompromisosPanel({
    gananciaBruta,
    unidadesVendidas,
    esMes,
    puedeEditar,
}: {
    gananciaBruta: number;
    unidadesVendidas: number;
    esMes: boolean;
    puedeEditar: boolean;
}) {
    const alertFn = useAlertStore((s) => s.alert);
    const [compromisos, setCompromisos] = useState<Compromiso[]>([]);
    const [editando, setEditando] = useState<{ id: number | null; nombre: string; monto: string } | null>(null);
    const [calculadora, setCalculadora] = useState(false);
    const [interesAnual, setInteresAnual] = useState('');
    const [capital, setCapital] = useState('');
    const [meses, setMeses] = useState('');
    const [guardando, setGuardando] = useState(false);

    const cargar = () =>
        get<Compromiso[]>('/finanzas/compromisos')
            .then((r) => setCompromisos((r.data ?? []).map((c) => ({ ...c, monto: Number(c.monto) }))))
            .catch(() => undefined);

    useEffect(() => { void cargar(); }, []);

    const cobertura = coberturaCompromisos(compromisos, gananciaBruta, unidadesVendidas);

    const guardar = async () => {
        if (!editando) return;
        const monto = Number(editando.monto);
        if (!editando.nombre.trim() || !(monto > 0)) {
            alertFn('Pon un nombre y un monto mensual mayor a 0', 'warning');
            return;
        }
        setGuardando(true);
        try {
            const body = { nombre: editando.nombre.trim(), monto };
            // fetch.ts no lanza: devuelve success=false con el mensaje del servidor.
            const r = editando.id ? await patch(`/finanzas/compromisos/${editando.id}`, body) : await post('/finanzas/compromisos', body);
            if (!r.success) throw new Error(r.error);
            setEditando(null);
            setCalculadora(false);
            await cargar();
        } catch (e: any) {
            alertFn(e?.message || 'No se pudo guardar', 'error');
        } finally {
            setGuardando(false);
        }
    };

    const quitar = async (c: Compromiso) => {
        try {
            const r = await del(`/finanzas/compromisos/${c.id}`);
            if (!r.success) throw new Error(r.error);
            await cargar();
        } catch {
            alertFn('No se pudo quitar', 'error');
        }
    };

    const usarCalculo = () => {
        const cuota = cuotaDesdePrestamo(Number(interesAnual), Number(capital), Number(meses));
        if (!(cuota > 0)) {
            alertFn('Pon el interés del año (y si quieres, el préstamo y en cuántos meses lo devuelves)', 'warning');
            return;
        }
        setEditando((e) => ({ id: e?.id ?? null, nombre: e?.nombre || 'Préstamo', monto: String(cuota) }));
    };

    const color = cobertura.porcentaje >= 100 ? 'bg-emerald-500' : cobertura.porcentaje >= 60 ? 'bg-amber-500' : 'bg-rose-500';

    return (
        <div className="rounded-3xl border border-gray-100/50 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
                        <Icon icon="solar:hand-money-bold-duotone" className="text-indigo-500" width={20} />
                        ¿Tu ganancia cubre tus compromisos?
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                        Lo que pagas cada mes con lo que ganas: interés o cuota del préstamo, alquiler…
                    </p>
                </div>
                {puedeEditar && !editando && (
                    <button type="button" onClick={() => setEditando({ id: null, nombre: '', monto: '' })} className="shrink-0 rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-gray-200 dark:hover:bg-slate-800">
                        + Agregar
                    </button>
                )}
            </div>

            {compromisos.length > 0 && (
                <ul className="mt-3 divide-y divide-gray-100 dark:divide-slate-800">
                    {compromisos.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                            <span className="min-w-0 truncate text-gray-700 dark:text-gray-200">{c.nombre}</span>
                            <span className="flex shrink-0 items-center gap-1">
                                <b className="text-gray-900 dark:text-white">{soles(c.monto)}</b>
                                <span className="text-xs text-gray-400">/mes</span>
                                {puedeEditar && (
                                    <>
                                        <button type="button" aria-label="Editar" onClick={() => setEditando({ id: c.id, nombre: c.nombre, monto: String(c.monto) })} className="ml-1 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-slate-800"><Icon icon="solar:pen-linear" width={15} /></button>
                                        <button type="button" aria-label="Quitar" onClick={() => void quitar(c)} className="rounded-lg p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"><Icon icon="solar:trash-bin-minimalistic-linear" width={15} /></button>
                                    </>
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            )}

            {editando && (
                <div className="mt-3 space-y-2 rounded-2xl bg-gray-50 p-3 dark:bg-slate-800/50">
                    <div className="grid grid-cols-[1fr_120px] gap-2">
                        <input className={INPUT} placeholder="Ej: Interés préstamo BCP" value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
                        <input className={INPUT} type="number" min={0} placeholder="S/ al mes" value={editando.monto} onChange={(e) => setEditando({ ...editando, monto: e.target.value })} />
                    </div>
                    <button type="button" onClick={() => setCalculadora((v) => !v)} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                        {calculadora ? 'Ocultar cálculo' : '¿No sabes cuánto es al mes? Calcúlalo desde tu préstamo'}
                    </button>
                    {calculadora && (
                        <div className="grid grid-cols-3 gap-2">
                            <label className="text-[11px] font-semibold text-gray-500">Interés del año (S/)<input className={INPUT} type="number" min={0} value={interesAnual} onChange={(e) => setInteresAnual(e.target.value)} placeholder="3000" /></label>
                            <label className="text-[11px] font-semibold text-gray-500">Préstamo (S/, opcional)<input className={INPUT} type="number" min={0} value={capital} onChange={(e) => setCapital(e.target.value)} placeholder="5000" /></label>
                            <label className="text-[11px] font-semibold text-gray-500">Lo devuelves en (meses)<input className={INPUT} type="number" min={0} value={meses} onChange={(e) => setMeses(e.target.value)} placeholder="12" /></label>
                            <p className="col-span-3 text-[11.5px] text-gray-500">
                                Al mes: interés ÷ 12{Number(capital) > 0 && Number(meses) > 0 ? ' + préstamo ÷ meses' : ''} = <b>{soles(cuotaDesdePrestamo(Number(interesAnual), Number(capital), Number(meses)))}</b>
                                <button type="button" onClick={usarCalculo} className="ml-2 font-semibold text-indigo-600 hover:underline dark:text-indigo-400">Usar este monto</button>
                            </p>
                        </div>
                    )}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => { setEditando(null); setCalculadora(false); }} className="rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700">Cancelar</button>
                        <button type="button" disabled={guardando} onClick={() => void guardar()} className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar'}</button>
                    </div>
                </div>
            )}

            {compromisos.length === 0 && !editando ? (
                <p className="mt-3 text-sm text-gray-400">Aún no registras compromisos.</p>
            ) : compromisos.length > 0 && (
                esMes ? (
                    <div className="mt-4">
                        <div className="flex items-baseline justify-between text-sm">
                            <span className="text-gray-500">Ganancia bruta del mes: <b className="text-gray-900 dark:text-white">{soles(gananciaBruta)}</b></span>
                            <span className="font-bold text-gray-900 dark:text-white">{Math.round(cobertura.porcentaje)}%</span>
                        </div>
                        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                            <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, cobertura.porcentaje)}%` }} />
                        </div>
                        <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
                            {cobertura.faltante <= 0 ? (
                                <>Ya cubriste tus {soles(cobertura.total)} del mes. Te quedan <b className="text-emerald-600">{soles(-cobertura.faltante)}</b> de ganancia bruta.</>
                            ) : (
                                <>
                                    Te faltan <b className="text-rose-600">{soles(cobertura.faltante)}</b> para cubrir {soles(cobertura.total)}.
                                    {cobertura.recargoPorUnidad != null && (
                                        <> Con las {unidadesVendidas} unidades vendidas, equivale a cobrar <b>{soles(cobertura.recargoPorUnidad)} más por unidad</b>.</>
                                    )}
                                </>
                            )}
                        </p>
                        <p className="mt-1 text-[11px] text-gray-400">
                            Ganancia bruta = ventas sin IGV menos costo de lo vendido. Si ya registras la cuota como gasto, no la agregues también aquí.
                        </p>
                    </div>
                ) : (
                    <p className="mt-3 text-[13px] text-gray-500">Elige <b>Mes</b> arriba para ver cuánto cubre tu ganancia.</p>
                )
            )}
        </div>
    );
}
