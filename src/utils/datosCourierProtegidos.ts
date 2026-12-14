import { useAuthStore } from "@/zustand/auth";

/**
 * Usuarios → "Datos de Shalom protegidos" (PUNTO FERRETERO 27-11): el asesor no
 * ve la clave de retiro ni cambia el número de orden, el código de orden o el
 * tipo de paquete de un envío. El backend lo impide igual
 * (datos-courier-protegidos.ts); aquí solo se oculta o se deja de solo lectura.
 */
export function esDatosCourierProtegidos(auth: any): boolean {
    return String(auth?.rol ?? "").toUpperCase() === "USUARIO_EMPRESA" && !!auth?.datosCourierProtegidos;
}

export function useDatosCourierProtegidos(): boolean {
    const { auth } = useAuthStore();
    return esDatosCourierProtegidos(auth);
}

export const AVISO_DATOS_COURIER_PROTEGIDOS = "Estos datos los maneja el administrador.";
