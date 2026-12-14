import { nombreVariante, stockEnSede, varianteComoProducto, variantesActivas } from '../buscadorTraslado';

describe('traslado de un modelo con tallas/colores', () => {
    const modelo = {
        id: 40775,
        descripcion: 'Training Pads Pet + Carbón 8 Capas',
        imagenUrl: 'padre.jpg',
        unidadMedida: { nombre: 'UND' },
        variantes: [
            { id: 40776, descripcion: 'Training Pads Pet + Carbón 8 Capas - L', valoresAtributos: { Talla: 'L' }, estado: 'ACTIVO', stocks: [{ sedeId: 159, stock: 11 }] },
            { id: 40777, descripcion: 'Training Pads Pet + Carbón 8 Capas - XL', valoresAtributos: { Talla: 'XL' }, estado: 'INACTIVO' },
        ],
    };

    it('solo ofrece las variantes activas, en el orden en que se crearon', () => {
        expect(variantesActivas(modelo).map((v) => v.id)).toEqual([40776]);
        expect(variantesActivas({ variantes: [{ id: 9 }, { id: 3, estado: 'ACTIVO' }] }).map((v) => v.id)).toEqual([3, 9]);
        expect(variantesActivas({ variantes: undefined })).toEqual([]);
    });

    it('nombra la variante por sus valores o por lo que agrega al nombre', () => {
        expect(nombreVariante(modelo.descripcion, modelo.variantes[0])).toBe('L');
        expect(nombreVariante('Polo', { descripcion: 'Polo - Azul', valoresAtributos: {} })).toBe('Azul');
        expect(nombreVariante('Polo', { valoresAtributos: { Color: 'Azul', Talla: 'M' } })).toBe('Azul / M');
    });

    it('la fila del traslado es la variante, con su stock en la sede de origen', () => {
        const fila = varianteComoProducto(modelo, modelo.variantes[0]);
        expect(fila.id).toBe(40776);
        expect(fila.imagenUrl).toBe('padre.jpg');
        expect(fila.unidadMedida).toEqual({ nombre: 'UND' });
        expect(stockEnSede(fila, 159)).toBe(11);
    });
});
