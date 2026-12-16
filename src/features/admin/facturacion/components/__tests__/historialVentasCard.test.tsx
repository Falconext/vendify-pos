/**
 * Historial de ventas desde la tarjeta del punto de venta: el botón vive en la
 * misma foto (y en la fila de la vista Caja), no agrega el producto y, con un
 * cliente en la venta, abre filtrado por él con "La última vez se lo dejaste…".
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const venta = (over: Record<string, unknown> = {}) => ({
  detalleId: 1, comprobanteId: 55, tipoDoc: '03', tipoDocLabel: 'Boleta', documento: 'B0A1-00000012',
  fecha: '2026-12-10T17:00:00.000Z', cliente: { id: 3, nombre: 'JUAN PEREZ', nroDoc: '71820888' },
  sede: { id: 1, nombre: 'Principal' }, vendedor: 'Rosa', cantidad: 2, unidad: 'NIU', unidadesPorPaquete: null,
  moneda: 'PEN', precioUnitario: 97, precioLista: null, importe: 194, gratuito: false, enCombo: false, variante: null,
  ...over,
})

jest.mock('@/services/historialVentas.service', () => {
  const real = jest.requireActual('@/services/historialVentas.service')
  return { ...real, historialVentasProducto: jest.fn(), buscarClientes: jest.fn().mockResolvedValue([]) }
})
jest.mock('@/services/sede.service', () => ({
  sedeService: { listar: jest.fn().mockResolvedValue({ data: [{ id: 1, nombre: 'Principal' }, { id: 2, nombre: 'Norte' }] }) },
}))
jest.mock('@/pages/admin/facturacion/ModalDetalleComprobante', () => ({
  __esModule: true,
  default: ({ comprobanteId }: { comprobanteId: number }) => <div data-testid="detalle-comprobante">detalle {comprobanteId}</div>,
}))

let auth: any = { rol: 'ADMIN_EMPRESA' }
const sedeActiva = { id: 1, nombre: 'Principal' }
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel?: any) => (sel ? sel({ auth, sedeActiva }) : { auth, sedeActiva }) }))
jest.mock('@/components/Pagination', () => ({ __esModule: true, default: () => null }))
jest.mock('@/components/BarcodeScannerInput', () => ({ BarcodeScannerInput: () => null }))
jest.mock('../ModalAnticipos', () => ({ __esModule: true, default: () => null }))
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))

import { POSCatalogLayout } from '../POSCatalogLayout'
import { historialVentasProducto } from '@/services/historialVentas.service'

const producto = { __catalogType: 'PRODUCTO', id: 7, descripcion: 'TALADRO', codigo: 'PR232', precioUnitario: 100, stock: 4 }

function vmCon(overrides: Record<string, unknown> = {}) {
  const base: Record<string, unknown> = {
    catalogItems: [producto], categories: [], totalProducts: 1, searchTerm: '', listasPrecio: [], anticipos: [],
    formValues: {}, freeQuoteItem: {}, handleProductClick: jest.fn(), handleComboClick: jest.fn(), ...overrides,
  }
  return new Proxy(base, {
    get: (t, k: string) => (k in t ? t[k] : /^(set|handle|toggle|eliminar)/.test(k) ? jest.fn() : undefined),
  })
}

const respuesta = (over: Record<string, unknown> = {}) => ({
  producto: { id: 7, descripcion: 'TALADRO', conVariantes: false }, sedeId: 1, total: 1, page: 1, limit: 10,
  ventas: [venta()], ultimaVenta: null, ...over,
})

describe('historial de ventas en la tarjeta del POS', () => {
  beforeEach(() => {
    auth = { rol: 'ADMIN_EMPRESA' }
    ;(historialVentasProducto as jest.Mock).mockReset().mockResolvedValue(respuesta())
  })

  it('el botón está en la foto, abre el historial y no agrega el producto', async () => {
    const vm = vmCon()
    render(<POSCatalogLayout vm={vm} />)
    const boton = screen.getByTestId('historial-ventas-7')
    // En la misma imagen: el contenedor de la foto es el que agrega.
    expect((boton.parentElement as HTMLElement).className).toMatch(/aspect-\[4\/3\]/)
    fireEvent.click(boton)
    expect(vm.handleProductClick).not.toHaveBeenCalled()
    expect(await screen.findByText('B0A1-00000012')).toBeTruthy()
    expect(screen.getByText('JUAN PEREZ')).toBeTruthy()
    expect(screen.getByTestId('hv-precio-55').textContent).toBe('S/ 97.00')
    // Abre con la sede en la que se vende.
    expect(historialVentasProducto).toHaveBeenCalledWith(7, expect.objectContaining({ sedeId: 1, clienteId: null, page: 1 }))
  })

  it('también en la vista Caja (fila compacta)', () => {
    render(<POSCatalogLayout vm={vmCon()} layout="CAJA" />)
    expect(screen.getByTestId('historial-ventas-7')).toBeTruthy()
  })

  it('lo ve también quien tiene "ocultar precio de costo" (no es un costo)', () => {
    auth = { rol: 'USUARIO_EMPRESA', ocultarPrecioCosto: true }
    render(<POSCatalogLayout vm={vmCon()} />)
    expect(screen.getByTestId('historial-ventas-7')).toBeTruthy()
    expect(screen.queryByTestId('historial-compras-7')).toBeNull()
  })

  it('un combo no tiene historial de ventas', () => {
    render(<POSCatalogLayout vm={vmCon({ catalogItems: [{ __catalogType: 'COMBO', id: 8, nombre: 'KIT', precioCombo: 10, items: [] }] })} />)
    expect(screen.queryByTestId('historial-ventas-8')).toBeNull()
  })

  it('con cliente en la venta: abre filtrado y dice a cuánto se lo dejaste la última vez', async () => {
    ;(historialVentasProducto as jest.Mock).mockResolvedValue(respuesta({ ultimaVenta: venta() }))
    render(<POSCatalogLayout vm={vmCon({ selectedClient: { id: 3, nombre: 'JUAN PEREZ', nroDoc: '71820888' } })} />)
    fireEvent.click(screen.getByTestId('historial-ventas-7'))
    const aviso = await screen.findByTestId('hv-ultima-venta')
    expect(aviso.textContent).toContain('La última vez se lo dejaste a S/ 97.00')
    expect(aviso.textContent).toContain('B0A1-00000012')
    expect(historialVentasProducto).toHaveBeenCalledWith(7, expect.objectContaining({ clienteId: 3 }))
    expect(screen.getByTestId('hv-cliente-valor').textContent).toContain('JUAN PEREZ')
  })

  it('CLIENTES VARIOS no filtra', async () => {
    render(<POSCatalogLayout vm={vmCon({ selectedClient: { id: 1, nombre: 'CLIENTES VARIOS', nroDoc: '10000000' } })} />)
    fireEvent.click(screen.getByTestId('historial-ventas-7'))
    await screen.findByText('B0A1-00000012')
    expect(historialVentasProducto).toHaveBeenCalledWith(7, expect.objectContaining({ clienteId: null }))
    expect(screen.queryByTestId('hv-ultima-venta')).toBeNull()
  })

  it('cliente sin ventas del producto: lo dice', async () => {
    ;(historialVentasProducto as jest.Mock).mockResolvedValue(respuesta({ ventas: [], total: 0, ultimaVenta: null }))
    render(<POSCatalogLayout vm={vmCon({ selectedClient: { id: 4, nombre: 'ANA', nroDoc: '1' } })} />)
    fireEvent.click(screen.getByTestId('historial-ventas-7'))
    expect((await screen.findByTestId('hv-ultima-venta')).textContent).toContain('Todavía no le vendiste')
    expect(screen.getByTestId('hv-vacio')).toBeTruthy()
  })

  it('el documento abre el comprobante; Escape cierra primero el detalle', async () => {
    render(<POSCatalogLayout vm={vmCon()} />)
    fireEvent.click(screen.getByTestId('historial-ventas-7'))
    fireEvent.click(await screen.findByTestId('hv-doc-55'))
    expect((await screen.findByTestId('detalle-comprobante')).textContent).toBe('detalle 55')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByTestId('modal-historial-ventas')).toBeTruthy()
  })

  it('filtros: sede "todas", fechas y página', async () => {
    ;(historialVentasProducto as jest.Mock).mockResolvedValue(respuesta({ total: 25 }))
    render(<POSCatalogLayout vm={vmCon()} />)
    fireEvent.click(screen.getByTestId('historial-ventas-7'))
    await screen.findByText('Página 1 de 3')
    fireEvent.click(screen.getByTestId('hv-siguiente'))
    await waitFor(() => expect(historialVentasProducto).toHaveBeenLastCalledWith(7, expect.objectContaining({ page: 2 })))
    fireEvent.change(screen.getByTestId('hv-sede'), { target: { value: '0' } })
    await waitFor(() => expect(historialVentasProducto).toHaveBeenLastCalledWith(7, expect.objectContaining({ sedeId: null, page: 1 })))
    fireEvent.change(screen.getByTestId('hv-fecha-inicio'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByTestId('hv-fecha-fin'), { target: { value: '2026-12-15' } })
    await waitFor(() =>
      expect(historialVentasProducto).toHaveBeenLastCalledWith(7, expect.objectContaining({ fechaInicio: '2026-12-01', fechaFin: '2026-12-15' })),
    )
  })

  it('el cajero no elige sede: ve la suya fija', async () => {
    auth = { rol: 'USUARIO_EMPRESA' }
    render(<POSCatalogLayout vm={vmCon()} />)
    fireEvent.click(screen.getByTestId('historial-ventas-7'))
    await screen.findByText('B0A1-00000012')
    expect(screen.queryByTestId('hv-sede')).toBeNull()
    expect(screen.getByTestId('hv-sede-fija').textContent).toBe('Principal')
  })
})
