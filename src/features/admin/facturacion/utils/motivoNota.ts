/**
 * Cómo arma sus líneas cada motivo de nota de crédito (Catálogo 09) y débito
 * (Catálogo 10). Se decide por tipo + código, no por el id de la tabla: los
 * ids dependen del orden en que se cargaron los motivos y los nuevos (08-13)
 * no siguen ese orden.
 */
export interface MotivoNotaRef {
    id: number;
    tipo: 'CREDITO' | 'DEBITO' | string;
    codigo: string;
    descripcion?: string;
}

export const motivoPorId = (lista: MotivoNotaRef[] | undefined, id: unknown): MotivoNotaRef | undefined =>
    (lista || []).find((m) => Number(m.id) === Number(id));

const es = (m: MotivoNotaRef | undefined, tipo: string, codigos: string[]) =>
    !!m && m.tipo === tipo && codigos.includes(String(m.codigo));

/** Un monto suelto que el usuario escribe: descuento global (04) y otros conceptos (10). */
export const esMontoGlobalNC = (m?: MotivoNotaRef) => es(m, 'CREDITO', ['04', '10']);

/** Intereses por mora (01) y penalidades (03): la ND lleva un monto suelto. */
export const esMontoSueltoND = (m?: MotivoNotaRef) => es(m, 'DEBITO', ['01', '03']);

/** Corrección del monto pendiente y/o fechas de pago: nota en 0 con cronograma nuevo. */
export const esCorreccionCuotas = (m?: MotivoNotaRef) => es(m, 'CREDITO', ['13']);

/**
 * La línea que reemplaza a los productos de la factura cuando el motivo no
 * trabaja sobre ítems. null = se cargan los productos del comprobante.
 */
export function lineaDelMotivo(m?: MotivoNotaRef): string | null {
    if (es(m, 'CREDITO', ['04'])) return 'Descuento Global';
    if (es(m, 'CREDITO', ['10'])) return 'Otros conceptos';
    if (esCorreccionCuotas(m)) return 'Corrección del monto pendiente y/o fechas de pago';
    if (es(m, 'DEBITO', ['01'])) return 'Intereses por mora';
    if (es(m, 'DEBITO', ['03'])) return 'Penalidad';
    return null;
}
