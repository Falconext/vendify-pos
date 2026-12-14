import { formatoSoles } from '../moneda';

describe('formatoSoles', () => {
  it.each([
    [0, 'S/ 0.00'],
    [5, 'S/ 5.00'],
    [12.5, 'S/ 12.50'],
    [999.999, 'S/ 1,000.00'],
    [1234.5, 'S/ 1,234.50'],
    [1234567.891, 'S/ 1,234,567.89'],
    ['2500', 'S/ 2,500.00'],
    ['19.9', 'S/ 19.90'],
    [-1500, 'S/ -1,500.00'],
    [-0.001, 'S/ 0.00'],
  ])('%p → %p', (monto, esperado) => {
    expect(formatoSoles(monto)).toBe(esperado);
  });

  it.each([null, undefined, '', 'abc', NaN, Infinity])('%p (vacío o no numérico) → S/ 0.00', (monto) => {
    expect(formatoSoles(monto as any)).toBe('S/ 0.00');
  });
});
