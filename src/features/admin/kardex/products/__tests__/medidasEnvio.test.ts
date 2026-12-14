import { medidasEnvioDeProducto, medidasEnvioParaGuardar } from '../medidasEnvio';

describe('datos para envío del producto', () => {
    it('carga en el formulario lo que devuelve el backend (texto) como número', () => {
        expect(medidasEnvioDeProducto({ pesoGramos: '1500.00', altoCm: 10, anchoCm: null, largoCm: '0' })).toEqual({
            pesoGramos: 1500,
            altoCm: 10,
            anchoCm: '',
            largoCm: '',
        });
    });

    it('un listado que no trae los campos no pisa el formulario', () => {
        expect(medidasEnvioDeProducto({ id: 1 })).toEqual({});
    });

    it('al guardar, vacío o 0 borra el dato y un número se manda', () => {
        expect(medidasEnvioParaGuardar({ pesoGramos: '250', altoCm: '', anchoCm: 0, largoCm: '12.5' })).toEqual({
            pesoGramos: 250,
            altoCm: null,
            anchoCm: null,
            largoCm: 12.5,
        });
    });

    it('lo que el formulario nunca cargó no viaja', () => {
        expect(medidasEnvioParaGuardar({ descripcion: 'x' })).toEqual({});
    });
});
