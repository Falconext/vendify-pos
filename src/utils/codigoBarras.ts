import { esEan13Valido } from './ean13';
import { esCode128Imprimible, modulosCode128 } from './code128';

export type Simbologia = 'EAN13' | 'CODE128';

/**
 * Con qué código de barras se imprime la etiqueta de un producto: EAN-13 si su
 * código lo es, Code 128 para el resto (el código propio del negocio). `null`
 * solo cuando no tiene código o trae algo que un escáner no leería.
 */
export function simbologiaDeCodigo(codigo: string | null | undefined): Simbologia | null {
  const raw = String(codigo ?? '').trim();
  if (!raw) return null;
  if (esEan13Valido(raw)) return 'EAN13';
  return esCode128Imprimible(raw) ? 'CODE128' : null;
}

/** Módulos que ocupa el código impreso, sin las zonas mudas. */
export function modulosDeCodigo(codigo: string | null | undefined): number {
  const raw = String(codigo ?? '').trim();
  const s = simbologiaDeCodigo(raw);
  if (s === 'EAN13') return 95;
  return s === 'CODE128' ? modulosCode128(raw).length : 0;
}
