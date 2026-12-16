import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import { format } from 'date-fns'
import BuscadorFiltro from '@/components/BuscadorFiltro'
import { sedeService } from '@/services/sede.service'
import {
  buscarClientes,
  historialVentasProducto,
  precioEnMoneda,
  puedeElegirSede,
  type HistorialVentasProducto,
  type OpcionBuscada,
  type VentaDelProducto,
} from '@/services/historialVentas.service'
import { useAuthStore } from '@/zustand/auth'

// El detalle del comprobante es pesado (impresión, despacho, cobros): se carga
// recién cuando se toca un documento, no con el punto de venta.
const ModalDetalleComprobante = lazy(() => import('@/pages/admin/facturacion/ModalDetalleComprobante'))

const POR_PAGINA = 10

const fechaCorta = (f: string) => format(new Date(f), 'dd/MM/yyyy')

/** "La última vez se lo dejaste a S/ X — fecha — documento". */
export function textoUltimaVenta(v: VentaDelProducto): string {
  return `La última vez se lo dejaste a ${precioEnMoneda(v.precioUnitario, v.moneda)} — ${fechaCorta(v.fecha)} — ${v.documento}`
}

/**
 * Historial de ventas de un producto, abierto desde la tarjeta del punto de
 * venta: a quién, cuándo, a cuánto y en qué sede. Con el cliente de la venta
 * en curso, abre filtrado por él y arriba dice a cuánto se lo dejaste la
 * última vez (pedido de un cliente que venía de otro POS, 15-12).
 */
export default function ModalHistorialVentas({
  productoId,
  nombre,
  cliente,
  onClose,
}: {
  productoId: number
  nombre: string
  /** Cliente de la venta en curso: el historial abre filtrado por él. */
  cliente?: { id: number; nombre: string; nroDoc?: string | null } | null
  onClose: () => void
}) {
  const auth = useAuthStore((s: any) => s.auth)
  const sedeActiva = useAuthStore((s: any) => s.sedeActiva)
  const eligeSede = puedeElegirSede(auth)

  const [clienteFiltro, setClienteFiltro] = useState<OpcionBuscada | null>(
    cliente?.id ? { id: Number(cliente.id), nombre: cliente.nombre, detalle: cliente.nroDoc ?? null } : null,
  )
  // Por defecto, la sede en la que se está vendiendo; el dueño puede pasar a "todas" (0).
  const [sedeId, setSedeId] = useState<number>(Number(sedeActiva?.id) || 0)
  const [sedes, setSedes] = useState<{ id: number; nombre: string }[]>([])
  const [fechaInicio, setFechaInicio] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<HistorialVentasProducto | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [verComprobanteId, setVerComprobanteId] = useState<number | null>(null)

  // El punto de venta se redibuja seguido y manda un onClose nuevo cada vez.
  const cerrar = useRef(onClose)
  cerrar.current = onClose
  const detalleAbierto = useRef(false)
  detalleAbierto.current = verComprobanteId !== null

  useEffect(() => {
    const alEscape = (e: KeyboardEvent) => e.key === 'Escape' && !detalleAbierto.current && cerrar.current()
    // En captura y antes que el detalle (que se monta después): si el detalle
    // está abierto, su Escape lo cierra a él y el historial sigue.
    window.addEventListener('keydown', alEscape, true)
    return () => window.removeEventListener('keydown', alEscape, true)
  }, [])

  useEffect(() => {
    if (!eligeSede) return
    let vigente = true
    sedeService
      .listar()
      .then((r: any) => {
        const lista = Array.isArray(r) ? r : r?.data ?? []
        if (vigente) setSedes(lista.map((s: any) => ({ id: Number(s.id), nombre: String(s.nombre) })))
      })
      .catch(() => undefined)
    return () => {
      vigente = false
    }
  }, [eligeSede])

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError('')
    historialVentasProducto(productoId, {
      clienteId: clienteFiltro?.id ?? null,
      sedeId: sedeId || null,
      fechaInicio: fechaInicio || undefined,
      fechaFin: fechaFin || undefined,
      page,
      limit: POR_PAGINA,
    })
      .then((d) => vigente && setData(d))
      .catch((e: Error) => vigente && setError(e.message))
      .finally(() => vigente && setCargando(false))
    return () => {
      vigente = false
    }
  }, [productoId, clienteFiltro?.id, sedeId, fechaInicio, fechaFin, page])

  const conFiltro = <T,>(fn: (v: T) => void) => (v: T) => {
    setPage(1)
    fn(v)
  }

  const paginas = data ? Math.max(1, Math.ceil(data.total / (data.limit || POR_PAGINA))) : 1
  const desde = data ? (data.page - 1) * data.limit : 0
  const nombreSede = (id: number | null) =>
    sedes.find((s) => s.id === id)?.nombre ?? (id && Number(sedeActiva?.id) === id ? sedeActiva?.nombre : null)

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      data-testid="modal-historial-ventas"
    >
      <div
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-transparent dark:bg-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Historial de ventas</p>
            <h3 className="truncate text-base font-extrabold uppercase text-gray-900 dark:text-white">{nombre}</h3>
            {data?.producto.conVariantes && (
              <p className="text-[11px] text-gray-400">Incluye las ventas de sus variantes</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Cerrar"
            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Icon icon="solar:close-circle-linear" className="text-2xl" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <BuscadorFiltro
              label="Cliente"
              placeholder="Nombre, DNI o RUC"
              valor={clienteFiltro}
              onCambiar={conFiltro(setClienteFiltro)}
              buscar={buscarClientes}
              testId="hv-cliente"
              icono="solar:user-linear"
            />
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                Establecimiento
              </label>
              {eligeSede ? (
                <select
                  value={sedeId}
                  onChange={(e) => conFiltro(setSedeId)(Number(e.target.value))}
                  data-testid="hv-sede"
                  className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-gray-100"
                >
                  <option value={0}>Todas las sedes</option>
                  {sedes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                  {sedeId && !sedes.some((s) => s.id === sedeId) ? (
                    <option value={sedeId}>{sedeActiva?.nombre ?? `Sede ${sedeId}`}</option>
                  ) : null}
                </select>
              ) : (
                <div
                  data-testid="hv-sede-fija"
                  className="flex h-10 items-center rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {nombreSede(data?.sedeId ?? null) ?? sedeActiva?.nombre ?? 'Tu sede'}
                </div>
              )}
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                Fecha inicio
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => conFiltro(setFechaInicio)(e.target.value)}
                data-testid="hv-fecha-inicio"
                className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-gray-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                Fecha final
              </label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => conFiltro(setFechaFin)(e.target.value)}
                data-testid="hv-fecha-fin"
                className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-gray-100"
              />
            </div>
          </div>

          {clienteFiltro && data && (
            <div
              data-testid="hv-ultima-venta"
              className={`flex items-start gap-3 rounded-xl px-4 py-3 ${
                data.ultimaVenta
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/25 dark:text-emerald-200'
                  : 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Icon icon="solar:tag-price-bold-duotone" className="mt-0.5 shrink-0 text-2xl" />
              {data.ultimaVenta ? (
                <div className="min-w-0">
                  <p className="text-base font-extrabold">{textoUltimaVenta(data.ultimaVenta)}</p>
                  <p className="text-xs opacity-80">
                    {clienteFiltro.nombre} · {data.ultimaVenta.cantidad} {data.ultimaVenta.unidad}
                    {data.ultimaVenta.precioLista != null
                      ? ` · precio de lista ${precioEnMoneda(data.ultimaVenta.precioLista, data.ultimaVenta.moneda)}`
                      : ''}
                    {data.ultimaVenta.variante ? ` · ${data.ultimaVenta.variante}` : ''}
                  </p>
                </div>
              ) : (
                <p className="text-sm font-semibold">Todavía no le vendiste este producto a {clienteFiltro.nombre}.</p>
              )}
            </div>
          )}

          {error ? (
            <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>
          ) : !data ? (
            <p className="py-8 text-center text-sm text-gray-400">Cargando…</p>
          ) : data.ventas.length === 0 ? (
            <p
              data-testid="hv-vacio"
              className="rounded-xl border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-500 dark:border-slate-700"
            >
              Sin ventas de este producto con estos filtros.
            </p>
          ) : (
            <div className={`overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-700 ${cargando ? 'opacity-60' : ''}`}>
              <table className="w-full text-left text-[13px]">
                <thead className="bg-slate-50 text-xs font-bold text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Cliente</th>
                    <th className="px-3 py-2">Documento</th>
                    <th className="px-3 py-2 text-right">Cantidad</th>
                    <th className="px-3 py-2">Fecha</th>
                    <th className="px-3 py-2 text-right">Precio</th>
                    <th className="px-3 py-2">Establecimiento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-700" data-testid="hv-filas">
                  {data.ventas.map((v, i) => (
                    <tr key={v.detalleId} className="text-gray-700 dark:text-gray-200" data-testid={`hv-fila-${v.comprobanteId}`}>
                      <td className="px-3 py-2 text-gray-400">{desde + i + 1}</td>
                      <td className="px-3 py-2">
                        <p className="font-semibold">{v.cliente?.nombre ?? '—'}</p>
                        {v.cliente?.nroDoc && <p className="text-[11px] text-gray-400">{v.cliente.nroDoc}</p>}
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => setVerComprobanteId(v.comprobanteId)}
                          data-testid={`hv-doc-${v.comprobanteId}`}
                          className="font-mono text-xs font-bold text-violet-700 underline-offset-2 hover:underline dark:text-violet-300"
                          title="Ver comprobante"
                        >
                          {v.documento}
                        </button>
                        <p className="text-[11px] text-gray-400">{v.tipoDocLabel}</p>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {v.cantidad} <span className="text-[11px] text-gray-400">{v.unidad}</span>
                        {v.unidadesPorPaquete ? (
                          <p className="text-[11px] text-gray-400">paquete × {v.unidadesPorPaquete}</p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">{fechaCorta(v.fecha)}</td>
                      <td className="px-3 py-2 text-right">
                        <p className="font-bold" data-testid={`hv-precio-${v.comprobanteId}`}>
                          {v.gratuito ? 'Gratuito' : precioEnMoneda(v.precioUnitario, v.moneda)}
                        </p>
                        {v.precioLista != null && (
                          <p className="text-[11px] text-gray-400 line-through">{precioEnMoneda(v.precioLista, v.moneda)}</p>
                        )}
                        {v.variante && <p className="text-[11px] text-sky-600">{v.variante}</p>}
                        {v.enCombo && <p className="text-[11px] text-amber-600">En kit</p>}
                      </td>
                      <td className="px-3 py-2">{v.sede?.nombre ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data && data.total > 0 && (
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span data-testid="hv-resumen">
                {desde + 1}–{desde + data.ventas.length} de {data.total} ventas
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || cargando}
                  onClick={() => setPage((p) => p - 1)}
                  data-testid="hv-anterior"
                  className="rounded-lg border border-gray-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  Anterior
                </button>
                <span data-testid="hv-pagina">
                  Página {page} de {paginas}
                </span>
                <button
                  type="button"
                  disabled={page >= paginas || cargando}
                  onClick={() => setPage((p) => p + 1)}
                  data-testid="hv-siguiente"
                  className="rounded-lg border border-gray-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {verComprobanteId !== null && (
        // Fuera del clic del fondo: cerrar el detalle no cierra el historial.
        <div onClick={(e) => e.stopPropagation()}>
          <Suspense fallback={null}>
            <ModalDetalleComprobante
              comprobanteId={verComprobanteId}
              isOpen={verComprobanteId !== null}
              onClose={() => setVerComprobanteId(null)}
            />
          </Suspense>
        </div>
      )}
    </div>
  )
}
