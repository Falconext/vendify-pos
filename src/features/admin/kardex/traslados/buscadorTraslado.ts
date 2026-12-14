/**
 * Piezas puras del traslado entre sedes: stock de la sede de origen y las
 * tallas/colores de un modelo.
 */

/** Stock del producto en la sede de origen (la fila de esa sede, o el global). */
export function stockEnSede(p: { stocks?: { sedeId: number; stock: number }[]; stock?: number }, sedeId?: number): number {
    const fila = sedeId ? p.stocks?.find((s) => s.sedeId === sedeId) : undefined;
    return Number(fila?.stock ?? p.stock ?? 0);
}

/**
 * Variantes activas de un modelo con tallas/colores. El stock del modelo es la
 * suma de estas y se recalcula con cada venta: un traslado sobre el modelo se
 * pierde (Mascootas, 06-12). Por eso se traslada la variante, nunca el modelo.
 */
export function variantesActivas<T extends { id?: number; estado?: string | null }>(p: { variantes?: T[] | null }): T[] {
    // En el orden en que se crearon (S, M, L…): el listado no garantiza ninguno.
    return (p?.variantes ?? [])
        .filter((v) => String(v?.estado || 'ACTIVO').toUpperCase() === 'ACTIVO')
        .sort((a, b) => Number(a.id ?? 0) - Number(b.id ?? 0));
}

/** "L", "Azul / M": lo que distingue a la variante dentro del modelo. */
export function nombreVariante(
    modelo: string,
    v: { descripcion?: string | null; valoresAtributos?: Record<string, unknown> | null },
): string {
    const valores = v?.valoresAtributos && typeof v.valoresAtributos === 'object'
        ? Object.values(v.valoresAtributos).map((x) => String(x ?? '').trim()).filter(Boolean)
        : [];
    if (valores.length > 0) return valores.join(' / ');
    const desc = String(v?.descripcion ?? '').trim();
    const resto = modelo && desc.startsWith(modelo) ? desc.slice(modelo.length) : desc;
    return resto.replace(/^[\s\-–—·:]+/, '').trim() || desc;
}

/** La variante como fila del traslado: hereda del modelo lo que no tiene propio. */
export function varianteComoProducto(modelo: any, v: any) {
    return {
        ...v,
        descripcion: v.descripcion || `${modelo.descripcion} - ${nombreVariante(modelo.descripcion, v)}`,
        imagenUrl: v.imagenUrl || modelo.imagenUrl,
        unidadMedida: v.unidadMedida ?? modelo.unidadMedida,
    };
}
