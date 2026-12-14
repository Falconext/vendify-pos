/**
 * Buscar al destinatario entre los clientes registrados (YARTEC 26-11): antes
 * había que tener a mano el RUC de cada cliente para hacer la guía.
 */

export interface ClienteBuscado {
    id: number;
    nombre: string;
    alias?: string | null;
    nroDoc: string;
    direccion?: string | null;
    ubigeo?: string | null;
    tipoDocumento?: { codigo?: string | null } | null;
}

/** Tipos de documento que acepta la guía (Catálogo 06). */
const TIPOS_GUIA = ['6', '1', '4', '7'];

export function tipoDocGuia(c: Pick<ClienteBuscado, 'nroDoc' | 'tipoDocumento'>): string {
    const codigo = String(c.tipoDocumento?.codigo ?? '').trim();
    if (TIPOS_GUIA.includes(codigo)) return codigo;
    const doc = String(c.nroDoc ?? '').trim();
    if (/^\d{11}$/.test(doc)) return '6';
    if (/^\d{8}$/.test(doc)) return '1';
    return '6';
}

/** "CLIENTES VARIOS" y similares no sirven como destinatario de una guía. */
export function sirveComoDestinatario(c: Pick<ClienteBuscado, 'nroDoc' | 'nombre'>): boolean {
    const doc = String(c.nroDoc ?? '').trim();
    if (/^CLIENTES?\s+VARIOS\b/i.test(String(c.nombre ?? '').trim())) return false;
    return doc.length >= 8 && !/^0+$/.test(doc) && !/^10{7}$/.test(doc);
}

/**
 * Lo que se llena al elegir el cliente. La dirección del cliente pasa a la
 * llegada solo si es una venta: en una compra el cliente es el proveedor y la
 * llegada es tu almacén.
 */
export function datosDestinatario(c: ClienteBuscado, opts: { conLlegada: boolean }) {
    const datos: Record<string, any> = {
        clienteId: c.id,
        destinatarioTipoDoc: tipoDocGuia(c),
        destinatarioNumDoc: String(c.nroDoc ?? '').trim(),
        destinatarioRazonSocial: String(c.nombre ?? '').trim(),
    };
    const direccion = String(c.direccion ?? '').trim();
    if (opts.conLlegada && direccion) {
        datos.llegadaDireccion = direccion;
        if (c.ubigeo) datos.llegadaUbigeo = c.ubigeo;
    }
    return datos;
}

/** Desde cuántos caracteres buscar: un RUC o nombre a medias ya filtra bien. */
export const MIN_BUSQUEDA_CLIENTE = 2;
