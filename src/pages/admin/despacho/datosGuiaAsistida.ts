/**
 * Guía de Shalom hecha a mano, con ayuda: la parte que no toca la pantalla.
 *
 * 01-12: Shalom puso una verificación de seguridad en su web y dejó de aceptar
 * el ingreso automático; ese día ninguna guía salió desde el sistema. El
 * negocio la puede crear en pro.shalom.pe, pero buscando cada dato en la venta
 * y escribiéndolo a mano se equivoca de DNI, de agencia o de clave. Aquí se
 * arman los datos listos para copiar y se lee lo que devuelve Shalom.
 */

export const URL_SHALOM_PRO = 'https://pro.shalom.pe/';

export interface DatosParaGuiaAsistida {
    origen?: string | null;
    destino?: string | null;
    dni?: string | null;
    nombre?: string | null;
    celular?: string | null;
    tamano?: string | null;
    paquetes?: number | string | null;
    clave?: string | null;
}

export interface CampoAsistido {
    id: 'origen' | 'destino' | 'dni' | 'nombre' | 'celular' | 'tamano' | 'paquetes' | 'clave';
    etiqueta: string;
    valor: string;
    /** Por qué importa copiarlo tal cual. */
    nota?: string;
}

const limpio = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();

/** Los datos del envío en el orden en que los pide Shalom Pro. Los vacíos no salen. */
export function camposGuiaAsistida(d: DatosParaGuiaAsistida): CampoAsistido[] {
    let celular = limpio(d.celular).replace(/\D/g, '');
    if (celular.length === 11 && celular.startsWith('51')) celular = celular.slice(2);
    const paquetes = Number(d.paquetes) > 1 ? String(Number(d.paquetes)) : '';
    const campos: CampoAsistido[] = [
        { id: 'origen', etiqueta: 'Agencia de origen', valor: limpio(d.origen) },
        { id: 'destino', etiqueta: 'Agencia de destino', valor: limpio(d.destino) },
        { id: 'dni', etiqueta: 'Documento de quien recibe', valor: limpio(d.dni) },
        { id: 'nombre', etiqueta: 'Nombre de quien recibe', valor: limpio(d.nombre), nota: 'Shalom lo completa solo con el documento: úsalo para comprobar que es la misma persona.' },
        { id: 'celular', etiqueta: 'Celular de quien recibe', valor: celular },
        { id: 'tamano', etiqueta: 'Tamaño del paquete', valor: limpio(d.tamano) },
        { id: 'paquetes', etiqueta: 'Cantidad de paquetes', valor: paquetes },
        { id: 'clave', etiqueta: 'Clave de retiro', valor: limpio(d.clave), nota: 'Pon esta misma clave en Shalom: es la que le llega a tu cliente.' },
    ];
    return campos.filter((c) => c.valor);
}

/** Lo que falta para poder crear la guía a mano sin adivinar. */
export function faltanParaGuiaAsistida(d: DatosParaGuiaAsistida): string[] {
    const faltan: string[] = [];
    if (!limpio(d.destino)) faltan.push('la agencia de destino');
    if (!limpio(d.dni)) faltan.push('el documento de quien recibe');
    if (!limpio(d.celular)) faltan.push('el celular de quien recibe');
    return faltan;
}

export interface OrdenShalomLeida {
    nroOrden: string;
    claveOrden: string;
}

/**
 * Saca el N° de orden y el código de lo que se pegue: el ticket de Shalom
 * ("NRO. ORDEN: 105916126 CÓDIGO: WNWM"), el encabezado del rastreo
 * ("Orden #106096103 · clave JCH3") o los dos datos sueltos ("105916126 WNWM").
 * El código de Shalom son 4 letras o números; el N° de orden, de 6 a 12 dígitos.
 */
export function leerOrdenShalom(texto: string | null | undefined): OrdenShalomLeida {
    const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
    if (!t) return { nroOrden: '', claveOrden: '' };
    const orden =
        t.match(/(?:n(?:ro|°|º|úmero|umero)?\.?\s*(?:de\s+)?orden|orden)\s*[:#]?\s*#?\s*(\d{6,12})/i)?.[1] ??
        t.match(/(?<!\d)(\d{6,12})(?!\d)/)?.[1] ??
        '';
    const conEtiqueta = t.match(/(?:c[oó]digo|clave)\s*(?:de\s+orden)?\s*[:#]?\s*([A-Za-z0-9]{4})(?![A-Za-z0-9])/i)?.[1];
    // Sin etiqueta: la primera "palabra" de 4 letras o números que no sea parte del N° de orden.
    const suelto = t
        .replace(orden, ' ')
        .split(/[^A-Za-z0-9]+/)
        .find((p) => /^[A-Za-z0-9]{4}$/.test(p) && /[A-Za-z]/.test(p) && p === p.toUpperCase());
    return { nroOrden: orden, claveOrden: (conEtiqueta ?? suelto ?? '').toUpperCase() };
}

/** Lo que está mal en el N° de orden y el código, en palabras del negocio. Vacío = bien. */
export function erroresOrdenShalom(nroOrden: string | null | undefined, claveOrden: string | null | undefined): string[] {
    const nro = limpio(nroOrden);
    const cod = limpio(claveOrden);
    const errores: string[] = [];
    if (!nro) errores.push('Falta el N° de orden.');
    else if (!/^\d{6,12}$/.test(nro)) errores.push('El N° de orden de Shalom son solo números (de 6 a 12 dígitos).');
    if (!cod) errores.push('Falta el código de orden (4 letras o números): sin él no se puede rastrear.');
    else if (!/^[A-Za-z0-9]{4}$/.test(cod)) errores.push('El código de orden de Shalom tiene 4 letras o números.');
    return errores;
}

/**
 * Nombre del tamaño elegido; sin elegir, el que la cuenta usa por defecto (es
 * el que saldría al generar la guía desde aquí). No depende de la cotización,
 * que falla justo cuando Shalom no responde.
 */
export function nombreTamanoShalom(
    productos: { id: number; nombre: string; porDefecto?: boolean }[],
    elegido: number | string | null | undefined,
): string | null {
    const id = Number(elegido) || null;
    const p = id ? productos.find((x) => x.id === id) : productos.find((x) => x.porDefecto);
    return p?.nombre ?? null;
}
