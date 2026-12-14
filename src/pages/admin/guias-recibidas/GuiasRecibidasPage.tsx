/**
 * Guías recibidas: las guías de papel que entregan los clientes con el equipo
 * que dejan para reparar o darle servicio, guardadas con su foto para
 * encontrarlas cuando haya un reclamo (pedido de un taller que las perdía).
 *
 * La usa quien atiende el mostrador, muchas veces desde el celular: registrar
 * es tomar la foto, elegir el cliente y guardar. Anular es solo de administración.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import { useAuthStore } from '@/zustand/auth'
import { useDebounce } from '@/hooks/useDebounce'
import FormularioGuia from './FormularioGuia'
import DetalleGuia from './DetalleGuia'
import { listarGuias } from './guiasRecibidasApi'
import {
    FILTROS_INICIALES, formatoDia, nombreCliente, paramsDeFiltros, totalPaginas,
    type EstadoFiltro, type FiltrosGuias, type GuiaRecibida, type ListaGuias,
} from './guiasRecibidasModelo'

const campo = 'rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200'
const tarjeta = 'rounded-2xl border border-gray-100 bg-white dark:border-slate-700 dark:bg-slate-800'

function FilaGuia({ guia, onAbrir }: { guia: GuiaRecibida; onAbrir: (g: GuiaRecibida) => void }) {
    const portada = guia.fotos[0]
    const anulada = !!guia.anuladaEn
    return (
        <li>
            <button type="button" onClick={() => onAbrir(guia)} data-testid={`guia-${guia.id}`}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-slate-700/40 ${anulada ? 'opacity-60' : ''}`}>
                <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-100 dark:border-slate-700 dark:bg-slate-900">
                    {portada
                        ? <img src={portada.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                        : <Icon icon="solar:document-linear" className="m-auto h-full text-gray-300" width={22} />}
                    {guia.fotos.length > 1 && (
                        <span className="absolute bottom-0 right-0 rounded-tl-md bg-black/60 px-1 text-[10px] font-bold text-white">{guia.fotos.length}</span>
                    )}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-sm font-bold text-gray-900 dark:text-white">{guia.numero || 'Sin número'}</span>
                        {anulada && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-900/20 dark:text-red-300">Anulada</span>}
                    </div>
                    <p className="truncate text-sm text-gray-700 dark:text-gray-200">{nombreCliente(guia)}</p>
                    {guia.equipo && <p className="truncate text-xs text-gray-400">{guia.equipo}</p>}
                </div>
                <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">{formatoDia(guia.fecha)}</p>
                    {guia.usuarioNombre && <p className="hidden text-[11px] text-gray-400 sm:block">{guia.usuarioNombre}</p>}
                </div>
                <Icon icon="solar:alt-arrow-right-linear" className="shrink-0 text-gray-300" width={18} />
            </button>
        </li>
    )
}

export default function GuiasRecibidasPage() {
    const auth = useAuthStore((s: any) => s.auth)
    const puedeAnular = auth?.rol === 'ADMIN_EMPRESA' || auth?.rol === 'ADMIN_SISTEMA'
    const [filtros, setFiltros] = useState<FiltrosGuias>(FILTROS_INICIALES)
    const [texto, setTexto] = useState('')
    const q = useDebounce(texto, 350)
    const [lista, setLista] = useState<ListaGuias | null>(null)
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [formulario, setFormulario] = useState<{ abierto: boolean; guia: GuiaRecibida | null }>({ abierto: false, guia: null })
    const [detalle, setDetalle] = useState<GuiaRecibida | null>(null)
    const pedido = useRef(0)

    const cambiar = (c: Partial<FiltrosGuias>) => setFiltros((f) => ({ ...f, ...c, page: 1 }))
    useEffect(() => { setFiltros((f) => (f.q === q ? f : { ...f, q, page: 1 })) }, [q])

    const cargar = useCallback(async () => {
        const turno = ++pedido.current
        setCargando(true)
        setError(null)
        try {
            const r = await listarGuias(paramsDeFiltros(filtros))
            if (turno === pedido.current) setLista(r)
        } catch (e: any) {
            if (turno === pedido.current) setError(e?.message || 'No se pudieron cargar las guías.')
        } finally {
            if (turno === pedido.current) setCargando(false)
        }
    }, [filtros])

    useEffect(() => { void cargar() }, [cargar])

    // Lo que cambió en el detalle o el formulario se refleja sin recargar la lista entera.
    const actualizada = (g: GuiaRecibida) => {
        setDetalle((d) => (d && d.id === g.id ? g : d))
        setLista((l) => (l ? { ...l, items: l.items.map((x) => (x.id === g.id ? g : x)) } : l))
    }

    const filas = lista?.items ?? []
    const paginas = totalPaginas(lista?.total ?? 0)
    const hayFiltros = !!(filtros.q || filtros.desde || filtros.hasta || filtros.estado !== 'VIGENTES')

    return (
        <div data-testid="guias-recibidas-page" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="flex items-center gap-2 text-xl font-black text-gray-900 dark:text-white">
                        <Icon icon="solar:document-text-bold-duotone" className="text-indigo-500" width={26} />
                        Guías recibidas
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Las guías que te entregan tus clientes con sus equipos, guardadas con su foto.</p>
                </div>
                <button type="button" onClick={() => setFormulario({ abierto: true, guia: null })} data-testid="guia-nueva"
                        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">
                    <Icon icon="solar:camera-add-bold-duotone" width={18} />
                    Registrar guía
                </button>
            </div>

            <section className={`${tarjeta} overflow-hidden`}>
                <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-3 dark:border-slate-700">
                    <div className="relative min-w-[200px] flex-1">
                        <Icon icon="solar:magnifer-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" width={16} />
                        <input value={texto} onChange={(e) => setTexto(e.target.value)} data-testid="guias-buscar"
                               placeholder="Buscar por N° de guía, cliente, DNI/RUC o equipo" className={`${campo} w-full pl-9`} />
                    </div>
                    <input type="date" value={filtros.desde} max={filtros.hasta || undefined} aria-label="Desde" data-testid="guias-desde"
                           onChange={(e) => cambiar({ desde: e.target.value })} className={campo} />
                    <input type="date" value={filtros.hasta} min={filtros.desde || undefined} aria-label="Hasta" data-testid="guias-hasta"
                           onChange={(e) => cambiar({ hasta: e.target.value })} className={campo} />
                    <select value={filtros.estado} aria-label="Estado" data-testid="guias-estado"
                            onChange={(e) => cambiar({ estado: e.target.value as EstadoFiltro })} className={campo}>
                        <option value="VIGENTES">Vigentes</option>
                        <option value="ANULADAS">Anuladas</option>
                        <option value="TODAS">Todas</option>
                    </select>
                    {hayFiltros && (
                        <button type="button" onClick={() => { setTexto(''); setFiltros(FILTROS_INICIALES) }} data-testid="guias-limpiar"
                                className="text-xs font-bold text-gray-500 hover:text-gray-700 dark:text-gray-400">
                            Limpiar
                        </button>
                    )}
                </div>

                {error ? (
                    <div className="px-4 py-8 text-center">
                        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                        <button type="button" onClick={() => void cargar()} className="mt-2 text-sm font-bold text-blue-600 underline">Reintentar</button>
                    </div>
                ) : cargando && !lista ? (
                    <p className="px-4 py-8 text-center text-sm text-gray-400">Cargando…</p>
                ) : filas.length === 0 ? (
                    <div className="px-4 py-10 text-center" data-testid="guias-vacio">
                        <Icon icon="solar:document-add-linear" className="mx-auto text-gray-300" width={40} />
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            {hayFiltros ? 'No hay guías con estos filtros.' : 'Todavía no registraste ninguna guía.'}
                        </p>
                        {!hayFiltros && (
                            <p className="mt-1 text-xs text-gray-400">Cuando un cliente te deje un equipo con su guía, tómale una foto con «Registrar guía».</p>
                        )}
                    </div>
                ) : (
                    <ul className={`divide-y divide-gray-50 dark:divide-slate-700/60 ${cargando ? 'opacity-60' : ''}`} data-testid="guias-lista">
                        {filas.map((g) => <FilaGuia key={g.id} guia={g} onAbrir={setDetalle} />)}
                    </ul>
                )}

                {(lista?.total ?? 0) > 0 && (
                    <div className="flex items-center justify-between border-t border-gray-100 px-4 py-2.5 text-sm dark:border-slate-700">
                        <button type="button" disabled={filtros.page <= 1 || cargando} data-testid="guias-anterior"
                                onClick={() => setFiltros((f) => ({ ...f, page: f.page - 1 }))}
                                className="rounded-lg px-3 py-1.5 font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-slate-700">
                            Anterior
                        </button>
                        <span className="text-xs text-gray-400" data-testid="guias-total">
                            {lista?.total} guía{lista?.total === 1 ? '' : 's'} · página {filtros.page} de {paginas}
                        </span>
                        <button type="button" disabled={filtros.page >= paginas || cargando} data-testid="guias-siguiente"
                                onClick={() => setFiltros((f) => ({ ...f, page: f.page + 1 }))}
                                className="rounded-lg px-3 py-1.5 font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-300 dark:hover:bg-slate-700">
                            Siguiente
                        </button>
                    </div>
                )}
            </section>

            <FormularioGuia abierto={formulario.abierto} guia={formulario.guia}
                            onCerrar={() => setFormulario({ abierto: false, guia: null })}
                            onGuardada={(g) => {
                                const eraNueva = !formulario.guia
                                setFormulario({ abierto: false, guia: null })
                                if (eraNueva) { setDetalle(null); void cargar() } else actualizada(g)
                            }} />
            <DetalleGuia guia={formulario.abierto ? null : detalle} puedeAnular={puedeAnular}
                         onCerrar={() => setDetalle(null)}
                         onCambio={(g) => { actualizada(g); if (g.anuladaEn && filtros.estado === 'VIGENTES') void cargar() }}
                         onEditar={(g) => setFormulario({ abierto: true, guia: g })} />
        </div>
    )
}
