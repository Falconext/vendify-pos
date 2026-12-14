/**
 * Descuento global contado dos veces al abrir una nota o cotización en el POS.
 *
 * Desde el 05-10 (backend `descuento-global.ts`, OWENSOFT NV01-300) la nota
 * guarda sus líneas con el descuento global YA repartido y, aparte, el monto
 * en `mtoDescuentoGlobal`. El POS cargaba esas líneas rebajadas y además
 * volvía a poner el descuento: NV01-248 cobrada S/ 95.00 (S/ 105 − S/ 10)
 * salía a boleta por S/ 84.99. Lo mismo al editar la nota o la cotización.
 *
 * Aquí se vuelve al precio de lista de cada línea para que el descuento se
 * aplique una sola vez y el total quede igual al de la nota. Las notas de
 * antes del 05-10 guardaban el precio de lista: sus líneas suman total +
 * descuento y no se tocan.
 */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const round4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;

/** Gratuitas (Catálogo 07: 11-16, 21, 31-37): no suman al total ni llevan descuento. */
const esGratuita = (afectacion: unknown) => {
    const a = Number(afectacion);
    return (a >= 11 && a <= 16) || a === 21 || (a >= 31 && a <= 37);
};

interface LineaGuardada {
    cantidad?: unknown;
    precioUnitario?: unknown;
    mtoPrecioUnitario?: unknown;
    mtoValorVenta?: unknown;
    igv?: unknown;
    tipAfeIgv?: unknown;
    tipoAfectacionIGV?: unknown;
}

const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

/** Lo que cobra la línea: valor + IGV guardados (exacto) o precio × cantidad. */
const totalDeLinea = (l: LineaGuardada) => {
    const valor = num(l.mtoValorVenta);
    if (valor > 0) return valor + num(l.igv);
    return num(l.precioUnitario ?? l.mtoPrecioUnitario) * num(l.cantidad);
};

const afectacion = (l: LineaGuardada) => l.tipAfeIgv ?? l.tipoAfectacionIGV;

/**
 * Las líneas con su precio de lista y el descuento a aplicar sobre ellas.
 * Si las líneas no traen el descuento repartido, vuelven tal cual.
 */
export function preciosAntesDelDescuento<T extends LineaGuardada>(
    lineas: T[],
    totalDocumento: unknown,
    descuentoGlobal: unknown,
): { lineas: T[]; descuento: number } {
    const descuento = round2(Math.max(0, num(descuentoGlobal)));
    const total = round2(num(totalDocumento));
    if (!(descuento > 0) || !(total > 0) || !Array.isArray(lineas) || lineas.length === 0) {
        return { lineas, descuento };
    }
    const onerosas = lineas.filter((l) => !esGratuita(afectacion(l)));
    const suma = round2(onerosas.reduce((s, l) => s + totalDeLinea(l), 0));
    // Ya repartido: las líneas suman el total cobrado (con margen de redondeo por línea).
    if (Math.abs(suma - total) > Math.max(0.02, 0.005 * onerosas.length)) {
        return { lineas, descuento };
    }
    const k = (total + descuento) / total;
    // Cada línea guardada puede venir con un céntimo de redondeo (21.71 × 2 =
    // 43.42 donde tocaba 43.43): si el precio de lista cae a ~1 céntimo de la
    // línea de un precio redondo, es ese precio (19 y 24, no 18.9995 y 23.9953).
    const precioDe = (l: LineaGuardada, redondear: boolean) => {
        const cantidad = num(l.cantidad);
        const exacto = (totalDeLinea(l) * k) / cantidad;
        const redondo = round2(exacto);
        return redondear && Math.abs(redondo - exacto) * cantidad <= 0.011 ? redondo : round4(exacto);
    };
    const cuenta = (l: LineaGuardada) => !esGratuita(afectacion(l)) && num(l.cantidad) > 0;
    const armar = (redondear: boolean) => {
        const precios = lineas.map((l) => (cuenta(l) ? precioDe(l, redondear) : 0));
        // Los redondeos pueden mover el descuento un céntimo (1.11 → 1.10). Se
        // corrige con un precio vecino que siga a ~1 céntimo de su línea, para
        // que al guardar la nota quede con el mismo descuento.
        if (redondear) {
            const bruto = () => precios.reduce((s, p, i) => s + p * num(lineas[i].cantidad), 0);
            for (let vuelta = 0; vuelta < lineas.length; vuelta++) {
                const falta = Math.round((total + descuento - bruto()) * 100);
                if (falta === 0) break;
                const i = lineas.findIndex((l, j) => {
                    if (!cuenta(l) || num(l.cantidad) !== Math.round(num(l.cantidad)) || num(l.cantidad) > Math.abs(falta)) return false;
                    const vecino = round2(precios[j] + Math.sign(falta) * 0.01);
                    const exacto = (totalDeLinea(l) * k) / num(l.cantidad);
                    return Math.abs(vecino - exacto) * num(l.cantidad) <= 0.011;
                });
                if (i < 0) break;
                precios[i] = round2(precios[i] + Math.sign(falta) * 0.01);
            }
        }
        let bruto = 0;
        const nuevas = lineas.map((l, i) => {
            if (!cuenta(l)) return l;
            const precio = precios[i];
            bruto += precio * num(l.cantidad);
            return {
                ...l,
                precioUnitario: precio,
                mtoPrecioUnitario: precio,
                // Que sumen precio × cantidad: `precioExactoDeLinea` los lee y,
                // si no cuadran, vuelve a poner un precio con decimales.
                ...(num(l.mtoValorVenta) > 0
                    ? (() => {
                        const f = (precio * num(l.cantidad)) / totalDeLinea(l);
                        return { mtoValorVenta: num(l.mtoValorVenta) * f, igv: num(l.igv) * f };
                    })()
                    : {}),
            };
        });
        return { nuevas, bruto };
    };
    // Redondear nunca puede dejar el bruto por debajo de lo cobrado.
    let { nuevas, bruto } = armar(true);
    if (bruto - total < 0.005) ({ nuevas, bruto } = armar(false));
    // El descuento que deja el total exacto con estos precios.
    return { lineas: nuevas, descuento: round2(Math.max(0, bruto - total)) };
}
