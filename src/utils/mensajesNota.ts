/**
 * Botones de WhatsApp en la nota (opción `whatsappBotonesNota`): pedir reseña y
 * avisar "pedido recibido" o "pedido enviado". Cada empresa puede cambiar los
 * textos en Perfil; vacío, sale el texto por defecto.
 */
export type TipoMensajeNota = 'resena' | 'recibido' | 'enviado';

export const MENSAJES_NOTA_POR_DEFECTO: Record<TipoMensajeNota, string> = {
    resena: 'Hola {cliente}, gracias por tu compra en {negocio}. ¿Nos ayudas con una reseña? Nos toma un minuto y nos ayuda mucho: {resena}',
    recibido: 'Hola {cliente}, recibimos tu pedido {documento} por {total}. Ya lo estamos preparando y te avisamos cuando salga. Gracias por comprar en {negocio}.',
    enviado: 'Hola {cliente}, tu pedido {documento} ya fue enviado. Gracias por comprar en {negocio}.',
};

export const CAMPO_MENSAJE_NOTA: Record<TipoMensajeNota, 'mensajeResena' | 'mensajePedidoRecibido' | 'mensajePedidoEnviado'> = {
    resena: 'mensajeResena',
    recibido: 'mensajePedidoRecibido',
    enviado: 'mensajePedidoEnviado',
};

export interface DatosMensajeNota {
    cliente?: string | null;
    documento?: string | null;
    total?: string | null;
    resena?: string | null;
    negocio?: string | null;
}

/**
 * Nombre para el saludo, igual que la app: "SALCEDO PATRICIO, KARLA NAOMI" →
 * "Karla"; "Clientes varios" o una razón social no se saludan por nombre.
 */
export function nombreDePila(nombre?: string | null): string {
    const t = String(nombre ?? '').trim();
    if (!t || /^clientes? varios$/i.test(t) || /\b(S\.?A\.?C?|E\.?I\.?R\.?L|S\.?R\.?L)\.?$/i.test(t)) return '';
    const parte = t.includes(',') ? t.split(',')[1] : t;
    const primero = parte.trim().split(/\s+/)[0] ?? '';
    return primero ? primero.charAt(0).toUpperCase() + primero.slice(1).toLowerCase() : '';
}

export function llenarMensajeNota(plantilla: string, datos: DatosMensajeNota): string {
    const valores: DatosMensajeNota = { ...datos, cliente: nombreDePila(datos.cliente) };
    return plantilla
        .replace(/\{(cliente|documento|total|resena|negocio)\}/g, (_, k: keyof DatosMensajeNota) => String(valores[k] ?? '').trim())
        .replace(/Hola\s+,/g, 'Hola,')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/ ([,.])/g, '$1')
        .trim();
}

export function plantillaMensajeNota(empresa: any, tipo: TipoMensajeNota): string {
    const propia = String(empresa?.[CAMPO_MENSAJE_NOTA[tipo]] ?? '').trim();
    return propia || MENSAJES_NOTA_POR_DEFECTO[tipo];
}

/** Celular peruano para wa.me: 9 dígitos → 51 + número. Inválido → null. */
export function celularParaWhatsapp(valor: unknown): string | null {
    let d = String(valor ?? '').replace(/\D/g, '');
    if (d.startsWith('0051')) d = d.slice(2);
    if (d.length === 9 && d.startsWith('9')) return `51${d}`;
    if (d.length === 11 && d.startsWith('519')) return d;
    return null;
}

export function linkWhatsappNota(celular: unknown, texto: string): string | null {
    const num = celularParaWhatsapp(celular);
    return num ? `https://wa.me/${num}?text=${encodeURIComponent(texto)}` : null;
}
