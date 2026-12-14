import api from '../utils/apiClient';

// Guía de remisión "a un toque" desde un despacho por Shalom u Olva
// (backend: guia-remision/desde-despacho, gre-desde-despacho.ts).

const unwrap = (response: any) => response?.data?.data ?? response?.data;

export const mensajeErrorGuiaDespacho = (error: unknown, porDefecto: string): string => {
    const data = (error as any)?.response?.data;
    return data?.message || data?.error?.message || porDefecto;
};

export interface BorradorGuiaDespacho {
    courier: 'SHALOM' | 'OLVA';
    dto: {
        destinatarioTipoDoc: string;
        destinatarioNumDoc: string;
        destinatarioRazonSocial: string;
        transportistaRuc: string;
        transportistaRazonSocial: string;
        partidaDireccion: string;
        partidaUbigeo: string;
        llegadaDireccion: string;
        llegadaUbigeo: string;
        pesoTotal: number;
        numeroBultos: number;
        detalles: { descripcion: string; cantidad: number; unidadMedida: string }[];
    };
    faltantes: string[];
    existente: { id: number; serie: string; correlativo: number; estadoSunat: string } | null;
    siguiente: { serie: string; correlativo: number } | null;
}

export interface GuiaDespachoEmitida {
    guia: { id: number; serie: string; correlativo: number };
    sunat?: any;
    sunatError?: string;
}

export const guiaDespachoService = {
    borrador: async (comprobanteId: number): Promise<BorradorGuiaDespacho> =>
        unwrap(await api.get(`/guia-remision/desde-despacho/${comprobanteId}`)),
    emitir: async (comprobanteId: number, ajustes: { pesoTotal?: number; numeroBultos?: number } = {}): Promise<GuiaDespachoEmitida> =>
        unwrap(await api.post(`/guia-remision/desde-despacho/${comprobanteId}`, ajustes, { timeout: 120_000 })),
};

/** La casilla "también emitir la guía de remisión" se recuerda por empresa en este navegador. */
const clave = (empresaId?: number | null) => `GRE_CON_GUIA_COURIER:${empresaId ?? 0}`;
export const leerGreConGuia = (empresaId?: number | null): boolean => {
    try { return localStorage.getItem(clave(empresaId)) === '1'; } catch { return false; }
};
export const guardarGreConGuia = (empresaId: number | null | undefined, valor: boolean) => {
    try { localStorage.setItem(clave(empresaId), valor ? '1' : '0'); } catch { /* sin storage: solo esta vez */ }
};
