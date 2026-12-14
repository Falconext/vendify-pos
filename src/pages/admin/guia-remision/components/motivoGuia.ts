import { TRASLADO_TYPES } from '@/components/Select/trasladoTypes';

/**
 * Motivo tal como sale impreso. Antes todo lo que no era venta o compra salía
 * "OTROS" (un traslado entre sedes también). Con "Otros" (13) va la descripción
 * que recibe SUNAT, que se guarda en las observaciones.
 */
export function motivoImpreso(tipoTraslado?: string | null, observaciones?: string | null): string {
    const code = String(tipoTraslado ?? '').trim();
    const base = TRASLADO_TYPES.find((t) => t.id === code)?.value ?? 'VENTA';
    if (code !== '13') return base;
    const desc = String(observaciones ?? '').trim();
    return desc ? `${base}: ${desc}` : base;
}
