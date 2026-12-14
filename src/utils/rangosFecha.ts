/**
 * Filtros rápidos de fecha en las listas de ventas (opción `filtrosFechaRapidos`).
 * Devuelven el mismo formato que usan los calendarios (AAAA-MM-DD) y cuentan
 * los días en hora de Lima, no en la del navegador.
 */
export type RangoRapido = 'hoy' | 'ayer' | 'semana' | 'mes';

export const RANGOS_RAPIDOS: { id: RangoRapido; label: string }[] = [
    { id: 'hoy', label: 'Hoy' },
    { id: 'ayer', label: 'Ayer' },
    { id: 'semana', label: 'Esta semana' },
    { id: 'mes', label: 'Este mes' },
];

const DIA = 86_400_000;

/** Fecha de hoy en Lima como AAAA-MM-DD. */
export function hoyLima(ahora: Date = new Date()): string {
    return ahora.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
}

const sumarDias = (iso: string, dias: number) =>
    new Date(Date.parse(`${iso}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);

export function rangoRapido(rango: RangoRapido, ahora: Date = new Date()): { inicio: string; fin: string } {
    const hoy = hoyLima(ahora);
    if (rango === 'hoy') return { inicio: hoy, fin: hoy };
    if (rango === 'ayer') {
        const ayer = sumarDias(hoy, -1);
        return { inicio: ayer, fin: ayer };
    }
    if (rango === 'semana') {
        // Semana de lunes a hoy.
        const diaSemana = new Date(`${hoy}T12:00:00Z`).getUTCDay(); // 0 = domingo
        const desdeLunes = (diaSemana + 6) % 7;
        return { inicio: sumarDias(hoy, -desdeLunes), fin: hoy };
    }
    return { inicio: `${hoy.slice(0, 8)}01`, fin: hoy };
}

/** Qué botón queda marcado con el rango actual (o null si no calza con ninguno). */
export function rangoActivo(inicio: string, fin: string, ahora: Date = new Date()): RangoRapido | null {
    for (const { id } of RANGOS_RAPIDOS) {
        const r = rangoRapido(id, ahora);
        if (r.inicio === inicio && r.fin === fin) return id;
    }
    return null;
}
