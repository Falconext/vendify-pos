/**
 * Umbral REAL de envío gratis (Configuración → envioGratisDesdeSoles).
 *
 * Varias plantillas prometían "envío gratis desde S/80 / S/250 / S/500" fijo,
 * sin importar lo que configuró el negocio. 0 = sin umbral → no se promete nada.
 */
import { useEffect, useState } from 'react';
import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4001/api';
const cache = new Map<string, Promise<number>>();

export function umbralEnvioGratis(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Texto del aviso, o null si no hay umbral configurado. */
export function textoEnvioGratis(umbral: number, money: (n: number) => string): string | null {
  return umbral > 0 ? `Envío gratis desde ${money(umbral)}` : null;
}

/** Lo que falta para el envío gratis (0 si ya llegó); null si no hay umbral. */
export function faltaEnvioGratis(umbral: number, subtotal: number): number | null {
  if (!(umbral > 0)) return null;
  return Math.max(0, Math.round((umbral - (Number(subtotal) || 0)) * 100) / 100);
}

/**
 * Hook: usa el valor ya cargado si la plantilla lo tiene (tienda/configPago) y
 * si no, lo pide a /shipping-config una vez por sesión.
 */
export function useEnvioGratisDesde(slug: string | undefined, conocido?: unknown): number {
  const dado = conocido === undefined || conocido === null ? null : umbralEnvioGratis(conocido);
  const [n, setN] = useState(dado ?? 0);
  useEffect(() => {
    if (dado !== null) { setN(dado); return; }
    if (!slug || slug === 'preview') { setN(0); return; }
    if (!cache.has(slug)) {
      cache.set(slug, axios.get(`${BASE_URL}/public/store/${slug}/shipping-config`)
        .then((r) => umbralEnvioGratis((r.data?.data || r.data)?.envioGratisDesdeSoles))
        .catch(() => { cache.delete(slug); return 0; }));
    }
    let vivo = true;
    cache.get(slug)!.then((v) => { if (vivo) setN(v); });
    return () => { vivo = false; };
  }, [slug, dado]);
  return n;
}
