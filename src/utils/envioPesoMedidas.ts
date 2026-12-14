import { useAuthStore } from "@/zustand/auth";

/**
 * Perfil → "Peso y medidas en los envíos" (Empresa.envioPesoMedidas, opt-in):
 * los productos guardan "Datos para envío" y al coordinar un envío el peso,
 * las medidas y el tamaño de Shalom se completan solos. Apagado (lo normal),
 * los formularios quedan como antes: sin esa sección en el producto y sin los
 * campos de peso y medidas ni el paquete calculado en el envío por Shalom.
 */
export function esEnvioPesoMedidas(auth: any): boolean {
    return Boolean(auth?.empresa?.envioPesoMedidas);
}

export function useEnvioPesoMedidas(): boolean {
    const { auth } = useAuthStore();
    return esEnvioPesoMedidas(auth);
}
