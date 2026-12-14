/**
 * Contacto y newsletter honestos para todas las plantillas.
 *
 * Varios formularios hacían `preventDefault(); setSent(true)`: el comprador veía
 * "¡Enviado!" y el mensaje se perdía. Ahora se arma el mensaje y se abre en el
 * WhatsApp de la tienda (o en el correo); si la tienda no tiene ninguno, el
 * formulario lo dice en vez de simular un envío.
 */
import { buildStorePurchaseWhatsappUrl } from '@/utils/storeWhatsapp';

export interface CanalContacto {
  /** URL wa.me con el texto, o null si la tienda no tiene WhatsApp. */
  wa: (mensaje: string) => string | null;
  hasWhatsapp: boolean;
  email: string | null;
}

export function canalContacto(tienda: any, diseno?: any): CanalContacto {
  const numero = tienda?.whatsappTienda ?? diseno?.whatsappTienda;
  const wa = (mensaje: string) => buildStorePurchaseWhatsappUrl(numero, mensaje);
  const email = String(tienda?.email || '').trim();
  return { wa, hasWhatsapp: Boolean(wa('Hola')), email: /\S+@\S+\.\S+/.test(email) ? email : null };
}

export const hayCanalContacto = (c: CanalContacto) => c.hasWhatsapp || !!c.email;

/** Aviso para el comprador cuando la tienda no tiene WhatsApp ni correo. */
export const SIN_CANAL_CONTACTO = 'Por ahora esta tienda no recibe mensajes por aquí. Escríbele por sus redes sociales.';

export interface CamposContacto {
  nombre?: string;
  email?: string;
  telefono?: string;
  asunto?: string;
  mensaje?: string;
}

const limpio = (v?: string) => String(v ?? '').trim();

export function cuerpoContacto(c: CamposContacto): string {
  const lineas = [
    limpio(c.nombre) ? `Hola, soy ${limpio(c.nombre)}.` : 'Hola.',
    limpio(c.asunto) ? `Motivo: ${limpio(c.asunto)}` : '',
    limpio(c.email) ? `Correo: ${limpio(c.email)}` : '',
    limpio(c.telefono) ? `Teléfono: ${limpio(c.telefono)}` : '',
  ].filter(Boolean);
  const msg = limpio(c.mensaje);
  return msg ? `${lineas.join('\n')}\n\n${msg}` : lineas.join('\n');
}

export function cuerpoNewsletter(email: string, nombreTienda?: string): string {
  const tienda = limpio(nombreTienda);
  return `Hola${tienda ? ` ${tienda}` : ''}, quiero recibir sus novedades y ofertas.\nMi correo: ${limpio(email)}`;
}

export const emailValido = (v?: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(limpio(v));

/** URL a abrir (WhatsApp primero, luego correo) o null si no hay canal. */
export function destinoContacto(canal: CanalContacto, cuerpo: string, asunto = 'Consulta desde la tienda'): string | null {
  const wa = canal.wa(cuerpo);
  if (wa) return wa;
  if (canal.email) return `mailto:${canal.email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  return null;
}

/** Abre el canal. Devuelve false si la tienda no tiene ninguno (no simular "enviado"). */
export function enviarContacto(canal: CanalContacto, cuerpo: string, asunto?: string): boolean {
  const url = destinoContacto(canal, cuerpo, asunto);
  if (!url) return false;
  if (url.startsWith('mailto:')) window.location.href = url;
  else window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

// ── Formularios no controlados de las plantillas ──────────────────────────────

export type ResultadoContacto = 'whatsapp' | 'correo' | 'sin-canal';

const pista = (el: Element) =>
  `${el.getAttribute('name') ?? ''} ${el.getAttribute('placeholder') ?? ''} ${el.getAttribute('aria-label') ?? ''} ${el.closest('label')?.textContent ?? ''}`.toLowerCase();

/**
 * Lee lo escrito en un formulario de contacto de plantilla (inputs sin `name`):
 * correo por tipo, teléfono/asunto por pista (name, placeholder o etiqueta),
 * el primer texto libre es el nombre y el textarea es el mensaje.
 */
export function leerFormularioContacto(form: HTMLFormElement): CamposContacto {
  const c: CamposContacto = {};
  const extras: string[] = [];
  for (const el of Array.from(form.querySelectorAll('input, textarea, select'))) {
    const v = limpio((el as HTMLInputElement).value);
    const tipo = (el.getAttribute('type') || '').toLowerCase();
    if (!v || ['hidden', 'submit', 'button', 'checkbox', 'radio'].includes(tipo)) continue;
    const p = pista(el);
    if (el.tagName === 'TEXTAREA') c.mensaje = c.mensaje ? `${c.mensaje}\n${v}` : v;
    else if (tipo === 'email' || /correo|e-?mail/.test(p)) c.email ??= v;
    else if (tipo === 'tel' || /tel[eé]f|celular|whats|m[oó]vil|fono/.test(p)) c.telefono ??= v;
    else if (el.tagName === 'SELECT' || /asunto|motivo|tema/.test(p)) c.asunto ??= v;
    else if (!c.nombre) c.nombre = v;
    else extras.push(v);
  }
  if (extras.length) c.mensaje = [c.mensaje, ...extras].filter(Boolean).join('\n');
  return c;
}

/** Envía el formulario por el canal real de la tienda. Nunca simula un "enviado". */
export function enviarFormularioContacto(form: HTMLFormElement, tienda: any, diseno?: any): ResultadoContacto {
  const canal = canalContacto(tienda, diseno);
  const campos = leerFormularioContacto(form);
  if (!enviarContacto(canal, cuerpoContacto(campos), campos.asunto || 'Consulta desde la tienda')) return 'sin-canal';
  return canal.hasWhatsapp ? 'whatsapp' : 'correo';
}

export function textoResultadoContacto(r: ResultadoContacto | null | undefined): string {
  if (r === 'whatsapp') return 'Listo: abrimos WhatsApp con tu mensaje. Solo falta que lo envíes desde ahí.';
  if (r === 'correo') return 'Listo: abrimos tu correo con el mensaje. Solo falta que lo envíes desde ahí.';
  if (r === 'sin-canal') return SIN_CANAL_CONTACTO;
  return '';
}

/** Newsletter: pide el alta por WhatsApp/correo. Devuelve el resultado para mostrarlo. */
export function suscribirNewsletter(form: HTMLFormElement, tienda: any, diseno?: any): ResultadoContacto | 'email-invalido' {
  const input = form.querySelector('input[type="email"], input') as HTMLInputElement | null;
  const email = limpio(input?.value);
  if (!emailValido(email)) return 'email-invalido';
  const canal = canalContacto(tienda, diseno);
  const nombre = tienda?.nombreComercial || tienda?.razonSocial || '';
  if (!enviarContacto(canal, cuerpoNewsletter(email, nombre), 'Quiero recibir novedades')) return 'sin-canal';
  if (input) input.value = '';
  return canal.hasWhatsapp ? 'whatsapp' : 'correo';
}

export function textoResultadoNewsletter(r: ResultadoContacto | 'email-invalido' | null | undefined): string {
  if (r === 'email-invalido') return 'Escribe un correo válido.';
  if (r === 'whatsapp' || r === 'correo') return '¡Gracias! Envía el mensaje que abrimos para confirmar tu suscripción.';
  if (r === 'sin-canal') return SIN_CANAL_CONTACTO;
  return '';
}
