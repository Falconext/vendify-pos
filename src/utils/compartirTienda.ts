/**
 * Compartir una página de la tienda (ficha de producto, etc.).
 *
 * - `urlParaCompartir` limpia la URL actual: quita la query de la vista previa
 *   de plantilla (`previewPlantilla`, `previewOrigen`) y el `#`, para no
 *   compartir enlaces del editor.
 * - `enlacesCompartir` arma los enlaces reales de WhatsApp, Facebook y X.
 * - `compartirOCopiar` usa el menú nativo del teléfono (`navigator.share`) y,
 *   si no existe, copia el enlace al portapapeles.
 */

const PARAMS_DE_VISTA_PREVIA = ['previewPlantilla', 'previewOrigen'];

export function urlParaCompartir(href: string): string {
  try {
    const url = new URL(href);
    PARAMS_DE_VISTA_PREVIA.forEach((p) => url.searchParams.delete(p));
    url.hash = '';
    return url.toString();
  } catch {
    return href;
  }
}

export interface EnlacesCompartir {
  whatsapp: string;
  facebook: string;
  x: string;
}

export function enlacesCompartir(url: string, texto?: string): EnlacesCompartir {
  const titulo = String(texto || '').trim();
  const u = encodeURIComponent(url);
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(titulo ? `${titulo} ${url}` : url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    x: `https://twitter.com/intent/tweet?url=${u}${titulo ? `&text=${encodeURIComponent(titulo)}` : ''}`,
  };
}

export type ResultadoCompartir = 'compartido' | 'copiado' | 'cancelado' | 'error';

interface NavegadorCompartir {
  share?: (datos: { title?: string; text?: string; url?: string }) => Promise<void>;
  clipboard?: { writeText: (texto: string) => Promise<void> };
}

export async function compartirOCopiar(
  datos: { url: string; titulo?: string },
  nav: NavegadorCompartir | undefined = typeof navigator !== 'undefined' ? navigator : undefined,
): Promise<ResultadoCompartir> {
  if (nav?.share) {
    try {
      await nav.share({ title: datos.titulo, url: datos.url });
      return 'compartido';
    } catch (e) {
      // El comprador cerró el menú: no es un error.
      if ((e as { name?: string })?.name === 'AbortError') return 'cancelado';
      // Otros fallos (p. ej. sin permiso en un iframe): se intenta copiar.
    }
  }
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(datos.url);
      return 'copiado';
    } catch {
      return 'error';
    }
  }
  return 'error';
}
