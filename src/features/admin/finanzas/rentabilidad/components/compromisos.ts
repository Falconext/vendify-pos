export interface Compromiso {
    id: number;
    nombre: string;
    monto: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Cuánto de los compromisos del mes cubre la ganancia bruta y, si falta, cuánto
 * habría que cobrar de más por unidad vendida para llegar.
 */
export function coberturaCompromisos(compromisos: Compromiso[], gananciaBruta: number, unidadesVendidas: number) {
    const total = r2(compromisos.reduce((s, c) => s + (Number(c.monto) || 0), 0));
    const ganancia = Number(gananciaBruta) || 0;
    const faltante = r2(total - ganancia);
    return {
        total,
        porcentaje: total > 0 ? Math.max(0, (ganancia / total) * 100) : 0,
        /** Negativo = sobra. */
        faltante,
        recargoPorUnidad: faltante > 0 && unidadesVendidas > 0 ? r2(faltante / unidadesVendidas) : null,
    };
}

/** Lo que toca pagar al mes: interés del año ÷ 12, más el préstamo ÷ meses si se indica. */
export function cuotaDesdePrestamo(interesAnual: number, capital = 0, meses = 0): number {
    const interes = Number(interesAnual) > 0 ? Number(interesAnual) / 12 : 0;
    const devolucion = Number(capital) > 0 && Number(meses) > 0 ? Number(capital) / Number(meses) : 0;
    return r2(interes + devolucion);
}
