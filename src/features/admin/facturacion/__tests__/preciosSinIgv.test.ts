import {
    cambioDeLineaConIgv,
    escalarPrecio,
    lineaNuevaConIgv,
    lineasPorReescalar,
    precioALinea,
    precioDeEmision,
    reescalarLinea,
    type ContextoIgv,
} from '../preciosSinIgv';
import { precioPorCantidad } from '../mayoristaMezcla';

// "Mis precios son sin IGV" (se vende "S/ 129.90 + IGV").

const ENCENDIDO: ContextoIgv = { activo: true, tipoDoc: '01' };
const APAGADO: ContextoIgv = { activo: false, tipoDoc: '01' };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Lo que hace el store al agregar (zustand/invoices.ts → addProductsInvoice). */
const alCarrito = (linea: any, ctx: ContextoIgv) => {
    const l = lineaNuevaConIgv(linea, ctx);
    const cantidad = Number(l?.cantidadInicial ?? 1);
    const p = Number(l?.precioUnitario ?? 0);
    return { ...l, cantidad, descuento: l.descuento ?? 0, total: (p * cantidad).toFixed(2) };
};

/** Lo que guarda el backend (comprobante.service: base desde nuevoValorUnitario con IGV). */
const montosBackend = (detalles: { nuevoValorUnitario: number; cantidad: number; tipoAfectacionIGV?: string }[]) => {
    let gravadas = 0;
    let igv = 0;
    let exoneradas = 0;
    for (const d of detalles) {
        if (String(d.tipoAfectacionIGV ?? '10') === '10') {
            const valor = d.nuevoValorUnitario / 1.18;
            gravadas += valor * d.cantidad;
            igv += d.nuevoValorUnitario * d.cantidad - valor * d.cantidad;
        } else {
            exoneradas += d.nuevoValorUnitario * d.cantidad;
        }
    }
    const mtoOperGravadas = r2(gravadas);
    const mtoIGV = r2(r2(gravadas + igv) - r2(gravadas));
    const mtoOperExoneradas = r2(exoneradas);
    return { mtoOperGravadas, mtoIGV, mtoOperExoneradas, mtoImpVenta: r2(mtoOperGravadas + mtoIGV + mtoOperExoneradas) };
};

/** Detalle que arma el POS al emitir (useFacturacionViewModel → nuevoValorUnitario). */
const detalle = (l: any, prorrateo = 1) => ({
    nuevoValorUnitario: precioDeEmision(l.precioUnitario, l.descuento, prorrateo, 1),
    cantidad: l.cantidad,
    tipoAfectacionIGV: l.tipoAfectacionIGV,
});

/** Op. Gravada / IGV del resumen del POS (misma fórmula del ViewModel). */
const resumenPos = (lineas: any[], totalAPagar?: number) => {
    const gravadas = lineas.filter((l) => String(l.tipoAfectacionIGV ?? '10') === '10').reduce((s, l) => s + parseFloat(l.total), 0);
    const todo = lineas.reduce((s, l) => s + parseFloat(l.total), 0);
    const ratio = totalAPagar != null && totalAPagar < todo ? totalAPagar / todo : 1;
    const op = (gravadas * ratio) / 1.18;
    return { opGravada: op.toFixed(2), igv: (gravadas * ratio - op).toFixed(2), total: (totalAPagar ?? todo).toFixed(2) };
};

const plan = { id: 1, productoId: 1, descripcion: 'PLAN EMPRESARIAL', precioUnitario: 129.9, precioBase: 129.9, tipoAfectacionIGV: '10', preciosMayorista: [] };
const instalacion = { id: 2, productoId: 2, descripcion: 'INSTALACIÓN', precioUnitario: 50, precioBase: 50, tipoAfectacionIGV: '10' };

describe('Mis precios son sin IGV', () => {
    it('Plan 129.90 + Instalación 50 → 153.28 + 59.00 = 212.28 (Op. Gravada 179.90, IGV 32.38)', () => {
        const lineas = [alCarrito(plan, ENCENDIDO), alCarrito(instalacion, ENCENDIDO)];
        expect(lineas.map((l) => l.precioUnitario)).toEqual([153.28, 59]);
        expect(lineas.map((l) => l.total)).toEqual(['153.28', '59.00']);

        expect(resumenPos(lineas)).toEqual({ opGravada: '179.90', igv: '32.38', total: '212.28' });
        expect(montosBackend(lineas.map((l) => detalle(l)))).toEqual({
            mtoOperGravadas: 179.9,
            mtoIGV: 32.38,
            mtoOperExoneradas: 0,
            mtoImpVenta: 212.28,
        });
    });

    it('apagado no toca nada (la misma línea, sin factor)', () => {
        const l = lineaNuevaConIgv(plan, APAGADO);
        expect(l).toBe(plan);
        const lineas = [alCarrito(plan, APAGADO), alCarrito(instalacion, APAGADO)];
        expect(montosBackend(lineas.map((x) => detalle(x)))).toEqual({
            mtoOperGravadas: 152.46,
            mtoIGV: 27.44,
            mtoOperExoneradas: 0,
            mtoImpVenta: 179.9,
        });
        expect(precioALinea(129.9, l)).toBe(129.9);
    });

    it('lo exonerado, inafecto, de exportación y gratuito no cambia', () => {
        for (const codigo of ['20', '30', '40', '11', '21', '31']) {
            const l = lineaNuevaConIgv({ ...plan, tipoAfectacionIGV: codigo }, ENCENDIDO);
            expect(l.precioUnitario).toBe(129.9);
        }
        const exo = alCarrito({ ...instalacion, tipoAfectacionIGV: '20' }, ENCENDIDO);
        const lineas = [alCarrito(plan, ENCENDIDO), exo];
        expect(montosBackend(lineas.map((l) => detalle(l)))).toEqual({
            mtoOperGravadas: 129.9,
            mtoIGV: 23.38,
            mtoOperExoneradas: 50,
            mtoImpVenta: 203.28,
        });
    });

    it('sin afectación en la línea se toma como gravada (como el resumen del POS)', () => {
        const { tipoAfectacionIGV: _, ...sinCodigo } = plan;
        expect(lineaNuevaConIgv(sinCodigo, ENCENDIDO).precioUnitario).toBe(153.28);
    });

    it('cantidad 3', () => {
        const l = alCarrito({ ...plan, cantidadInicial: 3 }, ENCENDIDO);
        expect(l.total).toBe('459.84');
        expect(montosBackend([detalle(l)])).toEqual({ mtoOperGravadas: 389.69, mtoIGV: 70.15, mtoOperExoneradas: 0, mtoImpVenta: 459.84 });
    });

    it('descuento por línea y global se aplican sobre el precio con IGV', () => {
        // 10 % a la línea del plan: 153.28 × 0.9 = 137.95
        const conDescuento = { ...alCarrito(plan, ENCENDIDO), descuento: 10 };
        expect(r2(detalle(conDescuento).nuevoValorUnitario)).toBe(137.95);

        // Descuento global de S/ 12.28 sobre 212.28 (prorrateo en factura/boleta) → paga 200.
        const lineas = [alCarrito(plan, ENCENDIDO), alCarrito(instalacion, ENCENDIDO)];
        const prorrateo = (212.28 - 12.28) / 212.28;
        const m = montosBackend(lineas.map((l) => detalle(l, prorrateo)));
        expect(m.mtoImpVenta).toBe(200);
        expect(m).toEqual({ mtoOperGravadas: 169.49, mtoIGV: 30.51, mtoOperExoneradas: 0, mtoImpVenta: 200 });
        expect(resumenPos(lineas, 200)).toEqual({ opGravada: '169.49', igv: '30.51', total: '200.00' });
    });

    it('paquete: se redondea el precio del PACK, no el de cada unidad', () => {
        // Six-pack de S/ 40 sin IGV → S/ 47.20 el pack; la línea va por unidad.
        const pack = {
            ...plan,
            esPaquete: true,
            unidadesPorPaquete: 6,
            precioUnitario: 40 / 6,
            precioBase: 40 / 6,
            cantidadInicial: 6,
        };
        const l = alCarrito(pack, ENCENDIDO);
        expect(l.total).toBe('47.20');
        expect(r2(l.precioUnitario * 6)).toBe(47.2);
        // Precio del pack desde el catálogo (cambio de presentación / lista).
        expect(r2(escalarPrecio(40 / 6, 1.18, 6) * 6)).toBe(47.2);
    });

    it('escalas por mayor también llevan IGV y el cambio de cantidad sale bien', () => {
        const l = lineaNuevaConIgv({ ...plan, preciosMayorista: [{ cantidadMinima: 10, precio: 100 }] }, ENCENDIDO);
        expect(l.preciosMayorista).toEqual([{ cantidadMinima: 10, precio: 118 }]);
        expect(precioPorCantidad(l.precioBase, l.preciosMayorista, 1)).toBe(153.28);
        expect(precioPorCantidad(l.precioBase, l.preciosMayorista, 10)).toBe(118);
    });

    it('kit como una línea: el precio completo y sus componentes', () => {
        const kit = {
            comboId: 9,
            esKit: true,
            esItemLibre: true,
            precioUnitario: 100,
            precioBase: 100,
            kitPrecioCompleto: 100,
            kitComponentes: [{ productoId: 1, descripcion: 'A', cantidad: 1, precio: 20 }],
            tipoAfectacionIGV: '10',
        };
        const l = lineaNuevaConIgv(kit, ENCENDIDO);
        expect(l.precioUnitario).toBe(118);
        expect(l.kitPrecioCompleto).toBe(118);
        expect(l.kitComponentes[0].precio).toBe(23.6);
        // Sumar otro kit igual al carrito: precio del catálogo a la escala de la línea.
        expect(precioALinea(100, l)).toBe(118);
    });

    it('ítem libre gravado: lo escrito se toma sin IGV', () => {
        const libre = { esItemLibre: true, productoId: null, precioUnitario: 50, precioBase: 50, cantidadInicial: 1, tipoAfectacionIGV: '10' };
        expect(alCarrito(libre, ENCENDIDO).precioUnitario).toBe(59);
        expect(alCarrito({ ...libre, tipoAfectacionIGV: '30' }, ENCENDIDO).precioUnitario).toBe(50);
    });

    it('lo traído de una NV/COT emitida o de un pedido de la tienda conserva su precio', () => {
        expect(lineaNuevaConIgv({ ...plan, precioUnitario: 153.28, precioDelDocumento: true }, ENCENDIDO).precioUnitario).toBe(153.28);
        expect(lineaNuevaConIgv({ ...plan, igvIncluido: true }, ENCENDIDO).precioUnitario).toBe(129.9);
        // Una regalía sobre una línea de documento tampoco la reescala.
        const doc = { ...plan, precioUnitario: 153.28, precioDelDocumento: true };
        expect(cambioDeLineaConIgv(doc, { tipoAfectacionIGV: '11' }, ENCENDIDO)).toEqual({ tipoAfectacionIGV: '11' });
    });

    it('una línea se escala una sola vez', () => {
        const una = lineaNuevaConIgv(plan, ENCENDIDO);
        expect(lineaNuevaConIgv(una, ENCENDIDO)).toBe(una);
        expect(una.factorIgv).toBe(1.18);
    });

    it('marcar como regalo y volver a onerosa ida y vuelta', () => {
        const l = alCarrito(plan, ENCENDIDO);
        const regalo = { ...l, ...cambioDeLineaConIgv(l, { tipoAfectacionIGV: '11' }, ENCENDIDO) };
        expect(regalo.precioUnitario).toBe(129.9);
        expect(regalo.factorIgv).toBe(1);
        const vuelta = { ...regalo, ...cambioDeLineaConIgv(regalo, { tipoAfectacionIGV: '10' }, ENCENDIDO) };
        expect(vuelta.precioUnitario).toBe(153.28);
        expect(vuelta.total).toBe('153.28');
        // Un cambio sin afectación pasa tal cual.
        expect(cambioDeLineaConIgv(l, { cantidad: 2 }, ENCENDIDO)).toEqual({ cantidad: 2 });
    });

    it('exportación o nota de crédito: no se suma; al pasar a exportación la línea vuelve', () => {
        expect(lineaNuevaConIgv(plan, { activo: true, exportacion: true }).precioUnitario).toBe(129.9);
        expect(lineaNuevaConIgv(plan, { activo: true, tipoDoc: '07' }).precioUnitario).toBe(129.9);
        const carrito = [alCarrito(plan, ENCENDIDO), alCarrito({ ...instalacion, tipoAfectacionIGV: '20' }, ENCENDIDO)];
        const cambios = lineasPorReescalar(carrito, { activo: true, exportacion: true, tipoDoc: '01' });
        expect(cambios.map((c) => [c.index, c.linea.precioUnitario, c.linea.total])).toEqual([[0, 129.9, '129.90']]);
        expect(lineasPorReescalar(carrito, ENCENDIDO)).toEqual([]);
    });

    it('reescalar respeta el descuento por línea al recalcular el total', () => {
        const l = { ...plan, cantidad: 2, descuento: 10, precioUnitario: 129.9 };
        const r = reescalarLinea(l, 1.18, { totales: true });
        expect(r.total).toBe((153.28 * 2 * 0.9).toFixed(2));
        expect('kitPrecioCompleto' in r).toBe(false);
    });

    describe('interruptor por venta "Sumar IGV a mis precios"', () => {
        // Apagar = contexto inactivo; el POS aplica lineasPorReescalar sobre el carrito.
        const APAGADO_VENTA: ContextoIgv = { activo: false, tipoDoc: '01' };
        const aplicar = (carrito: any[], ctx: ContextoIgv) => {
            const copia = [...carrito];
            for (const c of lineasPorReescalar(copia, ctx)) copia[c.index] = { ...copia[c.index], ...c.linea };
            return copia;
        };
        const ver = (c: any[]) => c.map((l) => [l.precioUnitario, l.total]);

        it('129.90 → 153.28 → 129.90 → 153.28 exacto, con cantidad 3 y descuento', () => {
            const plan3 = { ...alCarrito({ ...plan, cantidadInicial: 3 }, ENCENDIDO), descuento: 10 };
            const exo = alCarrito({ ...instalacion, tipoAfectacionIGV: '20' }, ENCENDIDO);
            let carrito = [plan3, exo];
            expect(carrito[0].precioUnitario).toBe(153.28);

            carrito = aplicar(carrito, APAGADO_VENTA);
            expect(ver(carrito)).toEqual([[129.9, (129.9 * 3 * 0.9).toFixed(2)], [50, '50.00']]);
            expect(carrito[0].factorIgv).toBe(1);

            carrito = aplicar(carrito, ENCENDIDO);
            expect(ver(carrito)).toEqual([[153.28, (153.28 * 3 * 0.9).toFixed(2)], [50, '50.00']]);

            carrito = aplicar(carrito, APAGADO_VENTA);
            expect(carrito[0].precioUnitario).toBe(129.9);
            carrito = aplicar(carrito, ENCENDIDO);
            expect(carrito[0].precioUnitario).toBe(153.28);
            // Idempotente: volver a aplicar el mismo estado no cambia nada.
            expect(lineasPorReescalar(carrito, ENCENDIDO)).toEqual([]);
        });

        it('apagado: lo nuevo entra al precio de catálogo (IGV incluido) y emite 129.90', () => {
            const l = alCarrito(plan, APAGADO_VENTA);
            expect(l.precioUnitario).toBe(129.9);
            expect(montosBackend([detalle(l)])).toEqual({ mtoOperGravadas: 110.08, mtoIGV: 19.82, mtoOperExoneradas: 0, mtoImpVenta: 129.9 });
            // Al encender, también ella pasa a × 1.18.
            expect(aplicar([l], ENCENDIDO)[0].precioUnitario).toBe(153.28);
        });

        it('paquete, kit e ítem libre ida y vuelta; lo traído de NV/COT no se toca', () => {
            const pack = alCarrito({ ...plan, esPaquete: true, unidadesPorPaquete: 6, precioUnitario: 40 / 6, precioBase: 40 / 6, cantidadInicial: 6 }, ENCENDIDO);
            const kit = lineaNuevaConIgv({ comboId: 9, esKit: true, esItemLibre: true, cantidad: 1, precioUnitario: 100, precioBase: 100, kitPrecioCompleto: 100, kitComponentes: [{ productoId: 1, descripcion: 'A', cantidad: 1, precio: 20 }], tipoAfectacionIGV: '10' }, ENCENDIDO);
            const libre = alCarrito({ esItemLibre: true, productoId: null, precioUnitario: 50, precioBase: 50, tipoAfectacionIGV: '10' }, ENCENDIDO);
            const doc = { ...plan, cantidad: 1, precioUnitario: 153.28, total: '153.28', precioDelDocumento: true };
            let carrito = aplicar([pack, kit, libre, doc], APAGADO_VENTA);
            expect(carrito[0].total).toBe('40.00');
            expect([carrito[1].precioUnitario, carrito[1].kitPrecioCompleto, carrito[1].kitComponentes[0].precio]).toEqual([100, 100, 20]);
            expect(carrito[2].precioUnitario).toBe(50);
            expect(carrito[3]).toBe(doc);
            carrito = aplicar(carrito, ENCENDIDO);
            expect(carrito[0].total).toBe('47.20');
            expect([carrito[1].precioUnitario, carrito[1].kitPrecioCompleto, carrito[1].kitComponentes[0].precio]).toEqual([118, 118, 23.6]);
            expect(carrito[2].precioUnitario).toBe(59);
            expect(carrito[3]).toBe(doc);
        });
    });
});
