import { get } from '@/utils/fetch'

/** Una venta del producto: mismo contrato que backend `comprobante/historial-ventas-producto.ts`. */
export interface VentaDelProducto {
  detalleId: number
  comprobanteId: number
  tipoDoc: string
  tipoDocLabel: string
  documento: string
  fecha: string
  cliente: { id: number; nombre: string; nroDoc: string | null } | null
  sede: { id: number; nombre: string } | null
  vendedor: string | null
  cantidad: number
  unidad: string
  unidadesPorPaquete: number | null
  moneda: 'PEN' | 'USD'
  /** Lo cobrado por unidad, con IGV y con el descuento de la línea. */
  precioUnitario: number
  /** Precio de lista por unidad si la línea tuvo descuento. */
  precioLista: number | null
  importe: number
  gratuito: boolean
  enCombo: boolean
  variante: string | null
}

export interface HistorialVentasProducto {
  producto: { id: number; descripcion: string; conVariantes: boolean }
  /** Sede con la que filtró el servidor (al cajero lo deja en la suya). */
  sedeId: number | null
  total: number
  page: number
  limit: number
  ventas: VentaDelProducto[]
  /** Con cliente: su última venta de este producto (sin obsequios), sin importar las fechas. */
  ultimaVenta: VentaDelProducto | null
}

export interface FiltrosHistorialVentas {
  clienteId?: number | null
  /** null o 0 = todas las sedes (solo si el usuario puede verlas). */
  sedeId?: number | null
  fechaInicio?: string
  fechaFin?: string
  page?: number
  limit?: number
}

export async function historialVentasProducto(
  productoId: number,
  filtros: FiltrosHistorialVentas = {},
): Promise<HistorialVentasProducto> {
  const q = new URLSearchParams()
  if (filtros.clienteId) q.set('clienteId', String(filtros.clienteId))
  if (filtros.sedeId) q.set('sedeId', String(filtros.sedeId))
  if (filtros.fechaInicio) q.set('fechaInicio', filtros.fechaInicio)
  if (filtros.fechaFin) q.set('fechaFin', filtros.fechaFin)
  q.set('page', String(filtros.page ?? 1))
  q.set('limit', String(filtros.limit ?? 10))
  const r = await get<HistorialVentasProducto>(`/comprobante/historial-ventas-producto/${productoId}?${q.toString()}`)
  if (!r.success || !r.data) throw new Error(r.error || 'No se pudo cargar el historial de ventas')
  return r.data
}

/** Quien elige sede (o todas): el dueño y el supervisor. Al resto el servidor lo deja en la suya. */
export function puedeElegirSede(auth: { rol?: string; convertirEnSupervisor?: boolean } | null | undefined): boolean {
  if (!auth) return false
  return auth.rol === 'ADMIN_EMPRESA' || auth.rol === 'ADMIN_SISTEMA' || Boolean(auth.convertirEnSupervisor)
}

/** S/ 12.50 · US$ 3.20 (hasta 4 decimales si el precio es menor a 1). */
export function precioEnMoneda(n: number, moneda: string = 'PEN'): string {
  const txt = n.toFixed(n > 0 && n < 1 ? 4 : 2).replace(/(\.\d\d\d*?)0+$/, '$1')
  return `${moneda === 'USD' ? 'US$' : 'S/'} ${txt}`
}

export interface OpcionBuscada {
  id: number
  nombre: string
  detalle?: string | null
}

/** Clientes para los filtros (nombre, documento, celular o alias). */
export async function buscarClientes(texto: string): Promise<OpcionBuscada[]> {
  const r: any = await get(`clientes?search=${encodeURIComponent(texto)}&limit=8`)
  const lista = r?.data?.clientes ?? r?.data?.data ?? []
  return (Array.isArray(lista) ? lista : []).map((c: any) => ({
    id: Number(c.id),
    nombre: String(c.nombre ?? ''),
    detalle: c.nroDoc || null,
  }))
}

/** Productos para el filtro del listado (nombre o código). */
export async function buscarProductos(texto: string): Promise<OpcionBuscada[]> {
  const r: any = await get(`productos?search=${encodeURIComponent(texto)}&limit=8&page=1`)
  const lista = r?.data?.productos ?? []
  return (Array.isArray(lista) ? lista : []).map((p: any) => ({
    id: Number(p.id),
    nombre: String(p.descripcion ?? ''),
    detalle: p.codigo ? String(p.codigo).toUpperCase() : null,
  }))
}

/**
 * Listado de comprobantes filtrado por producto: a cuánto salió ese producto
 * en la fila ("S/ 97.00 × 1"). Varias líneas del mismo producto se listan
 * juntas. Vacío si la fila no trae `lineasDelProducto` (sin filtro).
 */
export function precioDelProductoEnFila(item: {
  tipoMoneda?: string | null
  lineasDelProducto?: { cantidad: number; precioUnitario: number; gratuito?: boolean }[] | null
}): string {
  const lineas = item?.lineasDelProducto ?? []
  if (!lineas.length) return ''
  const moneda = String(item.tipoMoneda || 'PEN').toUpperCase() === 'USD' ? 'USD' : 'PEN'
  return lineas
    .map((l) => `${l.gratuito ? 'Gratuito' : precioEnMoneda(Number(l.precioUnitario) || 0, moneda)} × ${Number(l.cantidad) || 0}`)
    .join(' · ')
}
