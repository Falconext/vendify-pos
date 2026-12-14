import { avisoExcedeShalom, avisoSinDatos, type PaqueteSugerido } from '../paqueteSugerido';
import { gramosAKilos, kilosAGramos } from '@/features/admin/kardex/products/medidasEnvio';

const base: PaqueteSugerido = {
    pesoKg: 21, altoCm: null, anchoCm: null, largoCm: null, volumenCm3: null, completos: false,
    sinDatos: ['CORTADORA', 'MASCARA'], sinPeso: [], shalomTamano: null, shalomTipoProducto: null,
    tamanoSegun: 'PESO', excedeShalom: true,
};

describe('Peso en kilos en la ficha (se guarda en gramos)', () => {
    it('convierte kilos ↔ gramos', () => {
        expect(kilosAGramos('20')).toBe(20000);
        expect(kilosAGramos('0.25')).toBe(250);
        expect(kilosAGramos('1,5')).toBe(1500);
        expect(kilosAGramos('')).toBe('');
        expect(kilosAGramos('0')).toBe('');
        expect(gramosAKilos(20000)).toBe('20');
        expect(gramosAKilos('1500.00')).toBe('1.5');
        expect(gramosAKilos(null)).toBe('');
    });
});

describe('Avisos del paquete para Shalom', () => {
    it('21 kg: no entra en ningún paquete → Otra medida', () => {
        const t = avisoExcedeShalom(base);
        expect(t).toContain('Pesa 21 kg');
        expect(t).toContain('hasta 10 kg y 42×30×23 cm');
        expect(t).toContain('"Otra medida"');
    });
    it('si entra no hay aviso', () => {
        expect(avisoExcedeShalom({ ...base, excedeShalom: false, shalomTamano: 'L' })).toBe('');
    });
    it('con todos los pesos lo que falta son medidas; sin peso lo dice', () => {
        expect(avisoSinDatos(base)).toBe('Faltan medidas en: CORTADORA, MASCARA');
        expect(avisoSinDatos({ ...base, sinPeso: ['MASCARA'] })).toBe('Falta el peso en: MASCARA');
        expect(avisoSinDatos({ ...base, sinPeso: undefined })).toBe('Faltan peso o medidas en: CORTADORA, MASCARA');
    });
});
