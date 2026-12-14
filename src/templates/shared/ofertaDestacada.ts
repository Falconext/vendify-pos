/**
 * Precio y cuenta regresiva de la "oferta de la semana" (Tecnología, Autopartes).
 *
 * Antes Tecnología, sin `precioOferta`, inventaba un 20% de descuento
 * (`precio * 0.8`) y lo llevaba al CARRITO; y ambas mostraban una oferta
 * vencida o un fin "dentro de 7 días" que se reiniciaba en cada visita.
 * Aquí todo sale de `getProductPricing` (oferta vigente y menor al precio
 * regular) y la cuenta solo existe con una fecha de fin real y futura.
 */
import { getProductPricing } from './pricing';

export interface OfertaDestacada {
  enOferta: boolean;
  /** Precio regular (tachado solo si `enOferta`). */
  precioNormal: number;
  /** Precio a mostrar y a llevar al carrito. */
  precioFinal: number;
  porcentajeDescuento: number;
  /** Fin real de la oferta (futuro); null = sin cuenta regresiva. */
  finOferta: Date | null;
}

const finDeDia = (valor: unknown): Date | null => {
  if (!valor) return null;
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  const raw = String(valor);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    return new Date(y, m - 1, d, 23, 59, 59, 999);
  }
  const f = new Date(raw);
  return Number.isNaN(f.getTime()) ? null : f;
};

export function ofertaDestacada(producto: any, ahora: Date = new Date()): OfertaDestacada {
  const p = getProductPricing(producto, ahora);
  const fin = p.enOferta ? finDeDia(producto?.fechaFinOferta) : null;
  return {
    enOferta: p.enOferta,
    precioNormal: p.precioRegular,
    precioFinal: p.precioFinal,
    porcentajeDescuento: p.porcentajeDescuento,
    finOferta: fin && fin.getTime() > ahora.getTime() ? fin : null,
  };
}

/** Producto listo para el carrito: cobra `precioFinal`, nunca un precio inventado. */
export function productoParaCarrito<T extends Record<string, any>>(producto: T, oferta: OfertaDestacada): T & { precioUnitario: number; precioOriginal: number } {
  return { ...producto, precioOriginal: oferta.precioNormal, precioUnitario: oferta.precioFinal };
}
