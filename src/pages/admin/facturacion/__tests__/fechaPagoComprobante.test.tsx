/**
 * Fecha del cobro de un comprobante: WAWABB (04-12) cobró facturas en otras
 * fechas y las anota después; con la fecha de hoy caían en la caja de hoy.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import ModalRegistrarPago from '../ModalRegistrarPago';

const registrarPagoComprobante = jest.fn().mockResolvedValue({ success: true, pago: { id: 1 }, nuevoSaldo: 0 });

jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/PaymentReceipt', () => ({ __esModule: true, default: () => <div>recibo</div> }));
jest.mock('@/components/Date', () => ({
    Calendar: ({ text, value, onChange, name }: any) => <label>{text}<input aria-label={text} value={value} onChange={(e) => onChange(e.target.value, name)} /></label>,
}));
jest.mock('@/zustand/pagos', () => ({ usePagosStore: () => ({ registrarPagoComprobante, subirComprobantePago: jest.fn(), loading: false }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => ({ auth: { empresa: {} } }) }));
jest.mock('@/zustand/users', () => ({ useUsersStore: () => ({ usuarios: [], getAllUsers: jest.fn() }) }));
jest.mock('@/zustand/cuentasBancarias', () => ({ useCuentasBancariasStore: () => ({ cuentas: [], listar: jest.fn() }) }));
jest.mock('@/utils/fechaLima', () => ({ ...jest.requireActual('@/utils/fechaLima'), hoyLima: () => '2026-12-04' }));

// FK01-2: emitida el 14-10 a las 10 a. m. de Lima.
const comprobante = { id: 2, serie: 'FK01', correlativo: 2, mtoImpVenta: 1540.87, saldo: 1540.87, fechaEmision: '2026-10-14T15:00:00.000Z', cliente: { nombre: 'ARRIETA' } };
const abrir = () => render(<ModalRegistrarPago comprobante={comprobante} onClose={() => {}} onSuccess={() => {}} />);
const fecha = () => screen.getByLabelText('Fecha del pago') as HTMLInputElement;
const pagarTodo = () => fireEvent.click(screen.getByText(/Pagar todo/));
const registrar = () => screen.getByTestId('btn-registrar');

beforeEach(() => registrarPagoComprobante.mockClear());

it('por defecto es hoy y se envía', async () => {
    abrir();
    expect(fecha().value).toBe('04/12/2026');
    pagarTodo();
    fireEvent.click(registrar());
    await waitFor(() => expect(registrarPagoComprobante).toHaveBeenCalled());
    expect(registrarPagoComprobante.mock.calls[0][1]).toMatchObject({ monto: 1540.87, fecha: '2026-12-04' });
});

it('se puede elegir el día en que se cobró', async () => {
    abrir();
    pagarTodo();
    fireEvent.change(fecha(), { target: { value: '20/10/2026' } });
    expect(screen.getByText(/Queda como cobrado el 20\/10\/2026: cuenta en la caja de ese día/)).toBeInTheDocument();
    fireEvent.click(registrar());
    await waitFor(() => expect(registrarPagoComprobante).toHaveBeenCalled());
    expect(registrarPagoComprobante.mock.calls[0][1].fecha).toBe('2026-10-20');
});

it('no deja registrar con fecha futura ni anterior a la emisión', () => {
    abrir();
    pagarTodo();
    fireEvent.change(fecha(), { target: { value: '05/12/2026' } });
    expect(screen.getByText('La fecha no puede ser posterior a hoy.')).toBeInTheDocument();
    expect(registrar()).toBeDisabled();
    fireEvent.change(fecha(), { target: { value: '13/10/2026' } });
    expect(screen.getByText('No puede ser anterior a la emisión (14/10/2026).')).toBeInTheDocument();
    expect(registrar()).toBeDisabled();
    fireEvent.click(registrar());
    expect(registrarPagoComprobante).not.toHaveBeenCalled();
});
