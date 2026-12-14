import { useAuthStore } from "@/zustand/auth";

/**
 * Usuarios → "No cambia el estado del despacho" (PUNTO FERRETERO 04-12): la
 * vendedora ve el estado del envío pero no lo pasa a En camino, Entregado,
 * Devuelto… El backend lo impide igual (estado-despacho-bloqueado.ts); aquí
 * solo se muestra de solo lectura.
 */
export function esEstadoDespachoBloqueado(auth: any): boolean {
    return String(auth?.rol ?? "").toUpperCase() === "USUARIO_EMPRESA" && !!auth?.bloquearEstadoDespacho;
}

export function useEstadoDespachoBloqueado(): boolean {
    return useAuthStore((s: any) => esEstadoDespachoBloqueado(s.auth));
}

export const AVISO_ESTADO_DESPACHO_BLOQUEADO = "El estado lo cambia el administrador o el encargado de despacho.";
