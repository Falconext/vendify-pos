/**
 * Datos "sociales" de la ficha de producto, solo si son REALES.
 *
 * Antes la ficha Falcon mostraba 5 estrellas y "(1 review)", "18 vendidos en
 * las últimas 24 horas", colores Verde/Beige/Blanco, etiquetas y un Lorem
 * ipsum por defecto. Estas funciones devuelven null / [] cuando el producto no
 * trae el dato, para que la plantilla oculte el bloque en vez de inventarlo.
 */

const numero = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export interface ResenasProducto {
  /** Promedio 0–5, redondeado a medio punto. */
  promedio: number;
  cantidad: number;
}

/** Reseñas reales del producto (cantidad > 0 y promedio válido); si no, null. */
export function resenasDelProducto(producto: any): ResenasProducto | null {
  // ratingCount/ratingAvg es lo que devuelve la API de la tienda (ver ProductCardMaye).
  const cantidad = Math.floor(numero(producto?.ratingCount ?? producto?.reviewsCount ?? producto?.totalReviews ?? producto?.numReviews ?? producto?.reviews));
  const promedio = numero(producto?.ratingAvg ?? producto?.ratingPromedio ?? producto?.rating ?? producto?.calificacion);
  if (cantidad <= 0 || promedio <= 0 || promedio > 5) return null;
  return { cantidad, promedio: Math.round(promedio * 2) / 2 };
}

/** Unidades vendidas reales; null si no hay dato o es 0. */
export function vendidosDelProducto(producto: any): number | null {
  const n = Math.floor(numero(producto?.vendidos));
  return n > 0 ? n : null;
}

const listaDeTextos = (v: unknown): string[] => {
  if (!Array.isArray(v)) return [];
  const vistos = new Set<string>();
  return v
    .map((x) => String(x ?? '').trim())
    .filter((x) => {
      const k = x.toLowerCase();
      if (!x || vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
};

/** Colores que el negocio cargó en el producto (sin vacíos ni repetidos). */
export const coloresDelProducto = (producto: any): string[] => listaDeTextos(producto?.colores);

/** Etiquetas que el negocio cargó en el producto. */
export const etiquetasDelProducto = (producto: any): string[] => listaDeTextos(producto?.tags);
