/**
 * DEMENVER NV01-10268: se guardó con 2 adornos (S/3.00) y el ticket salió con
 * 11 (S/16.50) porque se armaba con el carrito en vivo después de emitir.
 */
import { renderHook } from '@testing-library/react';
import { useCongeladoMientras } from '../ticketCongelado';

const venta = (cantidad: number) => ({ productsInvoice: [{ descripcion: 'ADORNO NAVIDEÑO', cantidad, precioUnitario: 1.5 }], total: cantidad * 1.5 });

it('con la ventana de emitido abierta el ticket no cambia aunque cambie el carrito', () => {
    const { result, rerender } = renderHook(({ abierto, valor }) => useCongeladoMientras(abierto, valor), {
        initialProps: { abierto: false, valor: venta(2) },
    });
    rerender({ abierto: true, valor: venta(2) });   // se pulsa EMITIR
    rerender({ abierto: true, valor: venta(11) });  // escanean 9 más con la ventana abierta
    expect(result.current.total).toBe(3);
    expect(result.current.productsInvoice[0].cantidad).toBe(2);
});

it('al cerrar la ventana vuelve a seguir el carrito, y la siguiente emisión se congela de nuevo', () => {
    const { result, rerender } = renderHook(({ abierto, valor }) => useCongeladoMientras(abierto, valor), {
        initialProps: { abierto: true, valor: venta(2) },
    });
    rerender({ abierto: false, valor: venta(5) });
    expect(result.current.total).toBe(7.5);
    rerender({ abierto: true, valor: venta(4) });
    rerender({ abierto: true, valor: venta(9) });
    expect(result.current.total).toBe(6);
});
