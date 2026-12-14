/**
 * Encuestas de satisfacción (PUNTO FERRETERO, fase 4): lo que ve administración.
 *
 * Tras cada venta el cliente califica a su asesor y su experiencia desde un
 * enlace. Acá se ve el resultado por asesor, cada respuesta con su comentario,
 * se exporta a Excel/PDF y se configura el texto del WhatsApp (la encuesta se
 * envía a mano desde el Panel de ventas). Solo administradores: el backend
 * exige lo mismo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Icon } from '@iconify/react'
import moment from 'moment'
import { useAuthStore } from '@/zustand/auth'
import useAlertStore from '@/zustand/alert'
import BotonExportar from '@/components/BotonExportar'
import {
    ENVIO, MAX_MENSAJE, RESUMEN_VACIO, VARIABLES_MENSAJE,
    colorNota, esBaja, formatoNota, formatoTasa, paramsDeFiltros, paramsDeResumen, problemaDelMensaje,
    rangoDelMes, tasaDe, vistaPreviaMensaje,
    type ConfigEncuestas, type EstadoFiltro, type FiltrosEncuestas, type ListaEncuestas, type ResumenEncuestas,
} from './encuestasModelo'
import { guardarConfig, listarEncuestas, obtenerConfig, obtenerResumen } from './encuestasApi'

const campo = 'rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200'
const tarjeta = 'rounded-2xl border border-gray-100 bg-white dark:border-slate-700 dark:bg-slate-800'

function Nota({ valor }: { valor: number | null }) {
    if (valor === null) return <span className="text-gray-300 dark:text-slate-600">—</span>
    return (
        <span className={`inline-flex items-center gap-0.5 font-bold ${colorNota(valor)}`}>
            {valor}
            <Icon icon="solar:star-bold" width={13} />
        </span>
    )
}

function Configuracion({ config, empresa, onGuardada }: {
    config: ConfigEncuestas
    empresa: string
    onGuardada: (c: ConfigEncuestas) => void
}) {
    const { alert } = useAlertStore()
    const [mensaje, setMensaje] = useState(config.mensajePropio ? config.mensaje : '')
    const [guardando, setGuardando] = useState(false)
    const [abierto, setAbierto] = useState(true)
    const problema = problemaDelMensaje(mensaje)
    const sinCambios = mensaje.trim() === (config.mensajePropio ? config.mensaje : '')

    const guardar = async (cambios: { activa?: boolean; mensaje?: string | null }, ok: string) => {
        if (guardando) return
        setGuardando(true)
        try {
            const c = await guardarConfig(cambios)
            onGuardada(c)
            setMensaje(c.mensajePropio ? c.mensaje : '')
            alert(ok, 'success')
        } catch (e: any) {
            alert(e?.message || 'No se pudo guardar la configuración.', 'error')
        } finally {
            setGuardando(false)
        }
    }

    return (
        <section className={`${tarjeta} p-4`} data-testid="encuestas-config">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Encuesta por WhatsApp</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400" data-testid="encuestas-envio-manual">
                        Se envía a mano desde el Panel de ventas, con «Enviar encuesta» en el menú de cada venta: se abre tu WhatsApp con el enlace para el cliente.
                    </p>
                </div>
                <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} data-testid="encuestas-config-abrir"
                        className="flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                    Mensaje
                    <Icon icon={abierto ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} width={14} />
                </button>
            </div>

            {abierto && (
                <div className="mt-4 grid gap-4 border-t border-gray-100 pt-4 dark:border-slate-700 lg:grid-cols-2">
                    <div>
                        <label htmlFor="encuestas-mensaje" className="text-xs font-bold uppercase tracking-wide text-gray-400">Texto del mensaje</label>
                        <textarea id="encuestas-mensaje" data-testid="encuestas-mensaje" value={mensaje} rows={6} maxLength={MAX_MENSAJE}
                                  onChange={(e) => setMensaje(e.target.value)} placeholder={config.mensajePorDefecto}
                                  className={`${campo} mt-1 w-full resize-y`} />
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-gray-400">Variables:</span>
                            {VARIABLES_MENSAJE.map((v) => (
                                <button key={v} type="button" onClick={() => setMensaje((m) => `${m}${m && !/\s$/.test(m) ? ' ' : ''}${v}`)}
                                        className="rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] text-gray-600 hover:bg-gray-200 dark:bg-slate-700 dark:text-gray-300">
                                    {v}
                                </button>
                            ))}
                            <span className="ml-auto text-[11px] text-gray-400">{mensaje.length}/{MAX_MENSAJE}</span>
                        </div>
                        {problema && <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300" data-testid="encuestas-mensaje-problema">{problema}</p>}
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" data-testid="encuestas-guardar-mensaje" disabled={guardando || sinCambios || mensaje.trim().length > MAX_MENSAJE}
                                    onClick={() => void guardar({ mensaje: mensaje.trim() || null }, 'Mensaje guardado')}
                                    className="rounded-xl bg-gray-900 px-4 py-2 text-sm font-bold text-white hover:bg-gray-800 disabled:opacity-40 dark:bg-white dark:text-gray-900">
                                Guardar mensaje
                            </button>
                            {config.mensajePropio && (
                                <button type="button" disabled={guardando} onClick={() => void guardar({ mensaje: null }, 'Se restauró el mensaje original')}
                                        className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-gray-300 dark:hover:bg-slate-700">
                                    Usar el original
                                </button>
                            )}
                        </div>
                    </div>
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-gray-400">Así le llega al cliente</p>
                        <div className="mt-1 rounded-2xl bg-[#e7f6e1] p-3 dark:bg-emerald-900/20">
                            <p className="whitespace-pre-wrap break-words rounded-xl bg-white px-3 py-2 text-sm text-gray-800 shadow-sm dark:bg-slate-800 dark:text-gray-100" data-testid="encuestas-vista-previa">
                                {vistaPreviaMensaje(mensaje, config.mensajePorDefecto, empresa)}
                            </p>
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-gray-400">
                            Sale entre las 8:00 y las 21:00: al entregarse el pedido o, si la venta no lleva envío, una hora después.
                            Una sola vez por venta.
                        </p>
                    </div>
                </div>
            )}
        </section>
    )
}

export default function EncuestasPage() {
    const auth = useAuthStore((s: any) => s.auth)
    const { alert } = useAlertStore()
    const autorizado = auth?.rol === 'ADMIN_EMPRESA' || auth?.rol === 'ADMIN_SISTEMA'
    const mes = useMemo(() => rangoDelMes(), [])

    const [filtros, setFiltros] = useState<FiltrosEncuestas>({
        desde: mes.desde, hasta: mes.hasta, vendedorId: null, estado: 'TODAS', soloBajas: false, page: 1,
    })
    const [config, setConfig] = useState<ConfigEncuestas | null>(null)
    const [resumen, setResumen] = useState<ResumenEncuestas>(RESUMEN_VACIO)
    const [lista, setLista] = useState<ListaEncuestas | null>(null)
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const pedido = useRef(0)

    const cambiar = (cambios: Partial<FiltrosEncuestas>) => setFiltros((f) => ({ ...f, page: 1, ...cambios }))

    useEffect(() => {
        if (!autorizado) return
        obtenerConfig().then(setConfig).catch((e: any) => alert(e?.message || 'No se pudo cargar la configuración.', 'error'))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [autorizado])

    // El resumen por asesor no depende del asesor elegido: así la tabla sigue
    // mostrando a todos y sirve para cambiar de uno a otro.
    const { desde, hasta } = filtros
    useEffect(() => {
        if (!autorizado) return
        let vigente = true
        obtenerResumen(paramsDeResumen({ desde, hasta, vendedorId: null }))
            .then((r) => { if (vigente) setResumen(r ?? RESUMEN_VACIO) })
            .catch(() => { if (vigente) setResumen(RESUMEN_VACIO) })
        return () => { vigente = false }
    }, [autorizado, desde, hasta])

    const cargar = useCallback(async () => {
        const turno = ++pedido.current
        setCargando(true)
        try {
            const r = await listarEncuestas(paramsDeFiltros(filtros))
            if (turno !== pedido.current) return
            setLista(r)
            setError(null)
        } catch (e: any) {
            if (turno !== pedido.current) return
            setError(e?.message || 'No se pudieron cargar las encuestas.')
        } finally {
            if (turno === pedido.current) setCargando(false)
        }
    }, [filtros])

    useEffect(() => { if (autorizado) void cargar() }, [autorizado, cargar])

    if (!autorizado) return <Navigate to="/administrador" replace />

    const empresa = auth?.empresa?.nombreComercial || auth?.empresa?.razonSocial || ''
    const filas = lista?.data ?? []
    const totalPages = lista?.totalPages ?? 1
    const asesorElegido = resumen.porVendedor.find((v) => v.vendedorId === filtros.vendedorId)

    const TARJETAS = [
        { clave: 'enviadas', titulo: 'Enviadas', valor: String(resumen.enviadas), icono: 'solar:plain-bold-duotone', color: 'text-gray-800 dark:text-gray-100' },
        { clave: 'respondidas', titulo: 'Respondidas', valor: String(resumen.respondidas), icono: 'solar:chat-round-check-bold-duotone', color: 'text-blue-600 dark:text-blue-300' },
        { clave: 'tasa', titulo: 'Tasa de respuesta', valor: formatoTasa(resumen.tasaRespuesta), icono: 'solar:chart-2-bold-duotone', color: 'text-indigo-600 dark:text-indigo-300' },
        { clave: 'asesor', titulo: 'Nota asesores', valor: formatoNota(resumen.promedioAsesor), icono: 'solar:user-check-bold-duotone', color: colorNota(resumen.promedioAsesor) },
        { clave: 'experiencia', titulo: 'Nota experiencia', valor: formatoNota(resumen.promedioExperiencia), icono: 'solar:star-bold-duotone', color: colorNota(resumen.promedioExperiencia) },
    ]

    return (
        <div data-testid="encuestas-page" className="space-y-4">
            {/* Cabecera */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-xl font-black text-gray-900 dark:text-white">
                        <Icon icon="solar:star-bold-duotone" className="text-amber-500" width={26} />
                        Encuestas de satisfacción
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Cómo califican tus clientes a cada asesor y a su experiencia de compra.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <input type="date" value={filtros.desde} max={filtros.hasta || undefined} aria-label="Desde" data-testid="encuestas-desde"
                           onChange={(e) => cambiar({ desde: e.target.value })} className={campo} />
                    <input type="date" value={filtros.hasta} min={filtros.desde || undefined} aria-label="Hasta" data-testid="encuestas-hasta"
                           onChange={(e) => cambiar({ hasta: e.target.value })} className={campo} />
                    <BotonExportar endpoint="/encuestas/exportar" nombre={`encuestas_${filtros.desde || 'inicio'}_a_${filtros.hasta || 'hoy'}`}
                                   params={() => paramsDeResumen(filtros)} testId="encuestas-exportar" />
                </div>
            </div>

            {config && <Configuracion config={config} empresa={empresa} onGuardada={setConfig} />}

            {/* Resumen */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5" data-testid="encuestas-resumen">
                {TARJETAS.map((t) => (
                    <div key={t.clave} className={`${tarjeta} p-3`} data-testid={`encuestas-tarjeta-${t.clave}`}>
                        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-gray-400">
                            <Icon icon={t.icono} width={14} />
                            {t.titulo}
                        </p>
                        <p className={`text-2xl font-black ${t.color}`}>{t.valor}</p>
                    </div>
                ))}
            </div>

            {/* Por asesor */}
            <section className={`${tarjeta} overflow-hidden`}>
                <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3 dark:border-slate-700">
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white">Por asesor</h2>
                    {filtros.vendedorId !== null && (
                        <button type="button" onClick={() => cambiar({ vendedorId: null })} data-testid="encuestas-quitar-asesor"
                                className="flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                            {asesorElegido?.nombre ?? 'Asesor'}
                            <Icon icon="solar:close-circle-bold" width={14} />
                        </button>
                    )}
                </div>
                {resumen.porVendedor.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-gray-400">Todavía no hay encuestas enviadas en estas fechas.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-sm" data-testid="encuestas-por-asesor">
                            <thead>
                                <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-gray-400">
                                    <th className="px-4 py-2">Asesor</th>
                                    <th className="px-3 py-2 text-right">Enviadas</th>
                                    <th className="px-3 py-2 text-right">Respondidas</th>
                                    <th className="px-3 py-2 text-right">% resp.</th>
                                    <th className="px-3 py-2 text-right">Nota asesor</th>
                                    <th className="px-3 py-2 text-right">Nota experiencia</th>
                                    <th className="px-4 py-2 text-right">Notas bajas</th>
                                </tr>
                            </thead>
                            <tbody>
                                {resumen.porVendedor.map((v) => {
                                    const activo = v.vendedorId !== null && filtros.vendedorId === v.vendedorId
                                    return (
                                        <tr key={v.vendedorId ?? 'sin'} data-testid={`encuestas-asesor-${v.vendedorId ?? 'sin'}`}
                                            onClick={v.vendedorId !== null ? () => cambiar({ vendedorId: activo ? null : v.vendedorId }) : undefined}
                                            className={`border-t border-gray-50 dark:border-slate-700/60 ${v.vendedorId !== null ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700/40' : ''} ${activo ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}>
                                            <td className="px-4 py-2.5 font-semibold text-gray-800 dark:text-gray-100">{v.nombre}</td>
                                            <td className="px-3 py-2.5 text-right text-gray-600 dark:text-gray-300">{v.enviadas}</td>
                                            <td className="px-3 py-2.5 text-right text-gray-600 dark:text-gray-300">{v.respondidas}</td>
                                            <td className="px-3 py-2.5 text-right text-gray-600 dark:text-gray-300">{formatoTasa(tasaDe(v))}</td>
                                            <td className={`px-3 py-2.5 text-right font-bold ${colorNota(v.promedioAsesor)}`}>{formatoNota(v.promedioAsesor)}</td>
                                            <td className={`px-3 py-2.5 text-right font-bold ${colorNota(v.promedioExperiencia)}`}>{formatoNota(v.promedioExperiencia)}</td>
                                            <td className="px-4 py-2.5 text-right">
                                                {v.bajas > 0
                                                    ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700 dark:bg-red-900/20 dark:text-red-300">{v.bajas}</span>
                                                    : <span className="text-gray-300 dark:text-slate-600">0</span>}
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Detalle */}
            <section className={`${tarjeta} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-3 dark:border-slate-700">
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                        Respuestas{lista ? <span className="ml-1.5 font-normal text-gray-400">({lista.total})</span> : null}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                        <select value={filtros.estado} aria-label="Estado" data-testid="encuestas-estado" disabled={filtros.soloBajas}
                                onChange={(e) => cambiar({ estado: e.target.value as EstadoFiltro })} className={`${campo} disabled:opacity-50`}>
                            <option value="TODAS">Todas</option>
                            <option value="RESPONDIDA">Respondidas</option>
                            <option value="PENDIENTE">Sin responder</option>
                        </select>
                        <button type="button" aria-pressed={filtros.soloBajas} data-testid="encuestas-solo-bajas"
                                onClick={() => cambiar({ soloBajas: !filtros.soloBajas })}
                                className={`rounded-xl border px-3 py-2 text-sm font-bold ${
                                    filtros.soloBajas
                                        ? 'border-red-200 bg-red-100 text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300'
                                        : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300'
                                }`}>
                            Solo notas bajas
                        </button>
                    </div>
                </div>

                {error ? (
                    <div className="px-4 py-8 text-center">
                        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                        <button type="button" onClick={() => void cargar()} className="mt-2 text-sm font-bold text-blue-600 underline">Reintentar</button>
                    </div>
                ) : cargando && !lista ? (
                    <p className="px-4 py-8 text-center text-sm text-gray-400">Cargando…</p>
                ) : filas.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-gray-400" data-testid="encuestas-vacio">No hay encuestas con estos filtros.</p>
                ) : (
                    <ul className={`divide-y divide-gray-50 dark:divide-slate-700/60 ${cargando ? 'opacity-60' : ''}`} data-testid="encuestas-lista">
                        {filas.map((f) => (
                            <li key={f.id} data-testid={`encuesta-${f.id}`} className={`px-4 py-3 ${esBaja(f) ? 'bg-red-50/50 dark:bg-red-900/10' : ''}`}>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span className="font-mono text-xs font-bold text-gray-500 dark:text-gray-400">{f.referencia}</span>
                                    <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">{f.cliente || 'Cliente'}</span>
                                    <span className="text-xs text-gray-400">
                                        <Icon icon="solar:user-linear" width={12} className="mr-0.5 inline" />
                                        {f.vendedor || 'Sin asesor'}
                                    </span>
                                    <span className="ml-auto flex items-center gap-3 text-sm">
                                        {f.respondidaEn ? (
                                            <>
                                                <span className="flex items-center gap-1 text-xs text-gray-400">Asesor <Nota valor={f.notaAsesor} /></span>
                                                <span className="flex items-center gap-1 text-xs text-gray-400">Experiencia <Nota valor={f.notaExperiencia} /></span>
                                            </>
                                        ) : (
                                            <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${ENVIO[f.envioEstado]?.color ?? ENVIO.PENDIENTE.color}`}>
                                                <Icon icon={ENVIO[f.envioEstado]?.icono ?? ENVIO.PENDIENTE.icono} width={12} />
                                                {ENVIO[f.envioEstado]?.texto ?? f.envioEstado}
                                                {(f.envioEstado === 'ENVIADA' || f.envioEstado === 'MANUAL') && ' · sin responder'}
                                            </span>
                                        )}
                                    </span>
                                </div>
                                {f.comentario && (
                                    <p className="mt-1.5 whitespace-pre-wrap break-words rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:bg-slate-900/40 dark:text-gray-200">
                                        “{f.comentario}”
                                    </p>
                                )}
                                <p className="mt-1 text-[11px] text-gray-400">
                                    Venta del {moment(f.fecha).format('DD/MM/YYYY')}
                                    {f.enviadaEn ? ` · enviada ${moment(f.enviadaEn).format('DD/MM HH:mm')}` : ''}
                                    {f.respondidaEn ? ` · respondió ${moment(f.respondidaEn).format('DD/MM HH:mm')}` : ''}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}

                {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-gray-100 px-4 py-2.5 text-sm dark:border-slate-700">
                        <button type="button" disabled={filtros.page <= 1 || cargando} data-testid="encuestas-anterior"
                                onClick={() => setFiltros((f) => ({ ...f, page: f.page - 1 }))}
                                className="rounded-lg px-3 py-1.5 font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-slate-700">
                            Anterior
                        </button>
                        <span className="text-xs text-gray-400">Página {filtros.page} de {totalPages}</span>
                        <button type="button" disabled={filtros.page >= totalPages || cargando} data-testid="encuestas-siguiente"
                                onClick={() => setFiltros((f) => ({ ...f, page: f.page + 1 }))}
                                className="rounded-lg px-3 py-1.5 font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-slate-700">
                            Siguiente
                        </button>
                    </div>
                )}
            </section>
        </div>
    )
}
