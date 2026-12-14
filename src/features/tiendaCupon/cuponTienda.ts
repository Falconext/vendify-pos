/**
 * Cupón de descuento en el checkout de la tienda (lógica sin React).
 *
 * El descuento lo calcula SIEMPRE el servidor (`POST /public/store/:slug/
 * cupon/validar`) con sus precios; aquí solo se arma la consulta, se lee la
 * respuesta y se suman los totales que ve el comprador. Al crear el pedido el
 * servidor lo vuelve a validar: si ya no sirve responde 400 con
 * `error: 'CuponNoValido'` y el checkout lo quita y avisa.
 */
import { formatoSoles } from '@/utils/moneda';

export type TipoCuponTienda = 'PORCENTAJE' | 'MONTO_FIJO' | 'ENVIO_GRATIS';

export interface CuponAplicadoTienda {
    codigo: string;
    tipo: TipoCuponTienda;
    /** Descuento sobre los productos, en soles (0 en envío gratis). */
    descuento: number;
    envioGratis: boolean;
    subtotalElegible: number;
}

export interface ItemCarritoCupon {
    productoId?: number;
    id?: number | string;
    cantidad: number;
    varianteId?: number;
    presentacionCodigo?: string;
}

export interface ItemValidarCupon {
    productoId: number;
    cantidad: number;
    varianteId?: number;
    presentacionCodigo?: string;
}

export const MENSAJE_ERROR_RED_CUPON = 'No pudimos validar el cupón. Intenta de nuevo.';

/** Igual que el servidor: mayúsculas y sin espacios. */
export function normalizarCodigoCupon(codigo: unknown): string {
    if (typeof codigo !== 'string') return '';
    return codigo.normalize('NFKC').replace(/\s+/g, '').toUpperCase();
}

/** Líneas del carrito como las espera el servidor (mismo formato que el pedido). */
export function itemsParaCupon(carrito: ItemCarritoCupon[]): ItemValidarCupon[] {
    return carrito
        .map((item) => ({
            productoId: Number(item.productoId || item.id),
            cantidad: Number(item.cantidad),
            ...(item.varianteId ? { varianteId: Number(item.varianteId) } : {}),
            ...(item.presentacionCodigo ? { presentacionCodigo: String(item.presentacionCodigo) } : {}),
        }))
        .filter((i) => Number.isFinite(i.productoId) && i.productoId > 0 && i.cantidad > 0);
}

/** Huella del carrito: si cambia con un cupón puesto, hay que revalidarlo. */
export function firmaCarritoCupon(items: ItemValidarCupon[]): string {
    return items
        .map((i) => `${i.productoId}:${i.varianteId ?? ''}:${i.presentacionCodigo ?? ''}:${i.cantidad}`)
        .sort()
        .join('|');
}

/** Celular solo si ya parece uno: con 6+ dígitos el servidor mira los usos del cliente. */
export function celularParaCupon(celular: unknown): string | undefined {
    const digitos = String(celular ?? '').replace(/\D/g, '');
    return digitos.length >= 6 ? digitos : undefined;
}

const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

export type ResultadoValidacionCupon =
    | { ok: true; cupon: CuponAplicadoTienda }
    | { ok: false; mensaje: string };

/** Lee la respuesta de validar (con o sin el envoltorio `{ code, data }`). */
export function interpretarRespuestaCupon(respuesta: unknown): ResultadoValidacionCupon {
    const raw = (respuesta as { data?: unknown } | null)?.data ?? respuesta;
    const r = (raw ?? {}) as Record<string, unknown>;
    if (r.valido !== true) {
        const motivo = typeof r.motivo === 'string' && r.motivo.trim() ? r.motivo : 'Cupón no válido';
        return { ok: false, mensaje: motivo };
    }
    const tipo = r.tipo as TipoCuponTienda;
    return {
        ok: true,
        cupon: {
            codigo: String(r.codigo ?? ''),
            tipo: tipo === 'MONTO_FIJO' || tipo === 'ENVIO_GRATIS' ? tipo : 'PORCENTAJE',
            descuento: Math.max(0, num(r.descuento)),
            envioGratis: r.envioGratis === true,
            subtotalElegible: num(r.subtotalElegible),
        },
    };
}

/** Mensaje de un error HTTP al validar (429 del límite, 400 del DTO, red caída). */
export function mensajeErrorCupon(error: unknown): string {
    const resp = (error as { response?: { status?: number; data?: { message?: unknown } } })?.response;
    const msg = resp?.data?.message;
    const texto = Array.isArray(msg) ? msg.join(', ') : typeof msg === 'string' ? msg : '';
    if (resp?.status && resp.status < 500 && texto) return texto;
    return MENSAJE_ERROR_RED_CUPON;
}

/** El 400 de crear pedido es por el cupón (el checkout lo quita en vez de un alert). */
export function esErrorDeCupon(error: unknown): boolean {
    const data = (error as { response?: { status?: number; data?: { error?: unknown } } })?.response;
    return data?.status === 400 && data?.data?.error === 'CuponNoValido';
}

/** Totales que ve el comprador: los mismos que calcula el pedido en el servidor. */
export function totalesConCupon(subtotal: number, costoEnvio: number, cupon: CuponAplicadoTienda | null) {
    const descuento = cupon ? Math.min(Math.max(cupon.descuento, 0), Math.max(subtotal, 0)) : 0;
    const envio = cupon?.envioGratis ? 0 : costoEnvio;
    return {
        descuento: Math.round(descuento * 100) / 100,
        costoEnvio: envio,
        total: Math.max(subtotal - descuento, 0) + envio,
    };
}

/** "−S/ 10.00" o "Envío gratis" para la línea del resumen. */
export function montoLineaCupon(cupon: CuponAplicadoTienda): string {
    if (cupon.envioGratis && !(cupon.descuento > 0)) return 'Envío gratis';
    return `−${formatoSoles(cupon.descuento)}`;
}

/** Texto corto del beneficio: "10 % de descuento", "S/ 15.00 de descuento"… */
export function beneficioCupon(cupon: CuponAplicadoTienda): string {
    if (cupon.tipo === 'ENVIO_GRATIS') return 'Envío gratis en tu pedido';
    return `Ahorras ${formatoSoles(cupon.descuento)}`;
}
