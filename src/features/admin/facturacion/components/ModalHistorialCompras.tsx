import { useEffect, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import { format } from 'date-fns'
import { historialComprasProducto, type HistorialComprasProducto } from '@/services/historialCompras.service'

const soles = (n: number) => `S/ ${n.toFixed(n < 1 ? 4 : 2).replace(/(\.\d\d)0+$/, '$1')}`
const enMoneda = (n: number, moneda: string) =>
  moneda === 'USD' ? `US$ ${n.toFixed(n < 1 ? 4 : 2).replace(/(\.\d\d)0+$/, '$1')}` : soles(n)

/**
 * Las últimas compras de un producto, abiertas desde la tarjeta del punto de
 * venta (ferretería, 30-11: "cuando llega algún proveedor y quiero ver el
 * precio de compra, irse hasta inventario tarda un poquito más").
 */
export default function ModalHistorialCompras({
  productoId,
  nombre,
  onClose,
}: {
  productoId: number
  nombre: string
  onClose: () => void
}) {
  const [data, setData] = useState<HistorialComprasProducto | null>(null)
  const [error, setError] = useState('')
  // El punto de venta se redibuja seguido y manda un onClose nuevo cada vez:
  // en las dependencias, volvería a pedir el historial en cada render.
  const cerrar = useRef(onClose)
  cerrar.current = onClose

  useEffect(() => {
    let vigente = true
    historialComprasProducto(productoId)
      .then((d) => vigente && setData(d))
      .catch((e: Error) => vigente && setError(e.message))
    const alEscape = (e: KeyboardEvent) => e.key === 'Escape' && cerrar.current()
    window.addEventListener('keydown', alEscape)
    return () => {
      vigente = false
      window.removeEventListener('keydown', alEscape)
    }
  }, [productoId])

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      data-testid="modal-historial-compras"
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-transparent dark:bg-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">Historial de compras</p>
            <h3 className="truncate text-base font-extrabold uppercase text-gray-900 dark:text-white">{nombre}</h3>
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
          {error ? (
            <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>
          ) : !data ? (
            <p className="py-8 text-center text-sm text-gray-400">Cargando…</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                  <p className="text-xs text-slate-500">Costo actual</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white" data-testid="costo-actual">
                    {soles(data.costoConIgv)}
                  </p>
                  <p className="text-[11px] text-slate-400">{soles(data.costoSinIgv)} sin IGV</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-900/20">
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">Precio de venta</p>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{soles(data.precioVenta)}</p>
                </div>
                <div className="rounded-xl bg-violet-50 p-3 dark:bg-violet-900/20">
                  <p className="text-xs text-violet-700 dark:text-violet-300">Margen</p>
                  <p className="text-lg font-bold text-violet-700 dark:text-violet-300" data-testid="margen">
                    {data.margenPorcentaje == null ? '—' : `${data.margenPorcentaje.toFixed(1)} %`}
                  </p>
                </div>
              </div>

              {data.compras.length === 0 ? (
                <p className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center text-sm text-gray-500 dark:border-slate-700">
                  Sin compras registradas para este producto. El costo de arriba es el que tiene guardado.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-700">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-slate-50 text-xs font-bold text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Proveedor</th>
                        <th className="px-3 py-2">Documento</th>
                        <th className="px-3 py-2">Fecha</th>
                        <th className="px-3 py-2 text-right">Cant.</th>
                        <th className="px-3 py-2 text-right">Precio (con IGV)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-slate-700" data-testid="filas-compras">
                      {data.compras.map((c, i) => (
                        <tr key={`${c.compraId}-${i}`} className="text-gray-700 dark:text-gray-200">
                          <td className="px-3 py-2 text-gray-400">{i + 1}</td>
                          <td className="px-3 py-2">
                            <p className="font-semibold">{c.proveedor}</p>
                            {c.proveedorDoc && <p className="text-[11px] text-gray-400">{c.proveedorDoc}</p>}
                          </td>
                          <td className="px-3 py-2 font-mono text-xs">{c.documento}</td>
                          <td className="px-3 py-2">{format(new Date(c.fecha), 'dd/MM/yyyy')}</td>
                          <td className="px-3 py-2 text-right">{c.cantidad}</td>
                          <td className="px-3 py-2 text-right">
                            <p className="font-bold">{enMoneda(c.precioConIgv, c.moneda)}</p>
                            <p className="text-[11px] text-gray-400">
                              {enMoneda(c.precioSinIgv, c.moneda)} sin IGV
                              {c.moneda === 'USD' ? ` · ${soles(c.precioConIgvSoles)}` : ''}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
