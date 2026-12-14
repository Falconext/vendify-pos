/**
 * Entrega a domicilio vs recojo en agencia: cómo se muestra el destino y cómo
 * se precarga la dirección de un cliente (PUNTO FERRETERO, 28-11).
 *
 * El formulario guarda la dirección de domicilio en `agenciaDestino` (ahí
 * vivía antes de que el envío tuviera distrito, provincia y referencia
 * propios); el backend la copia a `direccionDestino`. Para leer, este archivo
 * es el único que sabe en qué campo está cada cosa.
 */

export const ETIQUETA_TIPO_ENVIO: Record<'AGENCIA' | 'DOMICILIO', string> = {
    AGENCIA: 'Recojo en agencia',
    DOMICILIO: 'Entrega a domicilio',
};

/** Las dos opciones del selector "Tipo de envío", en el orden de siempre. */
export const TIPOS_ENVIO = [
    { value: 'AGENCIA', label: ETIQUETA_TIPO_ENVIO.AGENCIA, icon: 'solar:buildings-2-bold-duotone' },
    { value: 'DOMICILIO', label: ETIQUETA_TIPO_ENVIO.DOMICILIO, icon: 'solar:home-2-bold-duotone' },
] as const;

const texto = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim();

/** Vacío incluye el guion de una importación y la raya que pone el panel. */
const vacio = (v: unknown): boolean => ['', '-', '—'].includes(texto(v));

const comparable = (v: unknown): string =>
    texto(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

export const mismaDireccion = (a: unknown, b: unknown): boolean =>
    !vacio(a) && comparable(a) === comparable(b);

export interface DestinoDeEnvio {
    tipoEnvio?: string | null;
    agenciaDestino?: string | null;
    direccionDestino?: string | null;
    distrito?: string | null;
    provincia?: string | null;
    referencia?: string | null;
}

export interface DestinoParaMostrar {
    /** null = el envío no dice (despachos viejos o sin coordinar). */
    tipo: 'AGENCIA' | 'DOMICILIO' | null;
    /** "Domicilio" / "Agencia": corto, para chips y rótulos. */
    tipoCorto: string;
    /** La dirección de la casa o el nombre de la agencia. */
    principal: string;
    /** "Ate · Lima", solo a domicilio. */
    zona: string;
    /** Cómo llegar, solo a domicilio. */
    referencia: string;
}

/**
 * El destino listo para pintar. A domicilio: dirección + distrito/provincia +
 * referencia. En agencia: solo la agencia, como hasta ahora.
 */
export const destinoParaMostrar = (envio: DestinoDeEnvio | null | undefined): DestinoParaMostrar => {
    const tipo = envio?.tipoEnvio === 'DOMICILIO' ? 'DOMICILIO' : envio?.tipoEnvio === 'AGENCIA' ? 'AGENCIA' : null;
    const escrita = vacio(envio?.agenciaDestino) ? '' : texto(envio?.agenciaDestino);
    if (tipo !== 'DOMICILIO') {
        return { tipo, tipoCorto: tipo ? 'Agencia' : '', principal: escrita, zona: '', referencia: '' };
    }
    const distrito = vacio(envio?.distrito) ? '' : texto(envio?.distrito);
    const provincia = vacio(envio?.provincia) ? '' : texto(envio?.provincia);
    // El enlace que llena el cliente guarda "dirección - distrito": el distrito
    // ya sale en la zona, no se repite.
    const cola = ` - ${distrito}`;
    const sinDistrito = distrito && comparable(escrita).endsWith(comparable(cola))
        ? escrita.slice(0, -cola.length).trim()
        : escrita;
    return {
        tipo,
        tipoCorto: 'Domicilio',
        principal: sinDistrito || (vacio(envio?.direccionDestino) ? '' : texto(envio?.direccionDestino)),
        // "Lima · Lima" no agrega nada.
        zona: [distrito, comparable(provincia) === comparable(distrito) ? '' : provincia].filter(Boolean).join(' · '),
        referencia: vacio(envio?.referencia) ? '' : texto(envio?.referencia),
    };
};

/** Recorta una referencia larga para que no rompa un rótulo. */
export const referenciaCorta = (referencia: unknown, max = 90): string => {
    const t = texto(referencia);
    return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
};

/** Lo que responde `GET envio-despacho/cliente/:id/ultima-direccion`. */
export interface UltimaDireccion {
    origen: 'ENVIO_ANTERIOR' | 'CLIENTE' | null;
    direccion: string | null;
    distrito: string | null;
    distritoUbigeo: string | null;
    provincia: string | null;
    departamento: string | null;
    referencia: string | null;
    coordenadas: string | null;
    celularDest: string | null;
    nombreDestinatario: string | null;
}

/** Los campos del formulario de envío que toca la precarga de domicilio. */
export interface FormularioDomicilio {
    agenciaDestino?: string | null;
    distrito?: string | null;
    distritoUbigeo?: string | null;
    provincia?: string | null;
    departamento?: string | null;
    referencia?: string | null;
    coordenadas?: string | null;
    celularDest?: string | null;
    nombreDestinatario?: string | null;
}

export const AVISO_ORIGEN_DIRECCION: Record<'ENVIO_ANTERIOR' | 'CLIENTE', string> = {
    ENVIO_ANTERIOR: 'Dirección del último envío de este cliente',
    CLIENTE: 'Dirección de la ficha del cliente',
};

/**
 * Qué llenar en el formulario con la última dirección del cliente.
 *
 * - Solo campos vacíos: lo que el usuario escribió no se toca.
 * - `deLaFicha` es lo que ya se había traído solo de la ficha del cliente al
 *   abrir (ver `precargaEnvio.ts`): eso no lo escribió nadie, así que el
 *   último envío —que es a dónde de verdad le llegó— sí lo reemplaza.
 * - El distrito, la provincia, la referencia y las coordenadas son de UNA
 *   dirección: si en el formulario quedó otra, no se mezclan.
 */
export const precargaDomicilio = (
    ultima: UltimaDireccion | null | undefined,
    actual: FormularioDomicilio | null | undefined,
    deLaFicha: { agenciaDestino?: string | null; distrito?: string | null } = {},
): FormularioDomicilio => {
    if (!ultima?.origen || vacio(ultima.direccion)) return {};
    const libre = (valor: unknown, sugerido?: unknown) => vacio(valor) || mismaDireccion(valor, sugerido);
    const precarga: FormularioDomicilio = {};

    const direccionLibre = libre(actual?.agenciaDestino, deLaFicha.agenciaDestino);
    if (direccionLibre && !mismaDireccion(actual?.agenciaDestino, ultima.direccion)) {
        precarga.agenciaDestino = texto(ultima.direccion);
    }
    if (direccionLibre || mismaDireccion(actual?.agenciaDestino, ultima.direccion)) {
        const distritoLibre = libre(actual?.distrito, deLaFicha.distrito);
        if (distritoLibre && !vacio(ultima.distrito)) {
            if (!mismaDireccion(actual?.distrito, ultima.distrito)) precarga.distrito = texto(ultima.distrito);
            // El ubigeo, la provincia y el departamento van con el distrito.
            if (!vacio(ultima.distritoUbigeo)) precarga.distritoUbigeo = texto(ultima.distritoUbigeo);
            if (vacio(actual?.provincia) && !vacio(ultima.provincia)) precarga.provincia = texto(ultima.provincia);
            if (vacio(actual?.departamento) && !vacio(ultima.departamento)) precarga.departamento = texto(ultima.departamento);
        } else if (mismaDireccion(actual?.distrito, ultima.distrito)) {
            if (vacio(actual?.distritoUbigeo) && !vacio(ultima.distritoUbigeo)) precarga.distritoUbigeo = texto(ultima.distritoUbigeo);
            if (vacio(actual?.provincia) && !vacio(ultima.provincia)) precarga.provincia = texto(ultima.provincia);
            if (vacio(actual?.departamento) && !vacio(ultima.departamento)) precarga.departamento = texto(ultima.departamento);
        }
        if (vacio(actual?.referencia) && !vacio(ultima.referencia)) precarga.referencia = texto(ultima.referencia);
        if (vacio(actual?.coordenadas) && !vacio(ultima.coordenadas)) precarga.coordenadas = texto(ultima.coordenadas);
    }
    if (vacio(actual?.celularDest) && !vacio(ultima.celularDest)) precarga.celularDest = texto(ultima.celularDest);
    if (vacio(actual?.nombreDestinatario) && !vacio(ultima.nombreDestinatario)) {
        precarga.nombreDestinatario = texto(ultima.nombreDestinatario);
    }
    return precarga;
};

/**
 * El aviso discreto bajo la dirección: solo mientras lo que hay en el
 * formulario siga siendo lo que se trajo. Si el vendedor la cambia, se va.
 */
export const avisoOrigenDireccion = (
    ultima: UltimaDireccion | null | undefined,
    direccionActual: unknown,
): string =>
    ultima?.origen && mismaDireccion(direccionActual, ultima.direccion) ? AVISO_ORIGEN_DIRECCION[ultima.origen] : '';
