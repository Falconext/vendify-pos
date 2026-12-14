/**
 * Datos logísticos del producto en el POS (opción `productoDatosLogisticosPos`):
 * "1.2 kg · 30×20×10 cm" (largo × ancho × alto). Lo que falta se omite; sin
 * ningún dato, no se muestra nada.
 */
const num = (v: unknown): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
};

const corto = (n: number, decimales = 2) => String(Number(n.toFixed(decimales)));

export function textoPeso(pesoGramos: unknown): string | null {
    const g = num(pesoGramos);
    if (g === null) return null;
    return g < 1000 ? `${corto(g, 0)} g` : `${corto(g / 1000)} kg`;
}

export function textoMedidas(p: { largoCm?: unknown; anchoCm?: unknown; altoCm?: unknown }): string | null {
    const largo = num(p?.largoCm);
    const ancho = num(p?.anchoCm);
    const alto = num(p?.altoCm);
    if (largo !== null && ancho !== null && alto !== null) {
        return `${corto(largo, 1)}×${corto(ancho, 1)}×${corto(alto, 1)} cm`;
    }
    const partes = [
        largo !== null ? `largo ${corto(largo, 1)}` : null,
        ancho !== null ? `ancho ${corto(ancho, 1)}` : null,
        alto !== null ? `alto ${corto(alto, 1)}` : null,
    ].filter(Boolean);
    return partes.length ? `${partes.join(', ')} cm` : null;
}

export function textoDatosLogisticos(p: any): string {
    return [textoPeso(p?.pesoGramos), textoMedidas(p ?? {})].filter(Boolean).join(' · ');
}
