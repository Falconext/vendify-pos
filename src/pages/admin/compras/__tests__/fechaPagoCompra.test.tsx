/**
 * Fecha del pago a proveedor: se paga por transferencia y se anota días
 * después; con la fecha de hoy no cuadraba con el estado de cuenta del banco.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import ModalRegistrarPagoCompra from '../ModalRegistrarPagoCompra';

const registrarPagoCompra = jest.fn().mockResolvedValue({ success: true });

jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/Modal', () => ({ __esModule: true, default: ({ children, isOpenModal }: any) => (isOpenModal ? <div>{children}</div> : null) }));
jest.mock('@/components/Select', () => ({
    __esModule: true,
    default: ({ name, options, onChange }: any) => (
        <select aria-label={name} onChange={(e) => {
            const o = options[e.target.selectedIndex - 1];
            onChange(o.id ?? o.value, o.value);
        }}>
            <option value="">-</option>
            {options.map((o: any) => <option key={o.id ?? o.value} value={o.id ?? o.value}>{o.label ?? o.value}</option>)}
        </select>
    ),
}));
jest.mock('@/zustand/compras', () => ({ useComprasStore: () => ({ registrarPagoCompra, loading: false }) }));
jest.mock('@/zustand/cuentasBancarias', () => ({ useCuentasBancariasStore: () => ({ cuentas: [], listar: jest.fn() }) }));
jest.mock('@/services/tipoCambio.service', () => ({ tipoCambioService: { consultar: jest.fn() } }));
jest.mock('@/utils/fechaLima', () => ({
    ...jest.requireActual('@/utils/fechaLima'),
    hoyLima: () => '2026-12-03',
}));

// Emitida el 20-11 a las 10 a. m. de Lima.
const compra = { id: 7, serie: 'E001', numero: '235', saldo: 1201.2, moneda: 'PEN', fechaEmision: '2026-11-20T15:00:00.000Z' };
const abrir = () => render(<ModalRegistrarPagoCompra isOpen compra={compra} onClose={() => {}} onSuccess={() => {}} />);
const monto = (v: string) => fireEvent.change(document.querySelector('input[type="number"]')!, { target: { value: v } });
const fecha = () => screen.getByLabelText('Fecha de pago') as HTMLInputElement;
const confirmar = () => screen.getByText(/Confirmar Pago/i).closest('button')!;

beforeEach(() => registrarPagoCompra.mockClear());

it('por defecto es hoy y se envía', async () => {
    abrir();
    expect(fecha().value).toBe('2026-12-03');
    expect(fecha().max).toBe('2026-12-03');
    expect(fecha().min).toBe('2026-11-20');
    monto('100');
    fireEvent.click(confirmar());
    await waitFor(() => expect(registrarPagoCompra).toHaveBeenCalled());
    expect(registrarPagoCompra.mock.calls[0][1]).toMatchObject({ monto: 100, fecha: '2026-12-03' });
});

it('se puede elegir un día pasado', async () => {
    abrir();
    monto('1201.20');
    fireEvent.change(fecha(), { target: { value: '2026-12-01' } });
    fireEvent.click(confirmar());
    await waitFor(() => expect(registrarPagoCompra).toHaveBeenCalled());
    expect(registrarPagoCompra.mock.calls[0][1].fecha).toBe('2026-12-01');
});

it('en efectivo con fecha pasada avisa que no sale de la caja de hoy', () => {
    abrir();
    fireEvent.change(fecha(), { target: { value: '2026-12-01' } });
    expect(screen.getByText(/no se descuenta de la caja abierta de hoy/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('medioPago'), { target: { value: 'TRANSFERENCIA' } });
    expect(screen.queryByText(/no se descuenta de la caja/)).not.toBeInTheDocument();
});

it('no deja confirmar con fecha futura ni anterior a la compra', () => {
    abrir();
    monto('100');
    fireEvent.change(fecha(), { target: { value: '2026-12-04' } });
    expect(screen.getByText('No puede ser posterior a hoy.')).toBeInTheDocument();
    expect(confirmar()).toBeDisabled();
    fireEvent.change(fecha(), { target: { value: '2026-11-19' } });
    expect(screen.getByText('No puede ser anterior a la emisión de la compra (20/11/2026).')).toBeInTheDocument();
    expect(confirmar()).toBeDisabled();
    fireEvent.change(fecha(), { target: { value: '' } });
    expect(confirmar()).toBeDisabled();
    fireEvent.click(confirmar());
    expect(registrarPagoCompra).not.toHaveBeenCalled();
});
