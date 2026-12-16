jest.mock('@/utils/fetch', () => ({ get: jest.fn() }))
import { get } from '@/utils/fetch'
import { historialVentasProducto, precioDelProductoEnFila, precioEnMoneda, puedeElegirSede } from '../historialVentas.service'
import { paramsFormales, paramsInformales } from '@/pages/admin/facturacion/filtrosListado'

describe('historial de ventas: servicio', () => {
  it('arma la consulta solo con los filtros puestos', async () => {
    ;(get as jest.Mock).mockResolvedValue({ success: true, data: { ventas: [] } })
    await historialVentasProducto(7, { clienteId: 3, sedeId: null, fechaInicio: '2026-12-01', page: 2 })
    expect(get).toHaveBeenCalledWith('/comprobante/historial-ventas-producto/7?clienteId=3&fechaInicio=2026-12-01&page=2&limit=10')
  })

  it('error del servidor → excepción con su mensaje', async () => {
    ;(get as jest.Mock).mockResolvedValue({ success: false, error: 'Producto no encontrado' })
    await expect(historialVentasProducto(7)).rejects.toThrow('Producto no encontrado')
  })

  it('precios', () => {
    expect(precioEnMoneda(97)).toBe('S/ 97.00')
    expect(precioEnMoneda(0.118)).toBe('S/ 0.118')
    expect(precioEnMoneda(3.2, 'USD')).toBe('US$ 3.20')
  })

  it('quién elige sede: dueño y supervisor', () => {
    expect(puedeElegirSede({ rol: 'ADMIN_EMPRESA' })).toBe(true)
    expect(puedeElegirSede({ rol: 'USUARIO_EMPRESA', convertirEnSupervisor: true })).toBe(true)
    expect(puedeElegirSede({ rol: 'USUARIO_EMPRESA' })).toBe(false)
    expect(puedeElegirSede(null)).toBe(false)
  })

  it('precio del producto en la fila del listado', () => {
    expect(precioDelProductoEnFila({ tipoMoneda: 'PEN', lineasDelProducto: [{ cantidad: 2, precioUnitario: 100 }] })).toBe('S/ 100.00 × 2')
    expect(precioDelProductoEnFila({ tipoMoneda: 'USD', lineasDelProducto: [{ cantidad: 1, precioUnitario: 5 }, { cantidad: 1, precioUnitario: 4.5 }] })).toBe('US$ 5.00 × 1 · US$ 4.50 × 1')
    expect(precioDelProductoEnFila({ lineasDelProducto: [{ cantidad: 1, precioUnitario: 0, gratuito: true }] })).toBe('Gratuito × 1')
    expect(precioDelProductoEnFila({})).toBe('')
  })

  it('listados: producto y cliente viajan al listado y al exporte', () => {
    const f = { fechaInicio: '2026-12-01', fechaFin: '2026-12-31', productoId: 7, clienteId: 3 }
    expect(paramsInformales(f)).toMatchObject({ productoId: 7, clienteId: 3 })
    expect(paramsFormales(f)).toMatchObject({ productoId: 7, clienteId: 3 })
    expect(paramsFormales({ fechaInicio: 'a', fechaFin: 'b' })).not.toHaveProperty('productoId')
  })
})
