/** La ficha de producto no inventa reseñas, ventas, colores ni etiquetas. */
import { coloresDelProducto, etiquetasDelProducto, resenasDelProducto, vendidosDelProducto } from '../datosProducto';

describe('resenasDelProducto', () => {
  it('sin datos no hay reseñas (antes salía "(1 review)")', () => {
    expect(resenasDelProducto({})).toBeNull();
    expect(resenasDelProducto(null)).toBeNull();
  });
  it('cantidad sin promedio o promedio sin cantidad: no se muestra', () => {
    expect(resenasDelProducto({ numReviews: 3 })).toBeNull();
    expect(resenasDelProducto({ rating: 4.5 })).toBeNull();
    expect(resenasDelProducto({ numReviews: 0, rating: 5 })).toBeNull();
  });
  it('promedio fuera de rango o no numérico: no se muestra', () => {
    expect(resenasDelProducto({ numReviews: 2, rating: 7 })).toBeNull();
    expect(resenasDelProducto({ numReviews: 2, rating: 'abc' })).toBeNull();
    expect(resenasDelProducto({ numReviews: -4, rating: 4 })).toBeNull();
  });
  it('datos reales: redondea el promedio a medio punto', () => {
    expect(resenasDelProducto({ numReviews: 12, rating: 4.3 })).toEqual({ cantidad: 12, promedio: 4.5 });
    expect(resenasDelProducto({ reviews: '3', calificacion: '4' })).toEqual({ cantidad: 3, promedio: 4 });
    expect(resenasDelProducto({ ratingCount: 5, ratingAvg: 3.74 })).toEqual({ cantidad: 5, promedio: 3.5 });
  });
});

describe('vendidosDelProducto', () => {
  it('sin dato, 0, negativo o texto: null (antes "18 vendidos")', () => {
    expect(vendidosDelProducto({})).toBeNull();
    expect(vendidosDelProducto({ vendidos: 0 })).toBeNull();
    expect(vendidosDelProducto({ vendidos: -2 })).toBeNull();
    expect(vendidosDelProducto({ vendidos: 'x' })).toBeNull();
  });
  it('dato real', () => {
    expect(vendidosDelProducto({ vendidos: 7 })).toBe(7);
    expect(vendidosDelProducto({ vendidos: '3.9' })).toBe(3);
  });
});

describe('colores y etiquetas', () => {
  it('sin datos: listas vacías (antes Verde/Beige/Blanco)', () => {
    expect(coloresDelProducto({})).toEqual([]);
    expect(coloresDelProducto({ colores: 'rojo' })).toEqual([]);
    expect(etiquetasDelProducto({ tags: [] })).toEqual([]);
  });
  it('limpia vacíos y repetidos sin importar mayúsculas', () => {
    expect(coloresDelProducto({ colores: ['Rojo', ' ', 'rojo', null, 'Azul '] })).toEqual(['Rojo', 'Azul']);
    expect(etiquetasDelProducto({ tags: ['oferta', 'Oferta', 'nuevo'] })).toEqual(['oferta', 'nuevo']);
  });
});
