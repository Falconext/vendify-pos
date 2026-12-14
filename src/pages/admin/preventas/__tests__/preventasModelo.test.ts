/**
 * Modelo de la página Ventas › Preventas: pestañas, progreso, etiquetas de los
 * listados y la consulta que se le manda a `GET /preventas`.
 */
import {
    CLASE_ETIQUETA_PREVENTA, ESTADOS, PESTANAS, cantidadLegible, consultaPreventas, estadoDePestana,
    etiquetaPreventaDePedido, faltaPedirAlProveedor, filtrarProductos, porcentajeAsignado, textoProgreso,
    type ProductoPreventa,
} from '../preventasModelo';

describe('pestañas', () => {
    it('son Pendientes, Listas y Por producto, en ese orden', () => {
        expect(PESTANAS.map((p) => p.titulo)).toEqual(['Pendientes', 'Listas', 'Por producto']);
    });

    it('cada una pide su estado al backend', () => {
        expect(estadoDePestana('PENDIENTES')).toBe('PENDIENTE');
        expect(estadoDePestana('LISTAS')).toBe('LISTA');
        expect(estadoDePestana('PRODUCTOS')).toBeNull();
    });
});

describe('progreso apartado / pedido', () => {
    it('porcentaje entre 0 y 100', () => {
        expect(porcentajeAsignado(0, 10)).toBe(0);
        expect(porcentajeAsignado(3, 10)).toBe(30);
        expect(porcentajeAsignado(10, 10)).toBe(100);
        expect(porcentajeAsignado(15, 10)).toBe(100);
        expect(porcentajeAsignado(-2, 10)).toBe(0);
        expect(porcentajeAsignado(3, 0)).toBe(0);
        expect(porcentajeAsignado(undefined, undefined)).toBe(0);
    });

    it('texto "3 / 10" sin ceros de más', () => {
        expect(textoProgreso(3, 10)).toBe('3 / 10');
        expect(textoProgreso(2.5, 7.125)).toBe('2.5 / 7.125');
        expect(cantidadLegible(0.1 + 0.2)).toBe('0.3');
        expect(cantidadLegible(null)).toBe('0');
    });

    it('los tres estados tienen texto', () => {
        expect(ESTADOS.PENDIENTE.texto).toBe('Pendiente');
        expect(ESTADOS.PARCIAL.texto).toBe('Parcial');
        expect(ESTADOS.LISTA.texto).toBe('Lista');
    });
});

describe('etiqueta de preventa en los listados', () => {
    it('sin preventa no hay etiqueta', () => {
        expect(etiquetaPreventaDePedido(null)).toBeNull();
        expect(etiquetaPreventaDePedido(undefined)).toBeNull();
        expect(etiquetaPreventaDePedido({ lineas: 0, pendientes: 0 })).toBeNull();
    });

    it('"Preventa" mientras espera mercadería', () => {
        const e = etiquetaPreventaDePedido({ lineas: 3, pendientes: 2 });
        expect(e).toMatchObject({ texto: 'Preventa', lista: false });
        expect(e?.titulo).toBe('2 de 3 productos esperan mercadería');
        expect(etiquetaPreventaDePedido({ lineas: 1, pendientes: 1 })?.titulo).toBe('1 de 1 producto espera mercadería');
    });

    it('"Preventa lista" cuando ya no espera nada', () => {
        expect(etiquetaPreventaDePedido({ lineas: 2, pendientes: 0 })).toMatchObject({ texto: 'Preventa lista', lista: true });
    });

    it('color distinto para lista y pendiente', () => {
        expect(CLASE_ETIQUETA_PREVENTA(true)).toContain('emerald');
        expect(CLASE_ETIQUETA_PREVENTA(false)).toContain('amber');
    });
});

describe('por producto', () => {
    const producto = (extra: Partial<ProductoPreventa> = {}): ProductoPreventa => ({
        productoId: 1, codigo: 'CEM-01', descripcion: 'Cemento Sol', stock: 0, comprometido: 10, asignado: 0, pendiente: 10, enCamino: 0, ...extra,
    });

    it('falta pedir = lo pendiente que no viene en ninguna orden', () => {
        expect(faltaPedirAlProveedor(producto())).toBe(10);
        expect(faltaPedirAlProveedor(producto({ enCamino: 4 }))).toBe(6);
        expect(faltaPedirAlProveedor(producto({ enCamino: 30 }))).toBe(0);
        expect(faltaPedirAlProveedor(producto({ pendiente: 0 }))).toBe(0);
    });

    it('busca por código o descripción', () => {
        const lista = [producto(), producto({ productoId: 2, codigo: 'FIE-12', descripcion: 'Fierro 1/2' })];
        expect(filtrarProductos(lista, '').length).toBe(2);
        expect(filtrarProductos(lista, 'fierro').map((p) => p.productoId)).toEqual([2]);
        expect(filtrarProductos(lista, 'cem-').map((p) => p.productoId)).toEqual([1]);
        expect(filtrarProductos(lista, 'no existe')).toEqual([]);
    });
});

describe('consulta de GET /preventas', () => {
    it('arma estado, búsqueda, producto y paginación', () => {
        expect(consultaPreventas({ estado: 'PENDIENTE', buscar: ' acme ', productoId: 7, page: 2, limit: 50 })).toBe(
            'estado=PENDIENTE&productoId=7&buscar=acme&page=2&limit=50',
        );
    });

    it('sin filtros pide todas, primera página', () => {
        expect(consultaPreventas({})).toBe('estado=TODAS&page=1&limit=50');
        expect(consultaPreventas({ estado: null, productoId: null, buscar: '   ' })).toBe('estado=TODAS&page=1&limit=50');
    });
});
