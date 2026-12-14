import { useAuthStore } from "@/zustand/auth";

/**
 * Perfil → "Ventas y cobranza". Opciones por empresa, todas apagadas por
 * defecto: sin prenderlas, las pantallas quedan como antes.
 */
export const OPCIONES_VENTA = [
    'notaCobranzaDetalle',
    'adelantoConVoucher',
    'agenciasPropiasActivo',
    'productoDatosLogisticosPos',
    'whatsappBotonesNota',
    'filtrosFechaRapidos',
    // El almacén sube las fotos del paquete; la vendedora las ve y recibe aviso.
    'fotosDespachoObligatorias',
    // Nota de pedido o de venta al crédito sin fecha de vencimiento.
    'creditoNotasSinVencimiento',
] as const;

export type OpcionVenta = (typeof OPCIONES_VENTA)[number];

export function tieneOpcionVenta(auth: any, opcion: OpcionVenta): boolean {
    return Boolean(auth?.empresa?.[opcion]);
}

export function useOpcionVenta(opcion: OpcionVenta): boolean {
    const { auth } = useAuthStore();
    return tieneOpcionVenta(auth, opcion);
}

/**
 * ¿Esta venta al crédito puede ir sin fecha de vencimiento? Solo la nota de
 * pedido y la nota de venta, y solo con la opción prendida: la boleta y la
 * factura siguen pidiéndola (en la factura la exige SUNAT).
 */
export function creditoSinVencimientoPermitido(auth: any, tipoDoc: unknown): boolean {
    const t = String(tipoDoc ?? '').toUpperCase();
    return tieneOpcionVenta(auth, 'creditoNotasSinVencimiento') && (t === 'NP' || t === 'NV');
}
