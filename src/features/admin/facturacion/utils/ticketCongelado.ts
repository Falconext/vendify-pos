import { useRef } from 'react';

/**
 * Devuelve `valor` tal como estaba en el render en que `activo` pasó a true, y
 * lo mantiene así hasta que vuelva a false.
 *
 * El ticket de emisión se armaba con el carrito en vivo: con la ventana de
 * "emitido" abierta, un escaneo o una cantidad tecleada cambiaban el papel sin
 * cambiar la venta. DEMENVER NV01-10268 se guardó con 2 adornos (S/3.00) y el
 * cliente se llevó un ticket de 11 (S/16.50).
 */
export function useCongeladoMientras<T>(activo: boolean, valor: T): T {
    const congelado = useRef<{ valor: T } | null>(null);
    if (!activo) {
        congelado.current = null;
        return valor;
    }
    if (!congelado.current) congelado.current = { valor };
    return congelado.current.valor;
}
