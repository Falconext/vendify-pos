/**
 * Peso bruto y bultos que se sugieren a partir de los bienes de la guía.
 * Igual que `peso-desde-items.ts` del backend: las líneas en una unidad de peso
 * suman su cantidad en kg; las demás, el peso del producto por la cantidad.
 * Una línea en peso es un bulto (el cilindro, el saco); en unidades, cada unidad.
 */
const KG_POR_UNIDAD: Record<string, number> = { KGM: 1, TNE: 1000, GRM: 0.001, LBR: 0.45359237 };

type Linea = { cantidad: number | string; unidadMedida?: string | null; pesoGramos?: number | string | null };

export const esUnidadDePeso = (unidad?: string | null) =>
    !!unidad && String(unidad).toUpperCase() in KG_POR_UNIDAD;

export function pesoSugeridoKg(lineas: Linea[]): number {
    let kg = 0;
    for (const l of lineas) {
        const cantidad = Number(l.cantidad) || 0;
        const unidad = String(l.unidadMedida || '').toUpperCase();
        if (unidad in KG_POR_UNIDAD) kg += cantidad * KG_POR_UNIDAD[unidad];
        else if (Number(l.pesoGramos) > 0) kg += (cantidad * Number(l.pesoGramos)) / 1000;
    }
    return Math.round(kg * 1000) / 1000;
}

export function bultosSugeridos(lineas: Linea[]): number {
    let bultos = 0;
    for (const l of lineas) {
        const cantidad = Number(l.cantidad) || 0;
        if (cantidad <= 0) continue;
        bultos += esUnidadDePeso(l.unidadMedida) ? 1 : Math.ceil(cantidad);
    }
    return bultos;
}

/** El peso de la guía en su unidad (KGM o TNE). */
export const pesoEnUnidad = (kg: number, unidadPeso?: string) =>
    String(unidadPeso).toUpperCase() === 'TNE' ? Math.round(kg) / 1000 : kg;

/** Unidades que se pueden elegir para un bien de la guía (Catálogo 03 de SUNAT). */
export const UNIDADES_BIEN = [
    { codigo: 'NIU', nombre: 'Unidad' },
    { codigo: 'KGM', nombre: 'Kilogramo' },
    { codigo: 'TNE', nombre: 'Tonelada' },
    { codigo: 'GRM', nombre: 'Gramo' },
    { codigo: 'LTR', nombre: 'Litro' },
    { codigo: 'GLL', nombre: 'Galón' },
    { codigo: 'MTR', nombre: 'Metro' },
    { codigo: 'BX', nombre: 'Caja' },
    { codigo: 'BG', nombre: 'Bolsa' },
    { codigo: 'SA', nombre: 'Saco' },
    { codigo: 'PK', nombre: 'Paquete' },
    { codigo: 'DZN', nombre: 'Docena' },
    { codigo: 'ZZ', nombre: 'Servicio / otro' },
];

/**
 * El producto guarda su unidad como `{ codigo, nombre }`. La guía necesita el
 * código: antes se mandaba el nombre ("KILOGRAMO") y SUNAT no lo reconoce.
 */
export const codigoUnidad = (u: any): string => {
    const codigo = String(u?.codigo ?? '').trim().toUpperCase();
    return codigo || 'NIU';
};
