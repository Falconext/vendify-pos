/**
 * El celular del cliente sale solo en el ticket y el A4 (de su ficha o, si no
 * lo tiene, del envío coordinado), y lo cobrado de una venta con saldo se
 * imprime como ADELANTO junto al SALDO PENDIENTE.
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
        serie: 'B001', correlativo: '10', fechaEmision: new Date().toISOString(),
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

it('ticket: celular del cliente + adelanto y saldo pendiente al contado', () => {
  const t = imprimir('TICKET', 'BOLETA', { medioPago: 'EFECTIVO', saldo: 60 }, cliente);
  expect(t).toMatch(/CELULAR:\s*987654321/);
  expect(t).toMatch(/ADELANTO:\s*S\/\s*40\.00/);
  expect(t).toMatch(/SALDO PENDIENTE:\s*S\/\s*60\.00/);
});

it('ticket: venta pagada completa sigue diciendo PAGADO y sin saldo', () => {
  const t = imprimir('TICKET', 'BOLETA', { medioPago: 'EFECTIVO' }, cliente);
  expect(t).toMatch(/PAGADO:\s*S\/\s*100\.00/);
  expect(t).not.toMatch(/ADELANTO|SALDO PENDIENTE/);
});

it('ticket crédito con inicial: ADELANTO y SALDO PENDIENTE', () => {
  const t = imprimir('TICKET', 'FACTURA', { medioPago: 'CREDITO', formaPagoTipo: 'CREDITO', pagoInicialMonto: 30, pagoInicialMetodo: 'YAPE' }, cliente);
  expect(t).toMatch(/ADELANTO:\s*YAPE S\/\s*30\.00/);
  expect(t).toMatch(/SALDO PENDIENTE:\s*S\/\s*70\.00/);
});

it('A4: sin celular en la ficha usa el del envío coordinado', () => {
  const t = imprimir('A4', 'BOLETA', { medioPago: 'EFECTIVO', saldo: 60, envioDespacho: { celularDest: '912345678' } }, { ...cliente, telefono: '' });
  expect(t).toMatch(/CELULAR:\s*912345678/);
  expect(t).toMatch(/ADELANTO:\s*S\/\s*40\.00/);
  expect(t).toMatch(/SALDO PENDIENTE:\s*S\/\s*60\.00/);
});

it('A4 nota de venta al contado con saldo: adelanto y saldo pendiente', () => {
  const t = imprimir('A4', 'NOTA DE VENTA', { medioPago: 'EFECTIVO', saldo: 25 }, cliente);
  expect(t).toMatch(/ADELANTO:\s*S\/\s*75\.00/);
  expect(t).toMatch(/SALDO PENDIENTE:\s*S\/\s*25\.00/);
});
