/**
 * La condición que decide si se ve el botón "Hacer Nota de venta".
 *
 * Tiene test propio porque su versión anterior dejó a un cliente sin la
 * función durante días sin que saltara nada: exigía la orden cobrada, LINNA
 * MODA cobra contraentrega, y sus dos órdenes estaban en PAGO_PARCIAL. El
 * botón no aparecía nunca y ellos lo reportaron como que la opción "no está
 * habilitada".
 */
import { puedeEditarInformal, puedeHacerNotaDeVenta, soloEmiteNotasDePedido } from '../utils/puedeHacerNotaDeVenta';

const OT = { tipoDoc: 'OT', convertidoA: null, saldo: 0, estadoEnvioSunat: null };

describe('cuándo se ofrece hacer la Nota de venta', () => {
    it('una orden vigente, sí', () => {
        expect(puedeHacerNotaDeVenta(OT)).toBe(true);
    });

    it('una orden con saldo pendiente, TAMBIÉN', () => {
        // El caso de LINNA MODA: contraentrega. Las dos órdenes que tienen en
        // el sistema son PAGO_PARCIAL, con saldo de S/ 105 y S/ 205.
        expect(puedeHacerNotaDeVenta({ ...OT, saldo: 105 } as any)).toBe(true);
        expect(puedeHacerNotaDeVenta({ ...OT, saldo: 205 } as any)).toBe(true);
    });

    it('una orden sin ningún pago, también', () => {
        expect(
            puedeHacerNotaDeVenta({ ...OT, saldo: 155, estadoPago: 'PENDIENTE_PAGO' } as any),
        ).toBe(true);
    });
});

describe('cuándo NO', () => {
    it('si no es una Orden de Trabajo', () => {
        // Una nota de venta se formaliza con el otro menú, no con este.
        expect(puedeHacerNotaDeVenta({ ...OT, tipoDoc: 'NV' })).toBe(false);
        expect(puedeHacerNotaDeVenta({ ...OT, tipoDoc: 'COT' })).toBe(false);
    });

    it('si está anulada', () => {
        expect(puedeHacerNotaDeVenta({ ...OT, estadoEnvioSunat: 'ANULADO' })).toBe(false);
        // El estado también puede venir de la fila de la tabla y no del item.
        expect(puedeHacerNotaDeVenta(OT, 'ANULADO')).toBe(false);
    });

    it('si ya se convirtió: una segunda nota duplicaría la venta', () => {
        expect(puedeHacerNotaDeVenta({ ...OT, convertidoA: 'NV01-10' })).toBe(false);
    });

    it('sin item no revienta', () => {
        expect(puedeHacerNotaDeVenta(null)).toBe(false);
        expect(puedeHacerNotaDeVenta(undefined)).toBe(false);
    });
});

/**
 * Nota de pedido → Nota de venta (PUNTO FERRETERO, 27-11): el asesor levanta
 * el pedido y administración lo convierte.
 */
describe('la Nota de pedido también se convierte en Nota de venta', () => {
    const NP = { tipoDoc: 'NP', convertidoA: null, estadoEnvioSunat: null };
    const admin = { rol: 'ADMIN_EMPRESA' };
    const vendedor = { rol: 'USUARIO_EMPRESA' };
    const asesorSoloPedidos = { rol: 'USUARIO_EMPRESA', soloNotasPedido: true };

    it('un pedido vigente, sí', () => {
        expect(puedeHacerNotaDeVenta(NP)).toBe(true);
        expect(puedeHacerNotaDeVenta(NP, undefined, admin)).toBe(true);
        expect(puedeHacerNotaDeVenta(NP, undefined, vendedor)).toBe(true);
    });

    it('anulado o ya convertido, no', () => {
        expect(puedeHacerNotaDeVenta(NP, 'ANULADO')).toBe(false);
        expect(puedeHacerNotaDeVenta({ ...NP, convertidoA: 'NV01-30' })).toBe(false);
    });

    it('al asesor de "Solo notas de pedido" no se le ofrece: la convierte administración', () => {
        expect(puedeHacerNotaDeVenta(NP, undefined, asesorSoloPedidos)).toBe(false);
        expect(puedeHacerNotaDeVenta(OT, undefined, asesorSoloPedidos)).toBe(false);
    });

    it('la marca solo cuenta en un vendedor, no en el administrador', () => {
        expect(soloEmiteNotasDePedido({ rol: 'ADMIN_EMPRESA', soloNotasPedido: true })).toBe(false);
        expect(soloEmiteNotasDePedido(asesorSoloPedidos)).toBe(true);
        expect(soloEmiteNotasDePedido(vendedor)).toBe(false);
        expect(soloEmiteNotasDePedido(null)).toBe(false);
    });
});

describe('quién edita un comprobante informal', () => {
    const asesorSoloPedidos = { rol: 'USUARIO_EMPRESA', soloNotasPedido: true };

    it('el asesor de "Solo notas de pedido" edita su pedido, no la nota de venta ya generada', () => {
        expect(puedeEditarInformal({ tipoDoc: 'NP' }, asesorSoloPedidos)).toBe(true);
        expect(puedeEditarInformal({ tipoDoc: 'NV' }, asesorSoloPedidos)).toBe(false);
        expect(puedeEditarInformal({ tipoDoc: 'TICKET' }, asesorSoloPedidos)).toBe(false);
    });

    it('para los demás no cambia nada', () => {
        expect(puedeEditarInformal({ tipoDoc: 'NV' }, { rol: 'USUARIO_EMPRESA' })).toBe(true);
        expect(puedeEditarInformal({ tipoDoc: 'NV' }, { rol: 'ADMIN_EMPRESA', soloNotasPedido: true })).toBe(true);
        expect(puedeEditarInformal({ tipoDoc: 'NV' })).toBe(true);
        expect(puedeEditarInformal(null)).toBe(false);
    });
});
