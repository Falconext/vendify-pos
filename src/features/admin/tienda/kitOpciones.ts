/**
 * Opciones del selector de productos del kit.
 *
 * Un producto con tallas/colores no entra al kit como tal: entra cada talla
 * (la variante es un producto real, con su stock y su costo). Si el kit llevara
 * el padre, descontaría un stock que nadie mira y costearía con el del padre.
 * Las variantes desactivadas no se ofrecen.
 */
const activa = (v: any) => String(v?.estado || 'ACTIVO').toUpperCase() === 'ACTIVO';

export const variantesActivas = (p: any): any[] =>
    Array.isArray(p?.variantes) ? p.variantes.filter(activa) : [];

export function opcionesDeKit(lista: any[]): any[] {
    const salida: any[] = [];
    for (const p of lista) {
        const tallas = variantesActivas(p);
        if (!tallas.length) {
            salida.push(p);
            continue;
        }
        for (const v of tallas) {
            salida.push({
                ...v,
                productoPadreId: p.id,
                imagenUrl: v.imagenUrl || p.imagenUrl || null,
                // La talla no trae marca propia: es la del modelo.
                marca: v.marca ?? p.marca ?? null,
            });
        }
    }
    return salida;
}

/** El producto (padre) tiene tallas/colores: en un kit hay que elegir una. */
export const requiereVariante = (p: any): boolean =>
    Boolean(p?.requiereVariante) || variantesActivas(p).length > 0;

/**
 * Cómo se ve un producto en el selector del kit: código, nombre, marca y
 * precio. Sin el código y la marca no se distinguían dos productos de igual
 * nombre, y buscar por código encontraba algo que la lista no mostraba.
 */
export function etiquetaProductoKit(p: any): string {
    const partes = [
        String(p?.codigo || '').trim(),
        String(p?.descripcion || '').toUpperCase(),
        String(p?.marca?.nombre || '').trim(),
    ].filter(Boolean);
    return `${partes.join(' · ')} - S/ ${Number(p?.precioUnitario || 0).toFixed(2)}`;
}

const sinTildes = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Marcas cuyo nombre contiene lo escrito (sin tildes ni mayúsculas). El
 * buscador de productos del servidor no siempre mira la marca: con esto el
 * selector del kit trae también los productos de esas marcas.
 */
export function marcasQueCoinciden(marcas: { id: number; nombre: string }[], texto: string, max = 5) {
    const t = sinTildes(texto);
    if (t.length < 2) return [];
    return marcas.filter((m) => sinTildes(String(m?.nombre || '')).includes(t)).slice(0, max);
}
