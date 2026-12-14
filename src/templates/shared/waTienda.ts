/**
 * WhatsApp de la tienda para las plantillas.
 *
 * Fuente única del número: `whatsappTienda` del payload público (o el reflejo en
 * `diseno.whatsappTienda`); `whatsapp` solo como respaldo. El `telefono` NO
 * cuenta: un fijo no es WhatsApp. Sin número usable devuelve `null` y el
 * consumidor oculta el botón/enlace — nunca se inventa un número.
 */
import { buildStorePurchaseWhatsappUrl, normalizeStoreWhatsapp } from '@/utils/storeWhatsapp';

/** Número wa.me (`51XXXXXXXXX`) de la tienda, o null si no tiene WhatsApp. */
export function numeroWhatsappTienda(tienda: any): string | null {
  const candidatos = [tienda?.whatsappTienda, tienda?.diseno?.whatsappTienda, tienda?.whatsapp];
  for (const c of candidatos) {
    const n = normalizeStoreWhatsapp(c);
    if (n) return n;
  }
  return null;
}

/** URL wa.me al WhatsApp de la tienda con el mensaje, o null si no tiene WhatsApp. */
export function waLinkTienda(tienda: any, message?: string): string | null {
  return buildStorePurchaseWhatsappUrl(numeroWhatsappTienda(tienda), message);
}

/** Abre el WhatsApp de la tienda en otra pestaña. Devuelve false si no hay número. */
export function abrirWhatsapp(url: string | null): boolean {
  if (!url) return false;
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

const RED_POR_ICONO: Record<string, string> = {
  'mdi:instagram': 'instagramUrl',
  'mdi:facebook': 'facebookUrl',
  'ic:baseline-tiktok': 'tiktokUrl',
  'mdi:youtube': 'youtubeUrl',
};

/**
 * Enlace de un ícono de redes del pie: WhatsApp de la tienda o la URL de la red
 * configurada. null si no hay (el ícono no se muestra; antes iban a "#").
 */
export function enlaceRedTienda(tienda: any, icono: string, mensajeWa?: string): string | null {
  if (icono === 'mdi:whatsapp' || icono === 'ic:baseline-whatsapp') return waLinkTienda(tienda, mensajeWa);
  const campo = RED_POR_ICONO[icono];
  const raw = String((campo && tienda?.[campo]) || '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return raw.includes('.') ? `https://${raw}` : null;
}
