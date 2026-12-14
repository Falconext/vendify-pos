import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import BotonExportar from '../BotonExportar';
import apiClient from '@/utils/apiClient';
import { limpiarParams } from '@/utils/descargarArchivo';

jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
const alerta = jest.fn();
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: alerta }) }));

const api = apiClient as unknown as { get: jest.Mock; post: jest.Mock };

beforeEach(() => {
    jest.clearAllMocks();
    (URL as any).createObjectURL = jest.fn(() => 'blob:x');
    (URL as any).revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    api.get.mockResolvedValue({ data: new Blob(['x']) });
});

describe('BotonExportar', () => {
    it('ofrece Excel y PDF y descarga con los filtros del momento del clic', async () => {
        let filtros: Record<string, unknown> = { search: 'ana', estado: '' };
        render(<BotonExportar endpoint="/pago/exportar" nombre="pagos" params={() => filtros} />);
        expect(screen.queryByTestId('btn-exportar-xlsx')).toBeNull();

        // El filtro cambia DESPUÉS de montar: el exporte tiene que llevar el nuevo.
        filtros = { search: 'luis', estado: 'PENDIENTE_PAGO', vacio: null };
        fireEvent.click(screen.getByTestId('btn-exportar'));
        fireEvent.click(screen.getByTestId('btn-exportar-xlsx'));

        await waitFor(() => expect(api.get).toHaveBeenCalledTimes(1));
        const [url, config] = api.get.mock.calls[0];
        expect(url).toBe('/pago/exportar');
        expect(config.responseType).toBe('blob');
        expect(config.params).toEqual({ search: 'luis', estado: 'PENDIENTE_PAGO', formato: 'xlsx' });
        expect(alerta).not.toHaveBeenCalled();
    });

    it('PDF manda formato=pdf', async () => {
        render(<BotonExportar endpoint="/x" params={{ a: 1 }} />);
        fireEvent.click(screen.getByTestId('btn-exportar'));
        fireEvent.click(screen.getByTestId('btn-exportar-pdf'));
        await waitFor(() => expect(api.get).toHaveBeenCalled());
        expect(api.get.mock.calls[0][1].params).toEqual({ a: 1, formato: 'pdf' });
    });

    it('muestra el mensaje del backend cuando la descarga falla', async () => {
        const cuerpo = new Blob([JSON.stringify({ code: 0, message: 'No hay pagos en el rango' })]);
        // jsdom no trae Blob.text().
        (cuerpo as any).text = async () => JSON.stringify({ message: 'No hay pagos en el rango' });
        api.get.mockRejectedValue({ response: { data: cuerpo } });
        render(<BotonExportar endpoint="/x" />);
        fireEvent.click(screen.getByTestId('btn-exportar'));
        fireEvent.click(screen.getByTestId('btn-exportar-xlsx'));
        await waitFor(() => expect(alerta).toHaveBeenCalledWith('No hay pagos en el rango', 'error'));
    });

    it('con onExportar la pantalla exporta por su cuenta', async () => {
        const onExportar = jest.fn().mockResolvedValue('Sin filas');
        render(<BotonExportar onExportar={onExportar} formatos={['xlsx']} testId="exp" />);
        fireEvent.click(screen.getByTestId('exp'));
        expect(screen.queryByTestId('exp-pdf')).toBeNull();
        fireEvent.click(screen.getByTestId('exp-xlsx'));
        await waitFor(() => expect(onExportar).toHaveBeenCalledWith('xlsx'));
        await waitFor(() => expect(alerta).toHaveBeenCalledWith('Sin filas', 'error'));
        expect(api.get).not.toHaveBeenCalled();
    });
});

describe('limpiarParams', () => {
    it('quita vacíos pero respeta 0 y false', () => {
        expect(limpiarParams({ a: '', b: null, c: undefined, d: 0, e: false, f: 'x' })).toEqual({ d: 0, e: false, f: 'x' });
    });
});
