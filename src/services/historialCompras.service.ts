import { get } from '@/utils/fetch'

/** Una compra del producto: mismo contrato que backend `compras/historial-compras-producto.service.ts`. */
export interface CompraDelProducto {
  compraId: number
  proveedor: string
  proveedorDoc: string | null
  documento: string
  fecha: string
  cantidad: number
  moneda: 'PEN' | 'USD'
  precioSinIgv: number
  precioConIgv: number
  precioConIgvSoles: number
}

export interface HistorialComprasProducto {
  producto: { id: number; descripcion: string }
  precioVenta: number
  costoSinIgv: number
  costoConIgv: number
  margenPorcentaje: number | null
  compras: CompraDelProducto[]
}

export async function historialComprasProducto(productoId: number): Promise<HistorialComprasProducto> {
  const r = await get<HistorialComprasProducto>(`/compras/historial-producto/${productoId}`)
  if (!r.success || !r.data) throw new Error(r.error || 'No se pudo cargar el historial de compras')
  return r.data
}

/** Quien puede ver costos: el admin siempre; el usuario, si no los tiene ocultos. */
export function puedeVerCostos(auth: { rol?: string; ocultarPrecioCosto?: boolean } | null | undefined): boolean {
  if (!auth) return false
  if (auth.rol === 'ADMIN_EMPRESA' || auth.rol === 'ADMIN_SISTEMA') return true
  return !auth.ocultarPrecioCosto
}
