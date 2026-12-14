/**
 * Preventas en el punto de venta (PUNTO FERRETERO, fase 4): en una nota de
 * pedido, con el interruptor de la empresa, lo que no alcanza con el stock no
 * se bloquea: entra marcado PREVENTA y viaja con `esPreventa: true`.
 * Sin el interruptor, todo igual que antes.
 */
import fs from 'fs';
import path from 'path';
import {
    MENSAJE_KIT_SIN_PREVENTA,
    avisoPreventa,
    camposPreventa,
    esLineaPreventa,
    etiquetaPreventa,
    apartadoDeCatalogo,
    libreParaVender,
    preventaActivaEnPOS,
    puedeSerPreventa,
    textoLibrePreventa,
    unidadesEnPreventa,
} from '../preventa';

const empresaCon = { preventaEnPedidos: true };

describe('preventaActivaEnPOS', () => {
    it('solo en nota de pedido y con el interruptor de la empresa', () => {
        expect(preventaActivaEnPOS({ empresa: empresaCon, tipoDoc: 'NP' })).toBe(true);
        expect(preventaActivaEnPOS({ empresa: empresaCon, tipoDoc: 'np' })).toBe(true);
    });

    it('sin el interruptor nunca: el POS queda como estaba', () => {
        expect(preventaActivaEnPOS({ empresa: {}, tipoDoc: 'NP' })).toBe(false);
        expect(preventaActivaEnPOS({ empresa: { preventaEnPedidos: false }, tipoDoc: 'NP' })).toBe(false);
        expect(preventaActivaEnPOS({ empresa: null, tipoDoc: 'NP' })).toBe(false);
        expect(preventaActivaEnPOS({ tipoDoc: 'NP' })).toBe(false);
    });

    it('en otro documento no (nota de venta, boleta, factura, cotización)', () => {
        for (const tipoDoc of ['NV', '03', '01', 'TICKET', 'OT', 'COT', '', undefined]) {
            expect(preventaActivaEnPOS({ empresa: empresaCon, tipoDoc })).toBe(false);
        }
        expect(preventaActivaEnPOS({ empresa: empresaCon, tipoDoc: 'NP', esCotizacion: true })).toBe(false);
    });

    it('el pedido que descuenta stock ahora no admite preventa', () => {
        expect(preventaActivaEnPOS({ empresa: empresaCon, tipoDoc: 'NP', descontarStock: true })).toBe(false);
    });

    it('farmacia (venta por lote) queda fuera', () => {
        expect(preventaActivaEnPOS({ empresa: empresaCon, tipoDoc: 'NP', usaLotes: true })).toBe(false);
    });
});

describe('líneas del carrito', () => {
    const linea = (extra: any = {}) => ({ id: 7, descripcion: 'Cemento Sol', cantidad: 5, stock: 2, ...extra });

    it('lo que pasa del stock queda en preventa', () => {
        expect(unidadesEnPreventa(linea())).toBe(3);
        expect(unidadesEnPreventa(linea({ stock: 0 }))).toBe(5);
        expect(unidadesEnPreventa(linea({ stock: -4 }))).toBe(5);
        expect(unidadesEnPreventa(linea({ stock: 5 }))).toBe(0);
        expect(unidadesEnPreventa(linea({ stock: 80 }))).toBe(0);
    });

    it('con decimales (venta por peso) no arrastra error de coma flotante', () => {
        expect(unidadesEnPreventa(linea({ cantidad: 0.3, stock: 0.1 }))).toBe(0.2);
    });

    it('la línea es preventa solo si el modo está activo y no alcanza el stock', () => {
        expect(esLineaPreventa(linea(), true)).toBe(true);
        expect(esLineaPreventa(linea({ stock: 9 }), true)).toBe(false);
        // Sin el interruptor (o en otro documento) nunca se marca.
        expect(esLineaPreventa(linea(), false)).toBe(false);
    });

    it('un kit, un ítem libre o un servicio no pueden ser preventa', () => {
        expect(puedeSerPreventa(linea({ comboId: 3 }))).toBe(false);
        expect(puedeSerPreventa(linea({ esKit: true }))).toBe(false);
        expect(puedeSerPreventa(linea({ esItemLibre: true, id: null }))).toBe(false);
        expect(puedeSerPreventa(linea({ atributosTecnicos: { tipoProducto: 'servicio' } }))).toBe(false);
        expect(puedeSerPreventa(linea({ id: null, productoId: null }))).toBe(false);
        expect(esLineaPreventa(linea({ comboId: 3, stock: 0 }), true)).toBe(false);
        expect(unidadesEnPreventa(linea({ esKit: true, stock: 0 }))).toBe(0);
    });

    it('una variante (tiene su propio id) sí puede', () => {
        expect(esLineaPreventa(linea({ id: 912, __esVariante: true, stock: 0 }), true)).toBe(true);
    });

    it('al editar un pedido guardado, la línea que era preventa lo sigue siendo', () => {
        // El carrito no trae el stock real al editar (viene 999): manda lo guardado.
        const guardada = linea({ stock: 999, esPreventa: true, cantidadAsignada: 2 });
        expect(esLineaPreventa(guardada, true)).toBe(true);
        expect(unidadesEnPreventa(guardada)).toBe(3);
        // Ya completa: sigue marcada, sin unidades por llegar.
        const completa = linea({ stock: 999, esPreventa: true, cantidadAsignada: 5 });
        expect(esLineaPreventa(completa, true)).toBe(true);
        expect(unidadesEnPreventa(completa)).toBe(0);
        // Al convertirla en venta (otro documento) el flag no viaja.
        expect(esLineaPreventa(guardada, false)).toBe(false);
    });

    it('etiqueta del carrito: "N en preventa"', () => {
        expect(etiquetaPreventa(linea())).toBe('3 en preventa');
        expect(etiquetaPreventa(linea({ stock: 999, esPreventa: true, cantidadAsignada: 5 }))).toBe('Preventa');
    });

    it('el payload lleva esPreventa solo en las líneas que corresponde', () => {
        expect(camposPreventa(linea(), true)).toEqual({ esPreventa: true });
        expect(camposPreventa(linea({ stock: 50 }), true)).toEqual({});
        expect(camposPreventa(linea(), false)).toEqual({});
        expect(camposPreventa(linea({ comboId: 3 }), true)).toEqual({});
    });

    it('aviso al agregar por encima del stock', () => {
        expect(avisoPreventa('Cemento Sol', 2, 5)).toBe('CEMENTO SOL: hay 2 libres y 3 quedan en PREVENTA');
        expect(avisoPreventa('Cemento Sol', 4, 5)).toBe('CEMENTO SOL: hay 4 libres y 1 queda en PREVENTA');
        expect(avisoPreventa('Cemento Sol', 1, 3)).toBe('CEMENTO SOL: hay 1 libre y 2 quedan en PREVENTA');
        expect(avisoPreventa('Cemento Sol', 0, 1)).toBe('CEMENTO SOL no tiene stock libre: entra al pedido como PREVENTA');
        expect(MENSAJE_KIT_SIN_PREVENTA).toMatch(/kits no se venden en preventa/);
    });
});

/**
 * Lo LIBRE, no lo físico. Caso real del QA: la variante 6457 tiene 4 en el
 * almacén y las 4 apartadas para dos pedidos en preventa. Un tercer pedido de
 * 1 unidad entraba sin marca (1 ≤ 4) y después no se podía convertir.
 */
describe('libre para vender (stock menos lo apartado para otros pedidos)', () => {
    const variante6457 = { id: 6457, descripcion: 'Polo - M', stock: 4, apartadoPreventa: 4 };

    it('libre = stock − apartado, nunca negativo', () => {
        expect(libreParaVender({ stock: 4, apartadoPreventa: 4 })).toBe(0);
        expect(libreParaVender({ stock: 10, apartadoPreventa: 4 })).toBe(6);
        expect(libreParaVender({ stock: 3, apartadoPreventa: 8 })).toBe(0);
        expect(libreParaVender({ stock: -2, apartadoPreventa: 0 })).toBe(0);
        expect(libreParaVender({ stock: 0.5, apartadoPreventa: 0.2 })).toBe(0.3);
    });

    it('sin el dato (empresa sin preventas, backend viejo) es el stock de siempre', () => {
        expect(libreParaVender({ stock: 4 })).toBe(4);
        expect(libreParaVender({ stock: 4, apartadoPreventa: null })).toBe(4);
        expect(libreParaVender({ stock: 4, apartadoPreventa: 0 })).toBe(4);
        expect(libreParaVender(null)).toBe(0);
    });

    it('variante con todo su stock apartado: 1 unidad ya es preventa', () => {
        const enCarrito = { ...variante6457, cantidad: 1 };
        expect(unidadesEnPreventa(enCarrito)).toBe(1);
        expect(esLineaPreventa(enCarrito, true)).toBe(true);
        expect(camposPreventa(enCarrito, true)).toEqual({ esPreventa: true });
        expect(etiquetaPreventa(enCarrito)).toBe('1 en preventa');
    });

    it('con parte libre, solo lo que pasa de lo libre queda en preventa', () => {
        const linea = { id: 7, stock: 10, apartadoPreventa: 4, cantidad: 6 };
        expect(esLineaPreventa(linea, true)).toBe(false);
        expect(unidadesEnPreventa({ ...linea, cantidad: 9 })).toBe(3);
        expect(esLineaPreventa({ ...linea, cantidad: 9 }, true)).toBe(true);
    });

    it('fuera del modo preventa lo apartado no marca nada', () => {
        expect(esLineaPreventa({ ...variante6457, cantidad: 1 }, false)).toBe(false);
        expect(camposPreventa({ ...variante6457, cantidad: 1 }, false)).toEqual({});
    });

    it('al editar un pedido, lo apartado para ÉL cuenta como suyo', () => {
        // La línea guardada tiene 3 apartadas de 3: no le falta nada, aunque el
        // catálogo diga que todo el stock del producto está apartado.
        const propia = { id: 6457, stock: 999, apartadoPreventa: 4, cantidad: 3, esPreventa: true, cantidadAsignada: 3 };
        expect(unidadesEnPreventa(propia)).toBe(0);
        expect(esLineaPreventa(propia, true)).toBe(true);
        expect(unidadesEnPreventa({ ...propia, cantidad: 5 })).toBe(2);
    });

    it('texto para el vendedor: solo si hay algo apartado', () => {
        expect(textoLibrePreventa(variante6457)).toBe('0 libres · 4 apartadas para preventas');
        expect(textoLibrePreventa({ stock: 5, apartadoPreventa: 4 })).toBe('1 libre · 4 apartadas para preventas');
        expect(textoLibrePreventa({ stock: 5, apartadoPreventa: 1 })).toBe('4 libres · 1 apartada para preventas');
        expect(textoLibrePreventa({ stock: 5, apartadoPreventa: 0 })).toBeNull();
        expect(textoLibrePreventa({ stock: 5 })).toBeNull();
        expect(textoLibrePreventa(null)).toBeNull();
    });

    it('tarjeta de un producto con variantes: suma las activas', () => {
        expect(
            apartadoDeCatalogo({
                stock: 0,
                apartadoPreventa: 0,
                variantes: [
                    { id: 1, stock: 4, apartadoPreventa: 4 },
                    { id: 2, stock: 6, apartadoPreventa: 1, estado: 'ACTIVO' },
                    { id: 3, stock: 9, apartadoPreventa: 9, estado: 'INACTIVO' },
                ],
            }),
        ).toEqual({ stock: 10, apartadoPreventa: 5 });
        expect(apartadoDeCatalogo({ stock: 8, apartadoPreventa: 3 })).toEqual({ stock: 8, apartadoPreventa: 3 });
        expect(apartadoDeCatalogo({ stock: 8 })).toEqual({ stock: 8, apartadoPreventa: 0 });
    });
});

/**
 * El cableado en el view model: estas tres cosas son las que hacen que la
 * regla de arriba llegue al usuario. Si alguien las quita, el modo preventa
 * deja de existir sin que ninguna prueba de la regla se entere.
 */
describe('cableado en useFacturacionViewModel', () => {
    const fuente = fs.readFileSync(path.join(__dirname, '../useFacturacionViewModel.ts'), 'utf8');

    it('el límite de stock se levanta solo con preventa activa (o lo de siempre)', () => {
        expect(fuente).toContain('const sinLimiteStock = permitirVentaSinStock || preventaActiva;');
    });

    it('los kits siguen con el límite de siempre', () => {
        expect(fuente).toMatch(/if \(!permitirVentaSinStock && !esServicioTecnico\(producto\)/);
    });

    it('al agregar, en modo preventa compara contra lo libre (las dos ramas)', () => {
        const veces = fuente.split(': preventaActiva ? libreParaVender(product) : product.stock;').length - 1;
        expect(veces).toBe(2);
    });

    it('cada línea del payload pasa por camposPreventa y el carrito recibe el modo', () => {
        expect(fuente).toContain('...camposPreventa(item, preventaActiva),');
        expect(fuente).toMatch(/\n\s+preventaActiva,\n/);
    });
});
