/**
 * Textos de la página de seguimiento a partir de lo que devuelve el backend
 * (GET /public/store/track/:codigo → `entrega`, descuentos y total real).
 *
 * Antes las páginas decían "Entrega estimada 20-30 min" y "Delivery: Gratis"
 * en cualquier pedido, también en los de recojo, y el total era subtotal +
 * envío (sin el cupón ni las promociones). Acá nada se inventa: sin tiempo de
 * preparación configurado no se muestra un tiempo.
 */
import { formatoSoles } from '@/utils/moneda';

export type TipoEntregaSeguimiento = 'RECOJO' | 'DOMICILIO' | 'AGENCIA';
export type MotivoSinCosto = 'CUPON' | 'UMBRAL' | 'A_COORDINAR' | 'SIN_COSTO';

export interface EntregaSeguimiento {
    tipo: TipoEntregaSeguimiento;
    costo: number;
    motivoSinCosto: MotivoSinCosto | null;
    envioGratisDesde: number | null;
    tiempoPreparacionMin: number | null;
    recojo: { lugar: string | null; direccion: string | null; horario: string | null } | null;
    agencia: { courier: string | null; agencia: string | null; numeroOrden: string | null; tieneClave: boolean; estado: string | null } | null;
}

export interface FilaSeguimiento {
    etiqueta: string;
    valor: string;
}

export interface ResumenEntrega {
    tipo: TipoEntregaSeguimiento;
    titulo: string;
    icono: string;
    /** Datos de la entrega (dónde, horario, agencia…), solo los que existen. */
    filas: FilaSeguimiento[];
    /** "Preparación aprox. 30 min" o null si el negocio no configuró un tiempo. */
    preparacion: string | null;
    /** Costo de envío como se cobra; null en recojo. */
    costoEnvio: string | null;
}

const num = (v: unknown) => {
    const n = Number(v ?? 0);
    return Number.isFinite(n) ? n : 0;
};

/** El bloque `entrega` del backend; con un backend anterior se deduce lo mínimo. */
export function entregaDelPedido(pedido: any): EntregaSeguimiento {
    if (pedido?.entrega?.tipo) return pedido.entrega as EntregaSeguimiento;
    const esEnvio = pedido?.tipoEntrega === 'ENVIO';
    const costo = num(pedido?.costoEnvio);
    return {
        tipo: esEnvio ? (pedido?.envioCourier ? 'AGENCIA' : 'DOMICILIO') : 'RECOJO',
        costo,
        motivoSinCosto: esEnvio && costo <= 0 ? (pedido?.empresa?.envioACoordinar ? 'A_COORDINAR' : 'SIN_COSTO') : null,
        envioGratisDesde: null,
        tiempoPreparacionMin: null,
        recojo: esEnvio ? null : { lugar: pedido?.sede?.nombre ?? null, direccion: pedido?.sede?.direccion ?? pedido?.empresa?.direccionRecojo ?? null, horario: null },
        agencia: null,
    };
}

export function textoCostoEnvio(e: EntregaSeguimiento): string | null {
    if (e.tipo === 'RECOJO') return null;
    if (e.costo > 0) return formatoSoles(e.costo);
    switch (e.motivoSinCosto) {
        case 'CUPON': return 'Gratis (cupón)';
        case 'UMBRAL': return e.envioGratisDesde ? `Gratis (compra desde ${formatoSoles(e.envioGratisDesde)})` : 'Gratis';
        case 'A_COORDINAR': return 'A coordinar';
        default: return 'Gratis';
    }
}

const ESTADO_AGENCIA: Record<string, string> = {
    PREPARANDO: 'Preparando el envío',
    CONFIRMADO: 'Preparando el envío',
    EN_CAMINO: 'En camino a la agencia',
    EN_AGENCIA: 'Listo para recoger en la agencia',
    EN_DESTINO: 'Llegó a la agencia de destino',
    ENTREGADO: 'Recogido',
    DEVUELTO: 'Devuelto',
};

export function resumenEntrega(pedido: any, terminado = false): ResumenEntrega {
    const e = entregaDelPedido(pedido);
    const filas: FilaSeguimiento[] = [];
    const add = (etiqueta: string, valor: string | null | undefined) => {
        const v = String(valor ?? '').trim();
        if (v) filas.push({ etiqueta, valor: v });
    };
    if (e.tipo === 'RECOJO') {
        add('Recoges en', e.recojo?.lugar ?? null);
        add('Dirección', e.recojo?.direccion ?? null);
        add('Horario', e.recojo?.horario ?? null);
    } else if (e.tipo === 'AGENCIA') {
        add('Courier', e.agencia?.courier ?? null);
        add('Agencia', e.agencia?.agencia ?? null);
        add('N.º de orden', e.agencia?.numeroOrden ?? null);
        add('Estado del envío', e.agencia?.estado ? ESTADO_AGENCIA[e.agencia.estado] ?? null : null);
        if (e.agencia?.tieneClave) add('Clave de retiro', 'El negocio te la envía aparte');
    }
    const min = e.tiempoPreparacionMin;
    // En agencia el envío tarda días: los minutos de preparación no dicen cuándo llega.
    const preparacion = !terminado && min && e.tipo !== 'AGENCIA' ? `Preparación aprox. ${min} min` : null;
    return {
        tipo: e.tipo,
        titulo: e.tipo === 'RECOJO' ? 'Recojo en tienda' : e.tipo === 'AGENCIA' ? 'Envío por agencia' : 'Delivery a domicilio',
        icono: e.tipo === 'RECOJO' ? 'solar:shop-2-bold' : e.tipo === 'AGENCIA' ? 'solar:box-bold' : 'solar:delivery-bold',
        filas,
        preparacion,
        costoEnvio: textoCostoEnvio(e),
    };
}

/** Cupón y promociones del pedido, como filas negativas del resumen. */
export function descuentosDelPedido(pedido: any): FilaSeguimiento[] {
    const filas: FilaSeguimiento[] = [];
    const promos: any[] = Array.isArray(pedido?.promociones) ? pedido.promociones : [];
    if (promos.length) {
        for (const p of promos) {
            if (num(p?.descuento) > 0) filas.push({ etiqueta: String(p?.nombre || 'Promoción'), valor: `- ${formatoSoles(num(p.descuento))}` });
        }
    } else if (num(pedido?.descuentoPromociones) > 0) {
        filas.push({ etiqueta: 'Promociones', valor: `- ${formatoSoles(num(pedido.descuentoPromociones))}` });
    }
    if (num(pedido?.descuentoCupon) > 0) {
        filas.push({ etiqueta: pedido?.cuponCodigo ? `Cupón ${pedido.cuponCodigo}` : 'Cupón', valor: `- ${formatoSoles(num(pedido.descuentoCupon))}` });
    }
    return filas;
}

/** El total cobrado; con un backend sin total, subtotal − descuentos + envío. */
export function totalDelPedido(pedido: any): number {
    const total = num(pedido?.total);
    if (total > 0) return total;
    return Math.max(0, num(pedido?.subtotal) - num(pedido?.descuentoCupon) - num(pedido?.descuentoPromociones) + num(pedido?.costoEnvio));
}
