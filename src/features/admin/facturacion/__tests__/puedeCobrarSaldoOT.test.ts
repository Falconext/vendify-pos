import { puedeCobrarSaldoOT } from '../utils/puedeCobrarSaldoOT';

const ot = { tipoDoc: 'OT', saldo: 105, estadoPago: 'PAGO_PARCIAL', estadoEnvioSunat: 'NO_APLICA', convertidoA: null };

describe('puedeCobrarSaldoOT', () => {
  test('OT con saldo y sin convertir: se cobra desde el panel (LINNA OT01-20)', () => {
    expect(puedeCobrarSaldoOT(ot)).toBe(true);
  });

  test('ya convertida: el saldo se cobra en su nota', () => {
    expect(puedeCobrarSaldoOT({ ...ot, convertidoA: 'NV01-96' })).toBe(false);
  });

  test('sin saldo, anulada o que no es OT: no aparece', () => {
    expect(puedeCobrarSaldoOT({ ...ot, saldo: 0 })).toBe(false);
    expect(puedeCobrarSaldoOT({ ...ot, estadoPago: 'ANULADO' })).toBe(false);
    expect(puedeCobrarSaldoOT(ot, 'ANULADO')).toBe(false);
    expect(puedeCobrarSaldoOT({ ...ot, tipoDoc: 'NV' })).toBe(false);
    expect(puedeCobrarSaldoOT(null)).toBe(false);
  });
});
