import { preciosAntesDelDescuento } from '../descuentoRepartido';

// NV01-248: 3 × S/ 19 + 2 × S/ 24 = S/ 105, descuento S/ 10, cobrado S/ 95.
// La nota guarda las líneas ya rebajadas (factor 95/105).
const linea = (cantidad: number, listaUnit: number, factor: number, igvPct = 18) => {
    const total = listaUnit * cantidad * factor;
    const valor = total / (1 + igvPct / 100);
    return {
        cantidad,
        precioUnitario: Math.round(listaUnit * factor * 100) / 100,
        mtoPrecioUnitario: Math.round(listaUnit * factor * 100) / 100,
        mtoValorVenta: Math.round(valor * 100) / 100,
        igv: Math.round((total - valor) * 100) / 100,
        tipAfeIgv: igvPct ? 10 : 20,
    };
};

/** Lo que cobra el POS: líneas × precio − descuento. */
const cobra = (r: { lineas: any[]; descuento: number }) =>
    Math.round((r.lineas.reduce((s, l) => s + l.precioUnitario * l.cantidad, 0) - r.descuento) * 100) / 100;

describe('preciosAntesDelDescuento', () => {
    it('NV01-248: vuelve al precio de lista y el total queda en S/ 95.00', () => {
        const f = 95 / 105;
        const r = preciosAntesDelDescuento([linea(3, 19, f), linea(2, 24, f)], 95, 10);
        expect(r.lineas.map((l) => l.precioUnitario)).toEqual([19, 24]);
        expect(r.descuento).toBe(10);
        expect(cobra(r)).toBe(95);
    });

    it('antes del arreglo cobraba S/ 84.99', () => {
        const f = 95 / 105;
        const lineas = [linea(3, 19, f), linea(2, 24, f)];
        expect(cobra({ lineas, descuento: 10 })).toBe(84.99);
    });

    it('gravado + exonerado con descuento con céntimos', () => {
        // 3 × 22 (gravado) + 110 (exonerado) = 176, descuento 7.35 → 168.65
        const f = 168.65 / 176;
        const r = preciosAntesDelDescuento([linea(3, 22, f), linea(1, 110, f, 0)], 168.65, 7.35);
        expect(Math.abs(cobra(r) - 168.65)).toBeLessThanOrEqual(0.01);
        expect(r.lineas[0].precioUnitario).toBeCloseTo(22, 2);
        expect(r.lineas[1].precioUnitario).toBeCloseTo(110, 2);
    });

    it('nota de antes del 05-10 (precio de lista guardado): no se toca', () => {
        const lineas = [linea(3, 19, 1), linea(2, 24, 1)];
        const r = preciosAntesDelDescuento(lineas, 95, 10);
        expect(r.lineas).toBe(lineas);
        expect(r.descuento).toBe(10);
        expect(cobra(r)).toBe(95);
    });

    it('sin descuento, sin total o sin líneas: tal cual', () => {
        const lineas = [linea(1, 10, 1)];
        expect(preciosAntesDelDescuento(lineas, 10, 0).lineas).toBe(lineas);
        expect(preciosAntesDelDescuento(lineas, 0, 5).lineas).toBe(lineas);
        expect(preciosAntesDelDescuento([], 10, 5).lineas).toEqual([]);
    });

    it('una línea gratuita no suma ni se re-precia', () => {
        const f = 95 / 105;
        const gratis = { cantidad: 1, precioUnitario: 5, mtoPrecioUnitario: 5, mtoValorVenta: 4.24, igv: 0, tipAfeIgv: 13 };
        const r = preciosAntesDelDescuento([linea(3, 19, f), linea(2, 24, f), gratis], 95, 10);
        expect(r.lineas[2]).toBe(gratis);
        expect(r.lineas[0].precioUnitario).toBe(19);
    });

    it('sin valor guardado (línea del POS) usa precio × cantidad', () => {
        const r = preciosAntesDelDescuento([{ cantidad: 2, precioUnitario: 45 }], 90, 10);
        expect(r.lineas[0].precioUnitario).toBe(50);
        expect(r.descuento).toBe(10);
    });

    it('un descuento de un solo céntimo no descuadra', () => {
        const r = preciosAntesDelDescuento([{ cantidad: 1, precioUnitario: 9.99, mtoValorVenta: 8.47, igv: 1.52 }], 9.99, 0.01);
        expect(cobra(r)).toBe(9.99);
    });
    it('el descuento no se mueve un céntimo al guardar (QA NV01-290 y COT1-13)', () => {
        // 3 × 19.90 + 15 − 1.11 = 73.59, guardada en 58.81 + 14.77.
        const nv = preciosAntesDelDescuento([
            { cantidad: 3, precioUnitario: 19.6, mtoValorVenta: 49.84, igv: 8.97, tipAfeIgv: 10 },
            { cantidad: 1, precioUnitario: 14.78, mtoValorVenta: 12.52, igv: 2.25, tipAfeIgv: 10 },
        ], 73.59, 1.11);
        expect(nv.lineas.map((l) => l.precioUnitario)).toEqual([19.9, 15]);
        expect(nv.descuento).toBe(1.11);
        expect(cobra(nv)).toBe(73.59);
        // 469 + 2 × 22 − 25 = 488.
        const f = 488 / 513;
        const cot = preciosAntesDelDescuento([linea(1, 469, f), linea(2, 22, f)], 488, 25);
        expect(cot.descuento).toBe(25);
        expect(cobra(cot)).toBe(488);
    });
});
