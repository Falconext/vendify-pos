/**
 * "Devuelto" en el panel de ventas: si el cliente no se quedó el pedido, la
 * venta se anula ahí mismo y el stock vuelve solo (pedido de un negocio, 03-12).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ModalDevolucion, esVentaFormal } from '../ModalDevolucion';

jest.mock('@iconify/react', () => ({ Icon: () => null }));

const abrir = (referencia: string) => {
    const fn = { solo: jest.fn(), anular: jest.fn(), cancelar: jest.fn() };
    render(<ModalDevolucion referencia={referencia} cliente="Ana Pérez" procesando={false} onSoloDevuelto={fn.solo} onAnular={fn.anular} onCancelar={fn.cancelar} />);
    return fn;
};

it('boleta y factura son formales; nota de venta, OT y ticket no', () => {
    for (const r of ['B001-00000012', 'F0A1-16', 'B0D1-201']) expect(esVentaFormal(r)).toBe(true);
    for (const r of ['NV01-00000045', 'OT01-25', 'T001-9', '', null]) expect(esVentaFormal(r)).toBe(false);
});

it('nota de venta: ofrece anular y devolver al stock, o solo marcar devuelto', () => {
    const fn = abrir('NV01-00000045');
    expect(screen.getByText(/Ana Pérez/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Anular la venta y devolver al stock'));
    expect(fn.anular).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Solo marcar devuelto' }));
    expect(fn.solo).toHaveBeenCalled();
    expect(screen.getByText(/ese cobro se quita del registro/)).toBeInTheDocument();
});

it('boleta: no ofrece anular, explica la nota de crédito', () => {
    abrir('B001-00000012');
    expect(screen.queryByText('Anular la venta y devolver al stock')).not.toBeInTheDocument();
    expect(screen.getByText(/emite la\s+nota de crédito de anulación/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Solo marcar devuelto' })).toBeInTheDocument();
});

it('cerrar no cambia nada', () => {
    const fn = abrir('NV01-00000045');
    fireEvent.click(screen.getByLabelText('Cerrar'));
    expect(fn.cancelar).toHaveBeenCalled();
    expect(fn.anular).not.toHaveBeenCalled();
    expect(fn.solo).not.toHaveBeenCalled();
});
