import { errorFlete, fleteCambiado, leerMontoFlete } from '../pagoFlete';

jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: {} }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));

describe('Pago del flete · el campo', () => {
    it('vacío = no se toca; coma decimal; céntimos', () => {
        expect(leerMontoFlete('')).toBeNull();
        expect(leerMontoFlete('  ')).toBeNull();
        expect(leerMontoFlete('8,5')).toBe(8.5);
        expect(leerMontoFlete('12.345')).toBe(12.35);
        expect(leerMontoFlete('0')).toBe(0);
    });
    it('negativos, texto y montos absurdos no sirven', () => {
        expect(Number.isNaN(leerMontoFlete('-1'))).toBe(true);
        expect(Number.isNaN(leerMontoFlete('abc'))).toBe(true);
        expect(Number.isNaN(leerMontoFlete('100001'))).toBe(true);
        expect(errorFlete('-1')).toBe('El pago del flete no es válido.');
        expect(errorFlete('')).toBeNull();
    });
    it('solo se manda si cambió respecto de lo anotado', () => {
        expect(fleteCambiado('15.00', 15)).toBeNull();
        expect(fleteCambiado('15', null)).toBe(15);
        expect(fleteCambiado('20', 15)).toBe(20);
        expect(fleteCambiado('', 15)).toBeNull();
        expect(fleteCambiado('x', 15)).toBeNull();
        expect(fleteCambiado('0', 15)).toBe(0);
    });
});
