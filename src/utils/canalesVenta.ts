/**
 * Canal por el que llegó la venta. Opcional y distinto del medio de pago.
 * Los códigos son los del backend (`comprobante/canal-venta.ts`).
 */
export const CANALES_VENTA = [
    { codigo: 'WHATSAPP', nombre: 'WhatsApp', icono: 'mdi:whatsapp', color: '#25D366' },
    { codigo: 'TIKTOK', nombre: 'TikTok / Live', icono: 'ic:baseline-tiktok', color: '#111827' },
    { codigo: 'FACEBOOK', nombre: 'Facebook', icono: 'mdi:facebook', color: '#1877F2' },
    { codigo: 'INSTAGRAM', nombre: 'Instagram', icono: 'mdi:instagram', color: '#E1306C' },
    { codigo: 'WEB', nombre: 'Web / Tienda virtual', icono: 'solar:global-bold-duotone', color: '#0EA5E9' },
    { codigo: 'TIENDA_FISICA', nombre: 'Tienda física', icono: 'solar:shop-bold-duotone', color: '#F59E0B' },
    { codigo: 'LLAMADA', nombre: 'Llamada', icono: 'solar:phone-bold-duotone', color: '#6366F1' },
    { codigo: 'REFERIDO', nombre: 'Recomendación', icono: 'solar:users-group-rounded-bold-duotone', color: '#8B5CF6' },
    { codigo: 'RECOMPRA', nombre: 'Recompra', icono: 'solar:restart-bold-duotone', color: '#10B981' },
    { codigo: 'OTRO', nombre: 'Otro', icono: 'solar:menu-dots-bold', color: '#6B7280' },
] as const;

export const canalVentaInfo = (codigo?: string | null) =>
    CANALES_VENTA.find(c => c.codigo === String(codigo || '').toUpperCase()) || null;
