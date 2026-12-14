/**
 * Código de barras Code 128 (juego B) para imprimir, sin librerías: el rótulo
 * de despacho lleva el número de la nota (NV01-450) en barras (HELOUSHOP,
 * 02-11). Devuelve los anchos de barras y espacios alternados, empezando por
 * barra, en módulos.
 */
const PATRONES = [
    '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
    '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
    '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
    '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
    '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
    '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
    '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
    '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
    '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
    '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
    '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const INICIO_B = 104;
const FIN = 106;

/** Anchos (en módulos) de barras y espacios; null si el texto no cabe en el juego B. */
export function code128B(texto: string): number[] | null {
    if (!texto) return null;
    const valores: number[] = [];
    for (const ch of texto) {
        const c = ch.charCodeAt(0);
        if (c < 32 || c > 126) return null;
        valores.push(c - 32);
    }
    const suma = valores.reduce((acc, v, i) => acc + v * (i + 1), INICIO_B);
    const codigos = [INICIO_B, ...valores, suma % 103, FIN];
    return codigos.flatMap((cod) => PATRONES[cod].split('').map(Number));
}

// ── Etiquetas de producto ───────────────────────────────────────────────────
// El EAN-13 solo sirve para códigos de 13 dígitos con verificador. Muchos
// negocios ya etiquetaron su mercadería con su propio código ("1124",
// "EL0622", 14 dígitos…): Code 128 lo imprime tal cual y cualquier escáner lo
// lee igual. Acá se usa el juego C (dos dígitos por símbolo) cuando el código
// es solo números, que deja la etiqueta casi a la mitad de ancho.
const INICIO_C = 105;
const CAMBIO_A_B = 100;

/** Largo máximo que entra en una etiqueta y sigue leyéndose. */
export const MAX_LARGO_CODE128 = 24;

/**
 * `true` si el código se puede imprimir como Code 128: no vacío, hasta 24
 * caracteres y solo letras, números y signos comunes (ASCII imprimible).
 */
export function esCode128Imprimible(codigo: string | null | undefined): boolean {
    const raw = String(codigo ?? '').trim();
    return raw.length > 0 && raw.length <= MAX_LARGO_CODE128 && /^[\x20-\x7e]+$/.test(raw);
}

/** Valores de los símbolos (inicio, datos y verificador), sin el de parada. */
export function valoresCode128(codigo: string): number[] {
    const raw = String(codigo ?? '').trim();
    if (!esCode128Imprimible(raw)) {
        throw new Error(`No se puede imprimir como Code 128: "${raw}"`);
    }
    const valores: number[] = [];
    if (/^\d{2,}$/.test(raw)) {
        // Solo números: de dos en dos; si sobra uno, el último va en el juego B.
        valores.push(INICIO_C);
        const pares = raw.length - (raw.length % 2);
        for (let i = 0; i < pares; i += 2) valores.push(Number(raw.slice(i, i + 2)));
        if (raw.length % 2) valores.push(CAMBIO_A_B, raw.charCodeAt(raw.length - 1) - 32);
    } else {
        valores.push(INICIO_B);
        for (let i = 0; i < raw.length; i++) valores.push(raw.charCodeAt(i) - 32);
    }
    // Verificador: inicio + cada valor por su posición, módulo 103.
    const suma = valores.reduce((s, v, i) => s + v * Math.max(i, 1), 0);
    valores.push(suma % 103);
    return valores;
}

/** Los módulos del código como cadena de '0' (espacio) y '1' (barra). */
export function modulosCode128(codigo: string): string {
    let out = '';
    for (const valor of [...valoresCode128(codigo), FIN]) {
        const patron = PATRONES[valor];
        for (let i = 0; i < patron.length; i++) out += (i % 2 === 0 ? '1' : '0').repeat(Number(patron[i]));
    }
    return out;
}
