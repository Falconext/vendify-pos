import {
    filtrarEnStockLocal,
    hayMasProductos,
    metaOrdenRespuesta,
    ordenarLocal,
    paramsOrdenCatalogo,
    servidorAplicoOrden,
    sortServidor,
    unirPagina,
} from '../catalogoOrden';

describe('orden del catálogo · params para el servidor', () => {
    it('traduce los valores de las plantillas', () => {
        expect(sortServidor('price-asc')).toBe('precio_asc');
        expect(sortServidor('price-desc')).toBe('precio_desc');
        expect(sortServidor('name-asc')).toBe('nombre_asc');
        expect(sortServidor('new')).toBe('nuevos');
        expect(sortServidor('newest')).toBe('nuevos');
        expect(sortServidor('novedades')).toBe('nuevos');
        expect(sortServidor('best-sellers')).toBe('mas_vendidos');
        expect(sortServidor('relevance')).toBe('relevancia');
    });

    it('un valor raro es relevancia (no se manda nada)', () => {
        for (const v of [undefined, null, '', 'precio', '__proto__', 'constructor', 'toString']) {
            expect(sortServidor(v)).toBe('relevancia');
            expect(paramsOrdenCatalogo(v)).toEqual({});
        }
    });

    it('relevancia sin stock no agrega params (la URL queda como antes)', () => {
        expect(paramsOrdenCatalogo('relevance')).toEqual({});
        expect(paramsOrdenCatalogo('relevance', true)).toEqual({ enStock: 'true' });
        expect(paramsOrdenCatalogo('price-desc', true)).toEqual({ sort: 'precio_desc', enStock: 'true' });
        expect(paramsOrdenCatalogo('new')).toEqual({ sort: 'nuevos' });
    });
});

describe('orden del catálogo · ¿lo aplicó el servidor?', () => {
    const nuevo = (meta: object) => ({ data: { data: [], total: 0, page: 1, limit: 30, ...meta } });

    it('backend nuevo: sortAplicado coincide', () => {
        expect(servidorAplicoOrden(nuevo({ sortAplicado: 'precio_asc', enStock: false }), 'price-asc')).toBe(true);
        expect(servidorAplicoOrden(nuevo({ sortAplicado: 'relevancia', enStock: false }), 'relevance')).toBe(true);
        expect(servidorAplicoOrden(nuevo({ sortAplicado: 'nuevos', enStock: true }), 'new', true)).toBe(true);
    });

    it('backend viejo (sin sortAplicado): ordena el navegador', () => {
        expect(servidorAplicoOrden({ data: { data: [], total: 0 } }, 'price-asc')).toBe(false);
        expect(servidorAplicoOrden({ data: { data: [], total: 0 } }, 'relevance')).toBe(false);
        expect(servidorAplicoOrden(undefined, 'price-asc')).toBe(false);
        expect(servidorAplicoOrden([], 'price-asc')).toBe(false);
    });

    it('si aplicó otro orden o no filtró el stock pedido, ordena el navegador', () => {
        expect(servidorAplicoOrden(nuevo({ sortAplicado: 'relevancia' }), 'price-asc')).toBe(false);
        expect(servidorAplicoOrden(nuevo({ sortAplicado: 'precio_asc', enStock: false }), 'price-asc', true)).toBe(false);
    });

    it('lee la meta con o sin el envoltorio { data }', () => {
        expect(metaOrdenRespuesta({ data: [], sortAplicado: 'nuevos', enStock: true })).toEqual({ sortAplicado: 'nuevos', enStock: true });
        expect(metaOrdenRespuesta(nuevo({ sortAplicado: 'nuevos' }))).toEqual({ sortAplicado: 'nuevos', enStock: undefined });
        expect(metaOrdenRespuesta({ data: { sortAplicado: 5 } })).toEqual({ sortAplicado: undefined, enStock: undefined });
    });
});

describe('orden del catálogo · respaldo local', () => {
    const lista = [
        { id: 1, descripcion: 'Café', precioUnitario: 7, stock: 0 },
        { id: 3, descripcion: 'arroz', precioUnitario: 6, stock: 2 },
        { id: 2, descripcion: 'Banana', precioUnitario: '8', stock: 0, variantes: [{ stock: 1 }] },
    ];

    it('ordena por precio, nombre y novedades sin mutar', () => {
        const copia = JSON.stringify(lista);
        expect(ordenarLocal(lista, 'price-asc').map((p) => p.id)).toEqual([3, 1, 2]);
        expect(ordenarLocal(lista, 'price-desc').map((p) => p.id)).toEqual([2, 1, 3]);
        expect(ordenarLocal(lista, 'name-asc').map((p) => p.id)).toEqual([3, 2, 1]);
        expect(ordenarLocal(lista, 'new').map((p) => p.id)).toEqual([3, 2, 1]);
        expect(ordenarLocal(lista, 'relevance').map((p) => p.id)).toEqual([1, 3, 2]);
        expect(JSON.stringify(lista)).toBe(copia);
    });

    it('solo con stock: el producto o alguna variante', () => {
        expect(filtrarEnStockLocal(lista).map((p) => p.id)).toEqual([3, 2]);
    });

    it('unirPagina no repite productos', () => {
        expect(unirPagina([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }]).map((p) => p.id)).toEqual([1, 2, 3]);
    });

    it('hayMasProductos', () => {
        expect(hayMasProductos(30, 100)).toBe(true);
        expect(hayMasProductos(100, 100)).toBe(false);
        expect(hayMasProductos(0, 100)).toBe(false); // aún cargando
        expect(hayMasProductos(30, Number.NaN)).toBe(false);
    });
});
