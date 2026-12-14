/**
 * Nota de venta con envío contraentrega (PUNTO FERRETERO, 03-12): el saldo se
 * imprime como "Saldo contraentrega" y no como crédito; sin envío
 * contraentrega todo sigue igual.
 */
import { render } from '@testing-library/react';
import ComprobantePrintPage from '../comprobanteImprimir';

jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel: any) => sel({ sedeActiva: null }) }));
jest.mock('@/zustand/sedes', () => ({ useSedesStore: () => ({ sedes: [], listarSedes: jest.fn() }) }));
jest.mock('@/lib/branding', () => ({ BRAND: { name: 'Krezka', website: 'https://krezka.com' } }));

const empresa = {
  razonSocial: 'NEGOCIO SAC', nombreComercial: 'NEGOCIO', ruc: '20600000001',
  direccion: 'AV. LIMA 1', rubro: { nombre: 'Ventas' }, celular: '900000000',
};

const imprimir = (size: 'TICKET' | 'A4', receipt: string, formValues: any, selectedClient: any) =>
  render(
    <ComprobantePrintPage
      company={{ email: 'x@x.com', empresa }}
      formValues={{
        serie: 'NV01', correlativo: '205', fechaEmision: new Date().toISOString(),
        mtoOperGravadas: 84.75, subTotal: 84.75, mtoIGV: 15.25, mtoImpVenta: 100, ...formValues,
      }}
      size={size}
      serie="B001"
      correlative="10"
      productsInvoice={[{ cantidad: 1, unidad: 'NIU', descripcion: 'PRODUCTO', precioUnitario: 100, total: 100 }]}
      total="100.00"
      mode="preview"
      receipt={receipt}
      selectedClient={selectedClient}
      totalInWords="CIEN CON 00/100 SOLES"
      observation=""
      includeProductImages={false}
    />,
  ).container.textContent || '';

const cliente = { nombre: 'JUAN PEREZ', nroDoc: '45678912', telefono: '987654321' };
const credito = { medioPago: 'CREDITO', formaPagoTipo: 'Credito', pagoInicialMonto: 20, pagoInicialMetodo: 'YAPE', saldo: 80, fechaVencimientoCredito: '2026-12-03', cuotas: [{ monto: 80, fechaVencimiento: '2026-12-03' }] };
const cod = { transportista: 'SHALOM_COD', montoCOD: 80 };

for (const size of ['TICKET', 'A4'] as const) {
  it(`${size}: con Shalom contraentrega dice CONTRAENTREGA y "Saldo contraentrega", sin crédito ni cuotas`, () => {
    const t = imprimir(size, 'NOTA DE VENTA', { ...credito, envioDespacho: cod }, cliente);
    expect(t).toMatch(/CONTRAENTREGA/);
    expect(t).toMatch(/SALDO CONTRAENTREGA:\s*S\/\s*80\.00/);
    expect(t).not.toMatch(/CRÉDITO|SALDO PENDIENTE|CUOTA|VENCIMIENTO/);
    expect(t).toMatch(/ADELANTO:\s*YAPE S\/\s*20\.00/);
  });

  it(`${size}: reparto propio que cobra al entregar, también`, () => {
    const t = imprimir(size, 'NOTA DE VENTA', { ...credito, envioDespacho: { transportista: 'PROPIOS', tipoVentaReparto: 'CONTRAENTREGA' } }, cliente);
    expect(t).toMatch(/SALDO CONTRAENTREGA:\s*S\/\s*80\.00/);
    expect(t).not.toMatch(/CRÉDITO/);
  });

  it(`${size}: sin envío contraentrega sigue siendo crédito`, () => {
    const t = imprimir(size, 'NOTA DE VENTA', { ...credito, envioDespacho: { transportista: 'SHALOM_PRO', montoCOD: 0 } }, cliente);
    expect(t).toMatch(/CRÉDITO/);
    expect(t).toMatch(/SALDO PENDIENTE:\s*S\/\s*80\.00/);
    expect(t).not.toMatch(/CONTRAENTREGA/);
  });
}

it('ticket: contraentrega ya rendida por el repartidor vuelve al texto de siempre', () => {
  const t = imprimir('TICKET', 'NOTA DE VENTA', { ...credito, envioDespacho: { ...cod, cobroConfirmadoEn: '2026-12-03' } }, cliente);
  expect(t).not.toMatch(/CONTRAENTREGA/);
});

it('ticket: una boleta con envío contraentrega no cambia (solo nota de venta)', () => {
  const t = imprimir('TICKET', 'BOLETA', { ...credito, envioDespacho: cod }, cliente);
  expect(t).toMatch(/CRÉDITO/);
  expect(t).not.toMatch(/SALDO CONTRAENTREGA/);
});
