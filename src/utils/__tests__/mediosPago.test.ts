import { cuentaVinculadaA, etiquetaMedio, medioConCuenta, mediosDeCuenta, metodosDelPos } from '../mediosPago';

describe('Medios de pago configurables', () => {
  it('el POS muestra los de siempre y solo los adicionales activados', () => {
    expect(metodosDelPos({})).toEqual(['Efectivo', 'Yape', 'Plin', 'Transferencia', 'Tarjeta']);
    expect(metodosDelPos({ mediosPagoExtra: ['MERCADO PAGO', 'IZIPAY LINK', 'PAYPAL'] }))
      .toEqual(['Efectivo', 'Yape', 'Plin', 'Transferencia', 'Tarjeta', 'Izipay link', 'Mercado Pago']);
  });

  it('cada medio cae en la cuenta que lo tiene (trazabilidad del pedido)', () => {
    const cuentas = [
      { id: 1, banco: 'BCP', mediosPagoVinculados: ['YAPE', 'NIUBIZ POS', 'MERCADO PAGO'] },
      { id: 2, banco: 'INTERBANK', mediosPagoVinculados: ['PLIN', 'IZIPAY LINK', 'IZIPAY WEB'] },
      { id: 3, banco: 'BBVA', mediosPagoVinculados: ['BBVA QR'] },
    ];
    expect(cuentaVinculadaA(cuentas, 'Niubiz POS')?.banco).toBe('BCP');
    expect(cuentaVinculadaA(cuentas, 'Mercado Pago')?.banco).toBe('BCP');
    expect(cuentaVinculadaA(cuentas, 'Izipay web')?.banco).toBe('INTERBANK');
    expect(cuentaVinculadaA(cuentas, 'Plin')?.banco).toBe('INTERBANK');
    expect(cuentaVinculadaA(cuentas, 'BBVA QR')?.banco).toBe('BBVA');
    expect(cuentaVinculadaA(cuentas, 'Efectivo')).toBeUndefined();
  });

  it('una cuenta vieja con solo el campo de antes sigue funcionando', () => {
    expect(mediosDeCuenta({ medioPagoVinculado: 'YAPE' })).toEqual(['YAPE']);
    expect(cuentaVinculadaA([{ id: 9, medioPagoVinculado: 'YAPE' }], 'Yape')?.id).toBe(9);
  });

  it('etiquetas y cuenta destino', () => {
    expect(etiquetaMedio('IZIPAY LINK')).toBe('Izipay link');
    expect(etiquetaMedio('YAPE')).toBe('Yape');
    expect(medioConCuenta('Niubiz POS')).toBe(true);
    expect(medioConCuenta('Transferencia')).toBe(true);
    expect(medioConCuenta('Tarjeta')).toBe(false);
    expect(medioConCuenta('Efectivo')).toBe(false);
  });
});
