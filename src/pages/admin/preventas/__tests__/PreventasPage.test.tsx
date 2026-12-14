/**
 * Página Ventas › Preventas contra el contrato de `/preventas`: resumen,
 * pestañas Pendientes / Listas / Por producto, búsqueda, progreso por fila y
 * el recálculo del administrador.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import '@testing-library/jest-dom';

const linea = (extra: any = {}) => ({
    detalleId: 11, comprobanteId: 1, referencia: 'NP01-00000001', fecha: '2026-11-20T15:00:00Z', cliente: 'FERRETERIA ACME',
    vendedor: 'Rosa Asesora', productoId: 100, codigo: 'CEM-01', descripcion: 'CEMENTO SOL 42.5KG',
    cantidad: 10, asignada: 3, pendiente: 7, estado: 'PARCIAL', pedidoListo: false,
    ...extra,
});
const PENDIENTES = [
    linea(),
    linea({ detalleId: 12, comprobanteId: 2, referencia: 'NP01-00000002', cliente: 'LUIS QA', asignada: 0, pendiente: 4, cantidad: 4, estado: 'PENDIENTE' }),
];
const LISTAS = [
    linea({ detalleId: 21, comprobanteId: 3, referencia: 'NP01-00000003', cliente: 'ANA QA', cantidad: 5, asignada: 5, pendiente: 0, estado: 'LISTA', pedidoListo: true }),
];
const RESUMEN = { pedidos: 3, unidadesComprometidas: 19, unidadesAsignadas: 8, unidadesPendientes: 11 };
const PRODUCTOS = [
    { productoId: 100, codigo: 'CEM-01', descripcion: 'CEMENTO SOL 42.5KG', stock: 8, comprometido: 19, asignado: 8, pendiente: 11, enCamino: 4 },
    { productoId: 200, codigo: 'FIE-12', descripcion: 'FIERRO 1/2', stock: 0, comprometido: 6, asignado: 0, pendiente: 6, enCamino: 20 },
];

const getMock = jest.fn((url: string): Promise<any> => {
    if (url.startsWith('/preventas/productos')) return Promise.resolve({ data: { code: 1, data: PRODUCTOS } });
    const data = url.includes('estado=LISTA') ? LISTAS : PENDIENTES;
    return Promise.resolve({ data: { code: 1, data: { data, total: data.length, page: 1, totalPages: 1, resumen: RESUMEN } } });
});
const postMock = jest.fn((_url: string, _body?: any): Promise<any> => Promise.resolve({ data: { code: 1, data: { productos: 2, cambios: 3 } } }));
const alertMock = jest.fn();
let auth: any = { rol: 'ADMIN_EMPRESA', empresa: { preventaEnPedidos: true } };

jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), post: (u: string, b?: any) => postMock(u, b) } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: Object.assign(() => ({ alert: alertMock }), { getState: () => ({ alert: alertMock }) }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel: any) => sel({ auth }) }));
jest.mock('react-router-dom', () => ({
    Link: ({ children, to }: any) => <a href={String(to)}>{children}</a>,
    Navigate: ({ to }: any) => <div data-testid="redirigido">{String(to)}</div>,
}));

import PreventasPage from '../PreventasPage';

const montar = async () => {
    render(<PreventasPage />);
    await waitFor(() => expect(screen.queryByTestId('preventas-cargando')).toBeNull());
};

describe('PreventasPage', () => {
    beforeEach(() => {
        getMock.mockClear();
        postMock.mockClear();
        alertMock.mockClear();
        auth = { rol: 'ADMIN_EMPRESA', empresa: { preventaEnPedidos: true } };
    });

    it('abre en Pendientes: pide ese estado y muestra el resumen', async () => {
        await montar();
        expect(getMock.mock.calls[0][0]).toBe('/preventas?estado=PENDIENTE&page=1&limit=50');
        expect(screen.getByTestId('preventas-tab-PENDIENTES')).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByTestId('preventas-resumen-pedidos')).toHaveTextContent('3');
        expect(screen.getByTestId('preventas-resumen-comprometidas')).toHaveTextContent('19');
        expect(screen.getByTestId('preventas-resumen-asignadas')).toHaveTextContent('8');
        expect(screen.getByTestId('preventas-resumen-pendientes')).toHaveTextContent('11');
    });

    it('cada fila muestra pedido, cliente, producto, el progreso y su estado', async () => {
        await montar();
        const fila = screen.getByTestId('preventa-linea-11');
        expect(fila).toHaveTextContent('NP01-00000001');
        expect(fila).toHaveTextContent('FERRETERIA ACME');
        expect(fila).toHaveTextContent('Rosa Asesora');
        expect(fila).toHaveTextContent('CEMENTO SOL 42.5KG');
        expect(within(fila).getByTestId('preventa-progreso')).toHaveTextContent('3 / 10');
        expect(fila).toHaveTextContent('30%');
        expect(fila).toHaveTextContent('Faltan 7');
        expect(screen.getByTestId('preventa-estado-11')).toHaveTextContent('Parcial');
        expect(screen.getByTestId('preventa-estado-12')).toHaveTextContent('Pendiente');
        expect(within(screen.getByTestId('preventa-linea-12')).getByTestId('preventa-progreso')).toHaveTextContent('0 / 4');
    });

    it('pestaña Listas: pide estado LISTA y marca el pedido listo', async () => {
        await montar();
        fireEvent.click(screen.getByTestId('preventas-tab-LISTAS'));
        await waitFor(() => expect(screen.getByTestId('preventa-linea-21')).toBeInTheDocument());
        expect(getMock.mock.calls.some((c) => c[0] === '/preventas?estado=LISTA&page=1&limit=50')).toBe(true);
        expect(screen.getByTestId('preventa-estado-21')).toHaveTextContent('Lista');
        expect(screen.getByTestId('preventa-pedido-listo-21')).toHaveTextContent('Pedido listo');
        expect(within(screen.getByTestId('preventa-linea-21')).getByTestId('preventa-progreso')).toHaveTextContent('5 / 5');
    });

    it('pestaña Por producto: stock, comprometido, por llegar, en camino y lo que falta pedir', async () => {
        await montar();
        fireEvent.click(screen.getByTestId('preventas-tab-PRODUCTOS'));
        await waitFor(() => expect(screen.getByTestId('preventas-tabla-productos')).toBeInTheDocument());
        expect(getMock.mock.calls.some((c) => c[0] === '/preventas/productos')).toBe(true);
        const cemento = screen.getByTestId('preventas-producto-100');
        expect(cemento).toHaveTextContent('CEMENTO SOL 42.5KG');
        expect(within(cemento).getByTestId('preventa-progreso')).toHaveTextContent('8 / 19');
        // Pendiente 11, en camino 4: faltan pedir 7.
        expect(screen.getByTestId('preventas-falta-pedir-100')).toHaveTextContent('Falta pedir 7');
        // Fierro: lo que viene cubre lo pendiente.
        expect(screen.queryByTestId('preventas-falta-pedir-200')).toBeNull();
    });

    it('"Ver pedidos" de un producto vuelve a Pendientes filtrando por él', async () => {
        await montar();
        fireEvent.click(screen.getByTestId('preventas-tab-PRODUCTOS'));
        await waitFor(() => expect(screen.getByTestId('preventas-ver-pedidos-100')).toBeInTheDocument());
        fireEvent.click(screen.getByTestId('preventas-ver-pedidos-100'));
        await waitFor(() =>
            expect(getMock.mock.calls.some((c) => c[0] === '/preventas?estado=PENDIENTE&productoId=100&page=1&limit=50')).toBe(true),
        );
        await waitFor(() => expect(screen.getByTestId('preventas-filtro-producto')).toHaveTextContent('CEMENTO SOL 42.5KG'));
    });

    it('la búsqueda espera a que se deje de escribir y va al backend', async () => {
        jest.useFakeTimers();
        try {
            render(<PreventasPage />);
            await act(async () => { await Promise.resolve(); });
            fireEvent.change(screen.getByTestId('preventas-buscar'), { target: { value: 'acme' } });
            expect(getMock.mock.calls.some((c) => String(c[0]).includes('buscar=acme'))).toBe(false);
            await act(async () => { jest.advanceTimersByTime(450); await Promise.resolve(); });
            expect(getMock.mock.calls.some((c) => c[0] === '/preventas?estado=PENDIENTE&buscar=acme&page=1&limit=50')).toBe(true);
        } finally {
            jest.useRealTimers();
        }
    });

    it('sin resultados dice que no hay nada esperando', async () => {
        getMock.mockImplementationOnce(() =>
            Promise.resolve({ data: { code: 1, data: { data: [], total: 0, page: 1, totalPages: 0, resumen: { pedidos: 0, unidadesComprometidas: 0, unidadesAsignadas: 0, unidadesPendientes: 0 } } } }),
        );
        await montar();
        expect(screen.getByTestId('preventas-vacio')).toHaveTextContent('No hay preventas esperando mercadería.');
    });

    it('si el backend falla muestra el mensaje y deja reintentar', async () => {
        getMock.mockImplementationOnce(() => Promise.reject({ response: { data: { message: 'Sin permiso' } } }));
        await montar();
        expect(screen.getByTestId('preventas-error')).toHaveTextContent('Sin permiso');
        fireEvent.click(screen.getByText('Reintentar'));
        await waitFor(() => expect(screen.getByTestId('preventa-linea-11')).toBeInTheDocument());
    });

    it('el administrador puede recalcular; avisa el resultado y recarga', async () => {
        await montar();
        const antes = getMock.mock.calls.length;
        fireEvent.click(screen.getByTestId('preventas-recalcular'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/preventas/recalcular', {}));
        await waitFor(() => expect(alertMock).toHaveBeenCalledWith('Listo: se actualizaron 3 líneas.', 'success'));
        await waitFor(() => expect(getMock.mock.calls.length).toBeGreaterThan(antes));
    });

    it('el asesor no ve el botón de recalcular', async () => {
        auth = { rol: 'USUARIO_EMPRESA', empresa: { preventaEnPedidos: true } };
        await montar();
        expect(screen.queryByTestId('preventas-recalcular')).toBeNull();
        expect(screen.getByTestId('preventa-linea-11')).toBeInTheDocument();
    });

    it('empresa sin el interruptor: la página no carga nada y redirige', () => {
        auth = { rol: 'ADMIN_EMPRESA', empresa: { preventaEnPedidos: false } };
        render(<PreventasPage />);
        expect(screen.getByTestId('redirigido')).toHaveTextContent('/administrador');
        expect(getMock).not.toHaveBeenCalled();
    });
});
