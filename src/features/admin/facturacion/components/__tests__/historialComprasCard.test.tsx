/**
 * Precio de compra desde la tarjeta del punto de venta: tocar el botón abre el
 * historial y NO agrega el producto (cada clic en la tarjeta agrega uno).
 */
import { fireEvent, render, screen } from '@testing-library/react'

jest.mock('@/services/historialCompras.service', () => {
  const real = jest.requireActual('@/services/historialCompras.service')
  return {
    ...real,
    historialComprasProducto: jest.fn().mockResolvedValue({
      producto: { id: 7, descripcion: 'CLAVO 2"' },
      precioVenta: 0.2,
      costoSinIgv: 0.1,
      costoConIgv: 0.118,
      margenPorcentaje: 41,
      compras: [
        { compraId: 1, proveedor: 'HERRAMIENTAS SAC', proveedorDoc: '20538827224', documento: 'F001-3218', fecha: '2026-07-12T00:00:00.000Z', cantidad: 5000, moneda: 'PEN', precioSinIgv: 0.1, precioConIgv: 0.118, precioConIgvSoles: 0.118 },
      ],
    }),
  }
})

let auth: any = { rol: 'ADMIN_EMPRESA' }
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel?: any) => (sel ? sel({ auth }) : { auth }) }))
jest.mock('@/components/Pagination', () => ({ __esModule: true, default: () => null }))
jest.mock('@/components/BarcodeScannerInput', () => ({ BarcodeScannerInput: () => null }))
jest.mock('../ModalAnticipos', () => ({ __esModule: true, default: () => null }))
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))

import { POSCatalogLayout } from '../POSCatalogLayout'
import { historialComprasProducto } from '@/services/historialCompras.service'

const producto = { __catalogType: 'PRODUCTO', id: 7, descripcion: 'CLAVO 2"', codigo: 'PR232', precioUnitario: 0.2, stock: 4523 }

function vmCon(overrides: Record<string, unknown> = {}) {
  const base: Record<string, unknown> = {
    catalogItems: [producto],
    categories: [],
    totalProducts: 1,
    searchTerm: '',
    listasPrecio: [],
    anticipos: [],
    formValues: {},
    freeQuoteItem: {},
    handleProductClick: jest.fn(),
    handleComboClick: jest.fn(),
    ...overrides,
  }
  return new Proxy(base, {
    get: (t, k: string) => (k in t ? t[k] : /^(set|handle|toggle|eliminar)/.test(k) ? jest.fn() : undefined),
  })
}

describe('botón de precio de compra en la tarjeta del POS', () => {
  beforeEach(() => {
    auth = { rol: 'ADMIN_EMPRESA' }
    ;(historialComprasProducto as jest.Mock).mockClear()
  })

  it('abre el historial sin agregar el producto al carrito', async () => {
    const vm = vmCon()
    render(<POSCatalogLayout vm={vm} />)
    fireEvent.click(screen.getByTestId('historial-compras-7'))
    expect(vm.handleProductClick).not.toHaveBeenCalled()
    expect(await screen.findByText('HERRAMIENTAS SAC')).toBeTruthy()
    expect(screen.getByText('F001-3218')).toBeTruthy()
    expect(historialComprasProducto).toHaveBeenCalledWith(7)
  })

  it('tocar la foto sigue agregando el producto', () => {
    const vm = vmCon()
    render(<POSCatalogLayout vm={vm} />)
    // El área de la foto es la que agrega; el botón vive adentro.
    fireEvent.click(screen.getByTestId('historial-compras-7').parentElement as HTMLElement)
    expect(vm.handleProductClick).toHaveBeenCalledTimes(1)
  })

  it('el usuario con "ocultar precio de costo" no ve el botón', () => {
    auth = { rol: 'USUARIO_EMPRESA', ocultarPrecioCosto: true }
    render(<POSCatalogLayout vm={vmCon()} />)
    expect(screen.queryByTestId('historial-compras-7')).toBeNull()
  })

  it('el usuario sin esa marca sí lo ve; el admin con la marca también', () => {
    auth = { rol: 'USUARIO_EMPRESA', ocultarPrecioCosto: false }
    const { unmount } = render(<POSCatalogLayout vm={vmCon()} />)
    expect(screen.getByTestId('historial-compras-7')).toBeTruthy()
    unmount()
    auth = { rol: 'ADMIN_EMPRESA', ocultarPrecioCosto: true }
    render(<POSCatalogLayout vm={vmCon()} />)
    expect(screen.getByTestId('historial-compras-7')).toBeTruthy()
  })

  it('un combo o un servicio no tiene historial de compras', () => {
    render(
      <POSCatalogLayout
        vm={vmCon({
          catalogItems: [
            { __catalogType: 'COMBO', id: 8, nombre: 'KIT', precioCombo: 10, items: [] },
            { __catalogType: 'PRODUCTO', id: 9, descripcion: 'INSTALACIÓN', precioUnitario: 50, atributosTecnicos: { tipoProducto: 'SERVICIO' } },
          ],
        })}
      />,
    )
    expect(screen.queryByTestId('historial-compras-8')).toBeNull()
    expect(screen.queryByTestId('historial-compras-9')).toBeNull()
  })

  it('Escape cierra el historial', async () => {
    render(<POSCatalogLayout vm={vmCon()} />)
    fireEvent.click(screen.getByTestId('historial-compras-7'))
    await screen.findByText('HERRAMIENTAS SAC')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('modal-historial-compras')).toBeNull()
  })
})
