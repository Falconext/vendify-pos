import { readFileSync } from 'fs';
import { join } from 'path';
import { comprobanteForzadoDelAsesor } from '../utils/puedeHacerNotaDeVenta';

/**
 * PUNTO FERRETERO: a una asesora de "Solo notas de pedido" el POS le abría en
 * "NOTA DE VENTA" (heredado de la última venta). Siempre debe quedar en pedido.
 */
describe('POS del asesor de solo notas de pedido', () => {
    const asesor = { rol: 'USUARIO_EMPRESA', soloNotasPedido: true };
    const NP = { comprobante: 'NOTA DE PEDIDO', tipoDoc: 'NP' };

    it('cualquier otro comprobante vuelve a nota de pedido', () => {
        for (const tipo of ['NV', '01', '03', 'TICKET', 'OT', '', undefined, null]) {
            expect(comprobanteForzadoDelAsesor(asesor, false, tipo)).toEqual(NP);
        }
    });

    it('si ya está en nota de pedido no toca nada (sin bucles de render)', () => {
        expect(comprobanteForzadoDelAsesor(asesor, false, 'NP')).toBeNull();
        expect(comprobanteForzadoDelAsesor(asesor, false, 'np')).toBeNull();
    });

    it('la pantalla de cotización no se toca', () => {
        expect(comprobanteForzadoDelAsesor(asesor, true, 'COT')).toBeNull();
    });

    it('a quien no tiene la restricción no se le fuerza nada', () => {
        expect(comprobanteForzadoDelAsesor({ rol: 'USUARIO_EMPRESA' }, false, 'NV')).toBeNull();
        expect(comprobanteForzadoDelAsesor({ rol: 'ADMIN_EMPRESA', soloNotasPedido: true }, false, 'NV')).toBeNull();
        expect(comprobanteForzadoDelAsesor(null, false, 'NV')).toBeNull();
    });

    it('el punto de venta aplica la regla cada vez que cambia el comprobante', () => {
        const vm = readFileSync(join(__dirname, '..', 'useFacturacionViewModel.ts'), 'utf8');
        expect(vm).toMatch(/comprobanteForzadoDelAsesor\(auth as any, isQuotationRoute, formValues\.tipoDoc\)/);
        expect(vm).toMatch(/\[soloNotasPedido, isQuotationRoute, formValues\.tipoDoc\]/);
    });
});
