import { opcionesDeKit, requiereVariante } from '../kitOpciones';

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
});
