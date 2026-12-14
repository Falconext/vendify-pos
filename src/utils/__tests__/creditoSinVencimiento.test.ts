import { creditoSinVencimientoPermitido } from '../opcionesVentaEmpresa';

describe('Notas al crédito sin fecha de vencimiento (PF 10-12)', () => {
    const conOpcion = { empresa: { creditoNotasSinVencimiento: true } };
    const sinOpcion = { empresa: { creditoNotasSinVencimiento: false } };

    it('con la opción: nota de pedido y nota de venta sin vencimiento', () => {
        expect(creditoSinVencimientoPermitido(conOpcion, 'NP')).toBe(true);
        expect(creditoSinVencimientoPermitido(conOpcion, 'nv')).toBe(true);
    });
    it('con la opción: boleta y factura la siguen pidiendo', () => {
        expect(creditoSinVencimientoPermitido(conOpcion, '01')).toBe(false);
        expect(creditoSinVencimientoPermitido(conOpcion, '03')).toBe(false);
        expect(creditoSinVencimientoPermitido(conOpcion, 'OT')).toBe(false);
    });
    it('sin la opción (todas las demás empresas): como antes', () => {
        expect(creditoSinVencimientoPermitido(sinOpcion, 'NP')).toBe(false);
        expect(creditoSinVencimientoPermitido({}, 'NV')).toBe(false);
        expect(creditoSinVencimientoPermitido(null, 'NP')).toBe(false);
    });
});
