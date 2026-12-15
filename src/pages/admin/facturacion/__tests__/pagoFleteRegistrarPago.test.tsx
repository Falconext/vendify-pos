/**
 * "Pago del flete" en Registrar pago (PUNTO FERRETERO 10-12): con envío y el
 * plan con Gastos de envío, se anota lo pagado al motorizado o a la agencia.
 * Va al despacho DESPUÉS de registrar el pago, que no cambia.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import ModalRegistrarPago from '../ModalRegistrarPago';

const registrarPagoComprobante = jest.fn();
const apiGet = jest.fn();
const apiPatch = jest.fn();
const alertMock = jest.fn();
let features: Record<string, boolean> = {};

jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/PaymentReceipt', () => ({ __esModule: true, default: () => <div>recibo</div> }));
jest.mock('@/components/Date', () => ({
    Calendar: ({ text, value, onChange, name }: any) => <label>{text}<input aria-label={text} value={value} onChange={(e) => onChange(e.target.value, name)} /></label>,
}));
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (...a: any[]) => apiGet(...a), patch: (...a: any[]) => apiPatch(...a) } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: alertMock }) }));
jest.mock('@/zustand/pagos', () => ({ usePagosStore: () => ({ registrarPagoComprobante, subirComprobantePago: jest.fn(), loading: false }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => ({ auth: { rol: 'ADMIN_EMPRESA', empresa: { plan: { features } } } }) }));
jest.mock('@/zustand/users', () => ({ useUsersStore: () => ({ usuarios: [], getAllUsers: jest.fn() }) }));
jest.mock('@/zustand/cuentasBancarias', () => ({ useCuentasBancariasStore: () => ({ cuentas: [], listar: jest.fn() }) }));
jest.mock('@/utils/fechaLima', () => ({ ...jest.requireActual('@/utils/fechaLima'), hoyLima: () => '2026-12-10' }));

const venta = { id: 120, serie: 'NV01', correlativo: 15, mtoImpVenta: 300, saldo: 200, fechaEmision: '2026-12-01T15:00:00.000Z', cliente: { nombre: 'FERRETERÍA' } };
const abrir = () => render(<ModalRegistrarPago comprobante={venta} onClose={() => {}} onSuccess={() => {}} />);
const pagarTodo = () => fireEvent.click(screen.getByText(/Pagar todo/));
const registrar = () => fireEvent.click(screen.getByTestId('btn-registrar'));
const conDespacho = (costoCourier: number | null, extra: any = {}) =>
    apiGet.mockResolvedValue({ data: { code: 1, data: { tieneDespacho: true, costoCourier, transportista: 'SHALOM_PRO', agrupadaEn: null, ...extra } } });

beforeEach(() => {
    jest.clearAllMocks();
    features = { tieneGastosEnvio: true };
    registrarPagoComprobante.mockResolvedValue({ success: true, pago: { id: 9 }, nuevoSaldo: 0 });
    apiPatch.mockResolvedValue({ data: { code: 1, data: {} } });
});

it('con envío sale el campo con lo ya anotado, y se guarda DESPUÉS del pago', async () => {
    conDespacho(9);
    abrir();
    const campo = (await screen.findByTestId('input-pago-flete')) as HTMLInputElement;
    expect(apiGet).toHaveBeenCalledWith('/envio-despacho/comprobante/120/pago-flete');
    expect(campo.value).toBe('9.00');
    expect(screen.getByText(/Lo que le pagaste a Shalom por este envío/)).toBeInTheDocument();
    fireEvent.change(campo, { target: { value: '21' } });
    pagarTodo();
    registrar();
    await waitFor(() => expect(apiPatch).toHaveBeenCalledWith('/envio-despacho/comprobante/120/pago-flete', { costoCourier: 21 }));
    expect(registrarPagoComprobante.mock.invocationCallOrder[0]).toBeLessThan(apiPatch.mock.invocationCallOrder[0]);
    // El pago va igual que siempre: sin nada del flete.
    expect(registrarPagoComprobante.mock.calls[0][1]).not.toHaveProperty('costoCourier');
    expect(registrarPagoComprobante.mock.calls[0][1]).toMatchObject({ monto: 200 });
});

it('si no lo cambian no se manda nada al despacho', async () => {
    conDespacho(9);
    abrir();
    await screen.findByTestId('input-pago-flete');
    pagarTodo();
    registrar();
    await waitFor(() => expect(registrarPagoComprobante).toHaveBeenCalled());
    await screen.findByText('recibo');
    expect(apiPatch).not.toHaveBeenCalled();
});

it('vacío no toca el despacho', async () => {
    conDespacho(null);
    abrir();
    expect(((await screen.findByTestId('input-pago-flete')) as HTMLInputElement).value).toBe('');
    pagarTodo();
    registrar();
    await screen.findByText('recibo');
    expect(apiPatch).not.toHaveBeenCalled();
});

it('un monto inválido no deja registrar', async () => {
    conDespacho(null);
    abrir();
    fireEvent.change(await screen.findByTestId('input-pago-flete'), { target: { value: '-5' } });
    pagarTodo();
    expect(screen.getByTestId('error-pago-flete')).toHaveTextContent('El pago del flete no es válido.');
    expect(screen.getByTestId('btn-registrar')).toBeDisabled();
});

it('si falla el flete, el pago ya quedó y se avisa', async () => {
    conDespacho(null);
    apiPatch.mockRejectedValue({ response: { data: { message: 'Tu plan no incluye Gastos de envío.' } } });
    abrir();
    fireEvent.change(await screen.findByTestId('input-pago-flete'), { target: { value: '10' } });
    pagarTodo();
    registrar();
    await screen.findByText('recibo');
    expect(alertMock).toHaveBeenCalledWith(expect.stringMatching(/El pago se registró, pero no se guardó el pago del flete: Tu plan no incluye/), 'warning');
});

it('nota que viaja en otro paquete: lo dice', async () => {
    conDespacho(30, { agrupadaEn: 'NV01-00000014' });
    abrir();
    expect(await screen.findByText(/Es el envío de NV01-00000014: el monto es de todo el paquete/)).toBeInTheDocument();
});

it('venta sin envío: no sale el campo', async () => {
    apiGet.mockResolvedValue({ data: { code: 1, data: { tieneDespacho: false } } });
    abrir();
    await waitFor(() => expect(apiGet).toHaveBeenCalled());
    expect(screen.queryByTestId('campo-pago-flete')).not.toBeInTheDocument();
});

it('plan sin Gastos de envío: ni consulta ni campo', async () => {
    features = { tieneGastosEnvio: false };
    abrir();
    pagarTodo();
    registrar();
    await screen.findByText('recibo');
    expect(apiGet).not.toHaveBeenCalled();
    expect(apiPatch).not.toHaveBeenCalled();
    expect(screen.queryByTestId('campo-pago-flete')).not.toBeInTheDocument();
});
