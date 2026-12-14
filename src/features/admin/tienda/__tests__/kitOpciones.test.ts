import { etiquetaProductoKit, marcasQueCoinciden, opcionesDeKit, requiereVariante } from '../kitOpciones';

const PANAL = {
    id: 10, descripcion: 'Pañal Clásico', precioUnitario: 38, imagenUrl: 'padre.jpg',
    variantes: [
        { id: 11, descripcion: 'Pañal Clásico - M', precioUnitario: 38, costoUnitario: 7, estado: 'ACTIVO' },
        { id: 12, descripcion: 'Pañal Clásico - L', precioUnitario: 40, costoUnitario: 8, estado: 'ACTIVO', imagenUrl: 'l.jpg' },
        { id: 13, descripcion: 'Pañal Clásico - XS', precioUnitario: 38, estado: 'INACTIVO' },
    ],
};
const ARENA = { id: 20, descripcion: 'Arena', precioUnitario: 25, variantes: [] };

describe('opciones del selector de kit', () => {
    it('cambia el padre con tallas por sus tallas activas y deja igual lo demás', () => {
        const ops = opcionesDeKit([PANAL, ARENA]);
        expect(ops.map((o) => o.id)).toEqual([11, 12, 20]);
        expect(ops[0]).toMatchObject({ productoPadreId: 10, imagenUrl: 'padre.jpg', costoUnitario: 7 });
        expect(ops[1].imagenUrl).toBe('l.jpg');
    });

    it('un padre cuyas tallas están todas inactivas se ofrece como producto normal', () => {
        const soloInactivas = { ...PANAL, variantes: [PANAL.variantes[2]] };
        expect(opcionesDeKit([soloInactivas]).map((o) => o.id)).toEqual([10]);
    });

    it('detecta el padre con tallas (del listado o marcado por el backend)', () => {
        expect(requiereVariante(PANAL)).toBe(true);
        expect(requiereVariante({ id: 10, requiereVariante: true })).toBe(true);
        expect(requiereVariante(ARENA)).toBe(false);
        expect(requiereVariante(PANAL.variantes[0])).toBe(false);
    });

    it('la talla hereda la marca del modelo', () => {
        const conMarca = { ...PANAL, marca: { id: 3, nombre: 'Huggies' } };
        expect(opcionesDeKit([conMarca])[0].marca).toEqual({ id: 3, nombre: 'Huggies' });
    });

    it('la etiqueta muestra código, nombre, marca y precio; omite lo que falta', () => {
        expect(etiquetaProductoKit({ codigo: 'PN-M', descripcion: 'Pañal m', marca: { nombre: 'Huggies' }, precioUnitario: 38 }))
            .toBe('PN-M · PAÑAL M · Huggies - S/ 38.00');
        expect(etiquetaProductoKit({ descripcion: 'Arena', precioUnitario: 25 })).toBe('ARENA - S/ 25.00');
    });
});

describe('marcas que coinciden con lo escrito', () => {
    const marcas = [
        { id: 1, nombre: 'DEXPROSAC' },
        { id: 2, nombre: 'Nestlé' },
        { id: 3, nombre: 'Dex Pharma' },
        { id: 4, nombre: 'Gloria' },
    ];

    it('encuentra la marca sin importar mayúsculas', () => {
        expect(marcasQueCoinciden(marcas, 'dexprosac').map((m) => m.id)).toEqual([1]);
        expect(marcasQueCoinciden(marcas, 'DexPro').map((m) => m.id)).toEqual([1]);
    });

    it('ignora tildes en ambos lados', () => {
        expect(marcasQueCoinciden(marcas, 'nestle').map((m) => m.id)).toEqual([2]);
        expect(marcasQueCoinciden(marcas, 'NESTLÉ').map((m) => m.id)).toEqual([2]);
    });

    it('trae varias si comparten el texto, con tope', () => {
        expect(marcasQueCoinciden(marcas, 'dex').map((m) => m.id)).toEqual([1, 3]);
        expect(marcasQueCoinciden(marcas, 'dex', 1)).toHaveLength(1);
    });

    it('nada con texto corto, vacío o sin coincidencias', () => {
        expect(marcasQueCoinciden(marcas, 'd')).toEqual([]);
        expect(marcasQueCoinciden(marcas, '  ')).toEqual([]);
        expect(marcasQueCoinciden(marcas, 'huggies')).toEqual([]);
        expect(marcasQueCoinciden([], 'dex')).toEqual([]);
    });
});
