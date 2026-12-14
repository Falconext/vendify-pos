import { bultosSugeridos, codigoUnidad, pesoEnUnidad, pesoSugeridoKg } from '../pesoGuia';

describe('Peso y bultos de la guía desde los bienes (GONBAQUI 16-11)', () => {
    it('265 KGM: 265 kg en un bulto', () => {
        const lineas = [{ cantidad: 265, unidadMedida: 'KGM' }];
        expect(pesoSugeridoKg(lineas)).toBe(265);
        expect(bultosSugeridos(lineas)).toBe(1);
    });

    it('mezcla unidades con peso de producto y líneas sin peso', () => {
        const lineas = [
            { cantidad: 4, unidadMedida: 'NIU', pesoGramos: 1500 },
            { cantidad: 3, unidadMedida: 'NIU' },
            { cantidad: 2, unidadMedida: 'TNE' },
        ];
        expect(pesoSugeridoKg(lineas)).toBe(2006);
        expect(bultosSugeridos(lineas)).toBe(1);
    });

    it('expresa el peso en toneladas si la guía va en TNE', () => {
        expect(pesoEnUnidad(2650, 'TNE')).toBe(2.65);
        expect(pesoEnUnidad(265, 'KGM')).toBe(265);
    });

    it('usa el código de la unidad, no su nombre', () => {
        expect(codigoUnidad({ codigo: 'kgm', nombre: 'KILOGRAMO' })).toBe('KGM');
        expect(codigoUnidad({ nombre: 'UNIDAD' })).toBe('NIU');
        expect(codigoUnidad(undefined)).toBe('NIU');
    });
});
