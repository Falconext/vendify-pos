import { esOperacionDetraccion } from '../detraccion';

describe('esOperacionDetraccion', () => {
    it('abre la detracción con 0401 "Operaciones sujetas a detracción"', () => {
        expect(esOperacionDetraccion('0401')).toBe(true);
    });
    it('sigue abriéndola con 0112, como hasta ahora', () => {
        expect(esOperacionDetraccion('0112')).toBe(true);
    });
    it('no la abre en venta interna ni sin código', () => {
        expect(esOperacionDetraccion('0101')).toBe(false);
        expect(esOperacionDetraccion(undefined)).toBe(false);
    });
});
