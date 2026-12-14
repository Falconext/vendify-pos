import { useAuthStore } from "@/zustand/auth";

/**
 * Usuarios → "Inventario solo lectura" (PUNTO FERRETERO 19-11): la vendedora ve
 * el inventario pero no ajusta, traslada ni ingresa/saca stock. El backend lo
 * impide igual (restricciones-vendedor.ts); aquí solo se ocultan los botones.
 */
export function esInventarioSoloLectura(auth: any): boolean {
    return String(auth?.rol ?? "").toUpperCase() === "USUARIO_EMPRESA" && !!auth?.inventarioSoloLectura;
}

export function useInventarioSoloLectura(): boolean {
    const { auth } = useAuthStore();
    return esInventarioSoloLectura(auth);
}

export const AVISO_INVENTARIO_SOLO_LECTURA = "Tu usuario puede ver el inventario, pero no cambiar el stock.";
