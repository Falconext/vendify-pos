import { avisoSinDatos, camposDesdePaquete, itemsDePaquete, resumenPaquete, type PaqueteSugerido } from '../paqueteSugerido';

jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

const paquete: PaqueteSugerido = {
    pesoKg: 2.4, altoCm: 15, anchoCm: 20, largoCm: 30, volumenCm3: 9000,
    completos: true, sinDatos: [], shalomTamano: 'S', shalomTipoProducto: 900004,
};

describe('camposDesdePaquete', () => {
    it('llena peso, medidas y tamaño cuando están vacíos', () => {
        expect(camposDesdePaquete({ pesoKg: 0, shalomTipoProducto: undefined }, paquete, {}, { esShalom: true })).toEqual({
            pesoKg: 2.4, altoCm: 15, anchoCm: 20, largoCm: 30, shalomTipoProducto: 900004,
        });
    });

    it('no pisa lo que el usuario escribió o ya estaba guardado', () => {
        const envio = { pesoKg: 5, altoCm: 40, anchoCm: 0, largoCm: 0, shalomTipoProducto: 900006 };
        expect(camposDesdePaquete(envio, paquete, {}, { esShalom: true })).toEqual({});
    });

    it('actualiza lo que el propio cálculo puso antes (cambió el carrito)', () => {
        const antes = { pesoKg: 1.2, altoCm: 8, anchoCm: 20, largoCm: 25, shalomTipoProducto: 900003 };
        expect(camposDesdePaquete({ ...antes }, paquete, antes, { esShalom: true })).toEqual({
            pesoKg: 2.4, altoCm: 15, anchoCm: 20, largoCm: 30, shalomTipoProducto: 900004,
        });
        // …salvo el campo que el usuario cambió después.
        expect(camposDesdePaquete({ ...antes, pesoKg: 3 }, paquete, antes, { esShalom: true }).pesoKg).toBeUndefined();
    });

    it('el tamaño solo se propone para Shalom y si el usuario puede elegirlo', () => {
        expect(camposDesdePaquete({}, paquete, {}, { esShalom: false }).shalomTipoProducto).toBeUndefined();
        expect(camposDesdePaquete({}, paquete, {}, { esShalom: true, tamanoBloqueado: true }).shalomTipoProducto).toBeUndefined();
    });

    it('con datos incompletos solo llena lo calculado', () => {
        const parcial = { ...paquete, pesoKg: 0.04, altoCm: null, anchoCm: null, largoCm: null, shalomTipoProducto: null, completos: false, sinDatos: ['Lija'] };
        expect(camposDesdePaquete({}, parcial, {}, { esShalom: true })).toEqual({ pesoKg: 0.1 });
        expect(camposDesdePaquete({}, null, {}, { esShalom: true })).toEqual({});
    });
});

describe('camposDesdePaquete: N° de paquetes', () => {
    const conBultos = { ...paquete, nroPaquetes: 3 };

    it('reemplaza el 1 por defecto con lo calculado', () => {
        expect(camposDesdePaquete({ nroPaquetes: 1 }, conBultos, {}, { esShalom: false }).nroPaquetes).toBe(3);
    });

    it('no pisa un número mayor a 1 que escribió el usuario', () => {
        expect(camposDesdePaquete({ nroPaquetes: 5 }, conBultos, {}, { esShalom: false }).nroPaquetes).toBeUndefined();
    });

    it('si cambió el carrito, actualiza el número que puso el propio cálculo', () => {
        expect(camposDesdePaquete({ nroPaquetes: 3 }, { ...paquete, nroPaquetes: 4 }, { nroPaquetes: 3 }, { esShalom: false }).nroPaquetes).toBe(4);
    });

    it('sin productos con paquetes propios no toca el número', () => {
        expect(camposDesdePaquete({ nroPaquetes: 1 }, paquete, {}, { esShalom: false }).nroPaquetes).toBeUndefined();
    });

    it('el resumen dice cuántos paquetes', () => {
        expect(resumenPaquete(conBultos)).toBe('2.4 kg · 30×20×15 cm · 3 paquetes');
    });
});

describe('textos del paquete', () => {
    it('resume peso y medidas', () => {
        expect(resumenPaquete(paquete)).toBe('2.4 kg · 30×20×15 cm');
        expect(resumenPaquete({ ...paquete, altoCm: null })).toBe('2.4 kg');
        expect(resumenPaquete({ ...paquete, pesoKg: null, altoCm: null })).toBe('');
    });

    it('avisa de los productos sin datos, hasta cuatro', () => {
        expect(avisoSinDatos(paquete)).toBe('');
        expect(avisoSinDatos({ ...paquete, sinDatos: ['Lija', 'Clavo'] })).toBe('Faltan peso o medidas en: Lija, Clavo');
        expect(avisoSinDatos({ ...paquete, sinDatos: ['A', 'B', 'C', 'D', 'E', 'F'] })).toBe('Faltan peso o medidas en: A, B, C, D y 2 más');
    });
});

describe('itemsDePaquete', () => {
    it('toma productos y kits del carrito, sin ítems libres ni cantidades en 0', () => {
        expect(itemsDePaquete([
            { productoId: 7, cantidad: 2 },
            { id: 9, cantidad: '1', unidadesPorPaquete: 6 },
            { productoId: null, comboId: 3, cantidad: 1, kitQuitados: [7], kitAgregados: [] },
            { productoId: 0, descripcion: 'Ítem libre', cantidad: 1 },
            { productoId: 5, cantidad: 0 },
        ])).toEqual([
            { productoId: 7, cantidad: 2 },
            { productoId: 9, cantidad: 6 },
            { comboId: 3, cantidad: 1, kitQuitados: [7] },
        ]);
    });
});
