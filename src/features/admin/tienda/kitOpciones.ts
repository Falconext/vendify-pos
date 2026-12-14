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
            });
        }
    }
    return salida;
}

/** El producto (padre) tiene tallas/colores: en un kit hay que elegir una. */
export const requiereVariante = (p: any): boolean =>
    Boolean(p?.requiereVariante) || variantesActivas(p).length > 0;
