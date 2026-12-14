/**
 * Editar una cotización la REEMPLAZA: mismo número, cliente y productos nuevos.
 * SITEMIM (11-12): COT2-165 era de Mexichem; al día siguiente se armó sobre ella
 * la de Textil Santa Clara y la de Mexichem desapareció, con el mismo número.
 * Si al guardar el cliente ya no es el de la cotización, se pregunta antes.
 */

export type CotizacionEnEdicion = {
    id: number;
    numero: string;
    clienteId: number | null;
    clienteNombre: string;
};

export function resumenCotizacionEnEdicion(id: number, data: any): CotizacionEnEdicion {
    const serie = String(data?.serie ?? '');
    const correlativo = data?.correlativo != null ? String(data.correlativo) : '';
    const clienteId = Number(data?.cliente?.id);
    return {
        id: Number(id),
        numero: serie && correlativo ? `${serie}-${correlativo}` : '',
        clienteId: Number.isFinite(clienteId) && clienteId > 0 ? clienteId : null,
        clienteNombre: String(data?.cliente?.nombre ?? '').trim(),
    };
}

/** ¿El cliente elegido ahora no es el de la cotización que se está editando? */
export function cambiaElCliente(cot: CotizacionEnEdicion | null, clienteIdActual: unknown): boolean {
    if (!cot) return false;
    const actual = Number(clienteIdActual);
    const hayActual = Number.isFinite(actual) && actual > 0;
    if (cot.clienteId == null) return hayActual;
    return !hayActual || actual !== cot.clienteId;
}
