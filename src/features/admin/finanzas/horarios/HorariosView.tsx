import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import { get } from '@/utils/fetch';
import { useAuthStore } from '@/zustand/auth';
import { canalVentaInfo } from '@/utils/canalesVenta';
import { usePeriodo } from '../shared/usePeriodo';
import { PeriodoSelector, PeriodoTitulo } from '../shared/PeriodoSelector';
import TurnosEditor from './TurnosEditor';
import {
    DIAS_CORTOS,
    FUERA_DE_TURNO,
    conclusionDelPeriodo,
    etiquetaHora,
    horasVisibles,
    mejoresHoras,
    rangoHora,
    rangoTurno,
    type VentasHorario,
} from './HorariosModel';

const CARD = 'rounded-2xl border border-gray-100/50 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#111827] sm:p-5';
const soles = (n: number) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Filtro = { tipo: 'todo' } | { tipo: 'vendedor'; clave: string } | { tipo: 'canal'; clave: string };

/**
 * ¿A qué hora entran más pedidos, quién los hace y por qué canal? Para decidir
 * en qué horarios poner a las vendedoras o hacer los lives.
 */
export default function HorariosView({ sedeId }: { sedeId: number | null }) {
    const periodo = usePeriodo('mes');
    const [data, setData] = useState<VentasHorario | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(false);
    const [filtro, setFiltro] = useState<Filtro>({ tipo: 'todo' });
    const [editandoTurnos, setEditandoTurnos] = useState(false);
    const [recarga, setRecarga] = useState(0);
    const rol = useAuthStore((s: any) => s.auth?.rol);
    const esAdmin = rol === 'ADMIN_EMPRESA' || rol === 'ADMIN_SISTEMA';

    useEffect(() => {
        let vigente = true;
        setCargando(true);
        setError(false);
        const params = new URLSearchParams({ fechaInicio: periodo.rango.fechaInicio, fechaFin: periodo.rango.fechaFin });
        if (sedeId) params.set('sedeId', String(sedeId));
        get<VentasHorario>(`/finanzas/ventas-por-horario?${params}`)
            .then((r) => { if (vigente) setData(r.data ?? null); })
            .catch(() => { if (vigente) { setData(null); setError(true); } })
            .finally(() => { if (vigente) setCargando(false); });
        return () => { vigente = false; };
    }, [periodo.key, sedeId, recarga]);

    useEffect(() => setFiltro({ tipo: 'todo' }), [periodo.key, sedeId]);

    const claveVendedor = (v: { vendedorId: number | null }) => String(v.vendedorId ?? 'sin');

    // Serie de pedidos por hora según el filtro elegido.
    const serie = useMemo<number[]>(() => {
        if (!data) return Array(24).fill(0);
        if (filtro.tipo === 'vendedor') return data.porVendedor.find((v) => claveVendedor(v) === filtro.clave)?.porHora ?? Array(24).fill(0);
        if (filtro.tipo === 'canal') return data.porCanal.find((c) => c.canal === filtro.clave)?.porHora ?? Array(24).fill(0);
        return data.porHora.map((h) => h.pedidos);
    }, [data, filtro]);

    const horas = useMemo(() => horasVisibles(serie), [serie]);
    const maximo = Math.max(1, ...serie);
    const top = mejoresHoras(serie);
    // Los indicadores de arriba son de todos los pedidos; el filtro solo cambia el gráfico.
    const franjaTop = useMemo(() => {
        if (!data) return null;
        const mejor = data.franjas.filter((f) => f.id !== FUERA_DE_TURNO).sort((a, b) => b.pedidos - a.pedidos)[0];
        return mejor?.pedidos ? mejor : null;
    }, [data]);
    const conclusion = useMemo(() => (data ? conclusionDelPeriodo(data) : []), [data]);
    // Ranking de turnos: primero los que más rinden por día trabajado.
    const ranking = useMemo(
        () =>
            data
                ? [...data.franjas].sort((a, b) =>
                      a.id === FUERA_DE_TURNO ? 1 : b.id === FUERA_DE_TURNO ? -1 : b.promedioPorDia - a.promedioPorDia || b.pedidos - a.pedidos,
                  )
                : [],
        [data],
    );
    const maxPromedio = Math.max(1, ...ranking.map((f) => f.promedioPorDia));

    const maxCalor = Math.max(1, ...(data?.mapaCalor.flat() ?? [0]));
    const horasCalor = useMemo(() => horasVisibles(data?.porHora.map((h) => h.pedidos) ?? Array(24).fill(0)), [data]);

    const etiquetaFiltro =
        filtro.tipo === 'vendedor'
            ? data?.porVendedor.find((v) => claveVendedor(v) === filtro.clave)?.nombre
            : filtro.tipo === 'canal'
                ? data?.porCanal.find((c) => c.canal === filtro.clave)?.nombre
                : 'Todos los pedidos';

    return (
        <div className="min-w-0 space-y-5">
            <div className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
                <div>
                    <PeriodoTitulo vm={periodo} />
                    <p className="text-xs text-gray-500 dark:text-slate-400">Hora en que se registró cada pedido.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <PeriodoSelector vm={periodo} />
                    {esAdmin && (
                        <button type="button" onClick={() => setEditandoTurnos((v) => !v)} className="flex h-10 items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-gray-200 dark:hover:bg-slate-800">
                            <Icon icon="solar:clock-circle-linear" width={18} /> Tus turnos
                        </button>
                    )}
                </div>
            </div>

            {editandoTurnos && (
                <TurnosEditor onCerrar={() => setEditandoTurnos(false)} onGuardado={() => { setEditandoTurnos(false); setRecarga((n) => n + 1); }} />
            )}

            {cargando ? (
                <div className={`${CARD} flex items-center justify-center gap-2 py-16 text-sm text-gray-400`}>
                    <Icon icon="line-md:loading-twotone-loop" width={22} /> Cargando…
                </div>
            ) : error || !data ? (
                <div className={`${CARD} py-12 text-center text-sm text-gray-500`}>No se pudo cargar el reporte.</div>
            ) : data.totalPedidos === 0 ? (
                <div className={`${CARD} py-12 text-center`}>
                    <Icon icon="solar:clock-circle-bold-duotone" width={40} className="mx-auto text-indigo-300" />
                    <p className="mt-2 text-sm font-semibold text-gray-700 dark:text-gray-200">No hay pedidos en este periodo</p>
                </div>
            ) : (
                <>
                    {/* Indicadores */}
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Indicador icon="solar:cart-large-2-bold-duotone" titulo="Pedidos" valor={String(data.totalPedidos)} detalle={soles(data.totalMonto)} />
                        <Indicador icon="solar:fire-bold-duotone" titulo="Hora con más pedidos" valor={data.horaPico == null ? '—' : rangoHora(data.horaPico)} detalle={data.horaPico == null ? undefined : `${data.porHora[data.horaPico].pedidos} pedidos`} />
                        <Indicador icon="solar:sun-2-bold-duotone" titulo={data.turnosPropios ? 'Mejor turno' : 'Mejor parte del día'} valor={franjaTop?.nombre ?? '—'} detalle={franjaTop ? `${franjaTop.pedidos} pedidos` : undefined} />
                        <Indicador icon="solar:users-group-rounded-bold-duotone" titulo="Vendedores" valor={String(data.porVendedor.length)} detalle={data.porCanal[0] && data.porCanal[0].canal !== 'SIN_CANAL' ? `Más por ${data.porCanal[0].nombre}` : undefined} />
                    </div>

                    {/* Conclusión del periodo */}
                    {conclusion.length > 0 && (
                        <div className={`${CARD} border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white dark:from-indigo-500/10 dark:to-[#111827]`}>
                            <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
                                <Icon icon="solar:lightbulb-bolt-bold-duotone" className="text-indigo-500" width={20} /> Conclusión de {periodo.label}
                            </h3>
                            <ul className="mt-2 space-y-1.5 text-sm text-gray-700 dark:text-gray-200">
                                {conclusion.map((frase) => (
                                    <li key={frase} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />{frase}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Ranking de turnos */}
                    <div className={`${CARD} !p-0 overflow-hidden`}>
                        <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 sm:px-5">
                            <div>
                                <h3 className="text-base font-bold text-gray-900 dark:text-white">{data.turnosPropios ? 'Tus turnos' : 'Partes del día'}</h3>
                                <p className="text-xs text-gray-500 dark:text-slate-400">
                                    Ordenados por pedidos por día. "Días" = días en que entró al menos un pedido en ese turno.
                                </p>
                            </div>
                            {esAdmin && !data.turnosPropios && !editandoTurnos && (
                                <button type="button" onClick={() => setEditandoTurnos(true)} className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                                    ¿Haces lives? Pon tus turnos
                                </button>
                            )}
                        </div>
                        <div className="mt-3 overflow-x-auto">
                            <table className="w-full min-w-[560px] text-sm">
                                <thead>
                                    <tr className="border-b border-gray-100 text-left text-[12px] text-gray-400 dark:border-slate-800">
                                        <th className="px-4 py-2 font-semibold sm:px-5">Turno</th>
                                        <th className="px-3 py-2 text-right font-semibold">Días</th>
                                        <th className="px-3 py-2 text-right font-semibold">Pedidos</th>
                                        <th className="px-3 py-2 font-semibold">Por día</th>
                                        <th className="px-3 py-2 text-right font-semibold">Ventas</th>
                                        <th className="px-4 py-2 text-right font-semibold sm:px-5">% del total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 dark:divide-slate-800/60">
                                    {ranking.map((f, i) => {
                                        const fuera = f.id === FUERA_DE_TURNO;
                                        return (
                                            <tr key={f.id} data-ranking-turno className={fuera ? 'text-gray-500' : ''}>
                                                <td className="px-4 py-3 sm:px-5">
                                                    <p className="font-semibold text-gray-800 dark:text-gray-100">
                                                        {!fuera && i === 0 && f.pedidos > 0 && <Icon icon="solar:cup-star-bold" className="mr-1 inline text-amber-500" width={15} />}
                                                        {f.nombre}
                                                    </p>
                                                    <p className="text-[11.5px] text-gray-400">{rangoTurno(f)}</p>
                                                </td>
                                                <td className="px-3 py-3 text-right text-gray-600 dark:text-gray-300">{f.dias}</td>
                                                <td className="px-3 py-3 text-right font-bold text-gray-900 dark:text-white">{f.pedidos}</td>
                                                <td className="px-3 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <div className="h-2 w-20 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                                                            <div className={`h-full rounded-full ${fuera ? 'bg-gray-300' : 'bg-indigo-500'}`} style={{ width: `${(f.promedioPorDia / maxPromedio) * 100}%` }} />
                                                        </div>
                                                        <b className="text-gray-800 dark:text-gray-100">{f.promedioPorDia}</b>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-right text-gray-600 dark:text-gray-300">{soles(f.monto)}</td>
                                                <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300 sm:px-5">{f.porcentaje}%</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Pedidos por hora */}
                    <div className={CARD}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-base font-bold text-gray-900 dark:text-white">Pedidos por hora</h3>
                                <p className="text-xs text-gray-500 dark:text-slate-400">
                                    {etiquetaFiltro}
                                    {top.length > 0 && <> · mejores horas: <strong className="text-gray-700 dark:text-gray-200">{top.map(etiquetaHora).join(', ')}</strong></>}
                                </p>
                            </div>
                            <select
                                aria-label="Ver por"
                                value={filtro.tipo === 'todo' ? '' : `${filtro.tipo}:${filtro.clave}`}
                                onChange={(e) => {
                                    const [tipo, ...resto] = e.target.value.split(':');
                                    const clave = resto.join(':');
                                    setFiltro(tipo === 'vendedor' || tipo === 'canal' ? { tipo, clave } : { tipo: 'todo' });
                                }}
                                className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-700 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200"
                            >
                                <option value="">Todos los pedidos</option>
                                <optgroup label="Vendedor">
                                    {data.porVendedor.map((v) => <option key={claveVendedor(v)} value={`vendedor:${claveVendedor(v)}`}>{v.nombre}</option>)}
                                </optgroup>
                                <optgroup label="Canal">
                                    {data.porCanal.map((c) => <option key={c.canal} value={`canal:${c.canal}`}>{c.nombre}</option>)}
                                </optgroup>
                            </select>
                        </div>
                        <div className="flex h-56 items-end gap-1 sm:gap-1.5" role="img" aria-label="Pedidos por hora">
                            {horas.map((h) => {
                                const n = serie[h];
                                const alto = n ? Math.max(4, (n / maximo) * 100) : 0;
                                const destacada = top.includes(h);
                                return (
                                    <div key={h} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${rangoHora(h)}: ${n} pedido${n === 1 ? '' : 's'}`}>
                                        <span className={`mb-1 text-[10px] font-bold ${n ? 'text-gray-600 dark:text-gray-300' : 'text-transparent'}`}>{n || 0}</span>
                                        <div
                                            className={`w-full rounded-t-md transition-colors ${destacada ? 'bg-indigo-600' : 'bg-indigo-200 group-hover:bg-indigo-300 dark:bg-indigo-500/30'}`}
                                            style={{ height: `${alto}%` }}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                        <div className="mt-1.5 flex gap-1 sm:gap-1.5">
                            {horas.map((h) => (
                                <span key={h} className="min-w-0 flex-1 text-center text-[9.5px] text-gray-400 sm:text-[10.5px]">
                                    {h % 2 === 0 ? etiquetaHora(h).replace(' ', '') : ''}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                        {/* Mapa de calor día × hora */}
                        <div className={CARD}>
                            <h3 className="text-base font-bold text-gray-900 dark:text-white">Día y hora</h3>
                            <p className="mb-3 text-xs text-gray-500 dark:text-slate-400">Más oscuro = más pedidos.</p>
                            <div className="overflow-x-auto">
                                <table className="w-full border-separate" style={{ borderSpacing: 3 }}>
                                    <thead>
                                        <tr>
                                            <th />
                                            {horasCalor.map((h) => (
                                                <th key={h} className="text-[9.5px] font-medium text-gray-400">{h % 3 === 0 ? etiquetaHora(h).replace(' ', '') : ''}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                                            <tr key={d}>
                                                <td className="pr-1 text-[11px] font-semibold text-gray-500">{DIAS_CORTOS[d]}</td>
                                                {horasCalor.map((h) => {
                                                    const n = data.mapaCalor[d]?.[h] ?? 0;
                                                    const opacidad = n ? 0.15 + 0.85 * (n / maxCalor) : 0;
                                                    return (
                                                        <td
                                                            key={h}
                                                            title={`${DIAS_CORTOS[d]} ${rangoHora(h)}: ${n} pedido${n === 1 ? '' : 's'}`}
                                                            className="h-6 min-w-[14px] rounded bg-gray-100 dark:bg-slate-800"
                                                            style={n ? { backgroundColor: `rgba(79, 70, 229, ${opacidad})` } : undefined}
                                                        />
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Canales */}
                        <div className={CARD}>
                            <h3 className="mb-3 text-base font-bold text-gray-900 dark:text-white">Por canal</h3>
                            <ul className="space-y-3">
                                {data.porCanal.map((c) => {
                                    const info = canalVentaInfo(c.canal);
                                    const pct = data.totalPedidos ? (c.pedidos / data.totalPedidos) * 100 : 0;
                                    return (
                                        <li key={c.canal}>
                                            <div className="flex items-center justify-between gap-2 text-sm">
                                                <span className="flex min-w-0 items-center gap-2 font-semibold text-gray-700 dark:text-gray-200">
                                                    <Icon icon={info?.icono ?? 'solar:question-circle-linear'} style={{ color: info?.color }} width={18} />
                                                    <span className="truncate">{c.nombre}</span>
                                                </span>
                                                <span className="shrink-0 text-gray-500"><b className="text-gray-800 dark:text-gray-100">{c.pedidos}</b> · {soles(c.monto)}</span>
                                            </div>
                                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                                                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: info?.color ?? '#9ca3af' }} />
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                            {data.porCanal.some((c) => c.canal === 'SIN_CANAL') && (
                                <p className="mt-3 text-[11.5px] text-gray-400">"Sin canal" son pedidos donde no se marcó de dónde llegó la venta.</p>
                            )}
                        </div>
                    </div>

                    {/* Vendedores */}
                    <div className={`${CARD} !p-0 overflow-hidden`}>
                        <div className="px-4 pt-4 sm:px-5">
                            <h3 className="text-base font-bold text-gray-900 dark:text-white">Vendedores</h3>
                            <p className="text-xs text-gray-500 dark:text-slate-400">
                                {data.turnosPropios ? 'Pedidos por turno.' : 'Pedidos por parte del día.'}
                                {data.desdePedido && <> La comisión se paga desde el pedido <b>{data.desdePedido}</b> del día.</>}
                            </p>
                        </div>
                        <div className="mt-3 overflow-x-auto">
                            <table className="w-full min-w-[760px] text-sm">
                                <thead>
                                    <tr className="border-b border-gray-100 text-left text-[12px] text-gray-400 dark:border-slate-800">
                                        <th className="px-4 py-2 font-semibold sm:px-5">Vendedor</th>
                                        <th className="px-3 py-2 text-right font-semibold">Pedidos</th>
                                        <th className="px-3 py-2 text-right font-semibold">Ventas</th>
                                        <th className="px-3 py-2 text-right font-semibold">Por día</th>
                                        {data.franjas.map((f) => <th key={f.id} className="px-3 py-2 text-right font-semibold">{f.nombre}</th>)}
                                        <th className="px-3 py-2 font-semibold">Su mejor hora</th>
                                        {data.desdePedido && <th className="px-4 py-2 text-right font-semibold sm:px-5">Días en meta · pedidos que pagan</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 dark:divide-slate-800/60">
                                    {data.porVendedor.map((v) => {
                                        const max = Math.max(1, ...Object.values(v.porFranja));
                                        return (
                                            <tr key={claveVendedor(v)} className="cursor-pointer hover:bg-gray-50/70 dark:hover:bg-slate-800/40" onClick={() => setFiltro({ tipo: 'vendedor', clave: claveVendedor(v) })} title="Ver sus pedidos por hora arriba">
                                                <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-100 sm:px-5">{v.nombre}</td>
                                                <td className="px-3 py-3 text-right font-bold text-gray-900 dark:text-white">{v.pedidos}</td>
                                                <td className="px-3 py-3 text-right text-gray-600 dark:text-gray-300">{soles(v.monto)}</td>
                                                <td className="px-3 py-3 text-right text-gray-600 dark:text-gray-300" title={`Su mejor día: ${v.mejorDia} pedidos`}>{v.promedioPorDia}</td>
                                                {data.franjas.map((f) => {
                                                    const n = v.porFranja[f.id] ?? 0;
                                                    return (
                                                        <td key={f.id} className="px-3 py-3 text-right">
                                                            <span className={`inline-block min-w-[32px] rounded-md px-1.5 py-0.5 text-center text-[12.5px] font-semibold ${n ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-300'}`} style={n ? { backgroundColor: `rgba(79,70,229,${0.08 + 0.22 * (n / max)})` } : undefined}>
                                                                {n}
                                                            </span>
                                                        </td>
                                                    );
                                                })}
                                                <td className="px-3 py-3 text-gray-600 dark:text-gray-300">{v.horaPico == null ? '—' : rangoHora(v.horaPico)}</td>
                                                {data.desdePedido && (
                                                    <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300 sm:px-5">
                                                        <b className="text-gray-900 dark:text-white">{v.diasConComision}</b> de {v.diasConVentas} · <b className="text-emerald-600">{v.pedidosConComision}</b>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

function Indicador({ icon, titulo, valor, detalle }: { icon: string; titulo: string; valor: string; detalle?: string }) {
    return (
        <div className={CARD}>
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-slate-400">
                <Icon icon={icon} className="text-indigo-500" width={18} /> {titulo}
            </div>
            <p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{valor}</p>
            {detalle && <p className="text-xs text-gray-400">{detalle}</p>}
        </div>
    );
}
