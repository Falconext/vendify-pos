/**
 * Lo que el POS necesita para avisar que está EDITANDO una nota y no haciendo
 * una venta nueva. DEMENVER NV01-13043 (03-12): la nota de las 11:00 tenía una
 * pistola de S/ 2.90; a las 11:51 se vendió una pijama sobre ella, el sistema
 * cobró solo la diferencia, dio S/ 2.90 de más de vuelto y la pistola volvió al
 * stock. Nadie en la caja se dio cuenta de que estaba editando.
 */

export type LineaResumen = { descripcion: string; cantidad: number; total: number };

export type NotaEnEdicion = {
    id: number;
    numero: string;
    fechaEmision: string | null;
    total: number;
    lineas: LineaResumen[];
};

const n = (v: unknown) => {
    const x = Number(v);
    return Number.isFinite(x) ? x : 0;
};
const r2 = (x: number) => Math.round(x * 100 + Number.EPSILON) / 100;

/** Resumen de la nota tal como está guardada, para llevarlo al POS al editarla. */
export function resumenNotaEnEdicion(item: any): NotaEnEdicion {
    const serie = String(item?.serie ?? '');
    const correlativo = item?.correlativo != null ? String(item.correlativo) : '';
    return {
        id: Number(item?.id),
        numero: [serie, correlativo].filter(Boolean).join('-'),
        fechaEmision: item?.fechaEmision ?? null,
        total: r2(n(item?.mtoImpVenta)),
        lineas: (item?.detalles || []).map((d: any) => ({
            descripcion: String(d?.descripcion ?? d?.producto?.descripcion ?? ''),
            cantidad: n(d?.cantidad),
            total: r2(n(d?.cantidad) * n(d?.mtoPrecioUnitario)),
        })),
    };
}

/** Las líneas del carrito del POS, en el mismo formato. */
export function lineasDelCarrito(productos: any[]): LineaResumen[] {
    return (productos || []).map((p: any) => ({
        descripcion: String(p?.descripcion ?? ''),
        cantidad: n(p?.cantidad),
        total: r2(n(p?.total)),
    }));
}

const clave = (l: LineaResumen) => `${l.descripcion.trim().toUpperCase()}|${l.cantidad}|${l.total.toFixed(2)}`;

/**
 * Qué se quita y qué se agrega respecto de la nota original. Dos listas iguales
 * (mismo producto, cantidad e importe) dan las dos vacías.
 */
export function cambiosDeLaNota(antes: LineaResumen[], ahora: LineaResumen[]) {
    const pendientes = [...ahora];
    const quitados: LineaResumen[] = [];
    for (const a of antes) {
        const i = pendientes.findIndex((p) => clave(p) === clave(a));
        if (i >= 0) pendientes.splice(i, 1);
        else quitados.push(a);
    }
    return { quitados, agregados: pendientes };
}

/** "03/12/2026 11:00" en la hora de Lima. */
export function fechaCorta(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).replace(',', '');
}
