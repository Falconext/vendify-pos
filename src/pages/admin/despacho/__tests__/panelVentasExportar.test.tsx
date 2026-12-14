/**
 * El exporte del panel de ventas tiene que salir con lo que se ve: pestaña,
 * búsqueda y filtros de pantalla. Antes solo mandaba fechas, sede y vendedor.
 */
import { act, renderHook, waitFor } from '@testing-library/react';

const fila = (extra: Record<string, unknown>) => ({
    tipo: 'NOTA_VENTA', referencia: 'NV01-1', fecha: '2026-11-28', clienteDoc: '', clienteTelefono: '', clienteEmail: '',
    seriesGarantia: [], cliente: 'ANA', total: 100, estadoPago: 'PAGADO', metodoPago: 'YAPE', estadoSunat: 'NO_APLICA',
    estadoDespacho: 'NO_APLICA', repartidorId: null, repartidor: '', tipoEnvio: '', agenciaDestino: '', celularDest: '',
    nroPaquetes: null, turnoEnvio: '', vendedor: 'LUIS', sede: 'Principal', pedidoId: null, esConvertida: false,
    convertidaEn: null, origenReferencia: null, courier: '', nroOrden: '', claveOrden: '', saldo: 0, estadoPagoRaw: '',
    formaPagoTipo: '', montoDetraccion: 0, porcentajeDetraccion: 0, cuotas: null, observaciones: null, productos: [],
    ...extra,
});
const FILAS = [
    fila({ id: 1, comprobanteId: 1, cliente: 'ANA', canalVenta: 'WHATSAPP' }),
    fila({ id: 2, comprobanteId: 2, cliente: 'BETO', canalVenta: 'TIKTOK', estadoDespacho: 'EN_CAMINO', courier: 'SHALOM' }),
    fila({ id: 3, comprobanteId: 3, cliente: 'CARLA', canalVenta: null, saldo: 40 }),
    // Pedido de la tienda sin comprobante: no se puede exportar por ids.
    fila({ id: 4, tipo: 'PEDIDO_TIENDA', comprobanteId: null, pedidoId: 9, cliente: 'ANA WEB', canalVenta: 'WEB', estadoDespacho: 'PREPARANDO' }),
    // Nota de crédito: el panel no la muestra, así que tampoco se exporta.
    fila({ id: 5, tipo: 'NOTA_CREDITO', comprobanteId: 5, cliente: 'ANA' }),
];

const getMock = jest.fn((url: string, _o?: any) => {
    if (url.startsWith('/ventas/panel')) return Promise.resolve({ data: { data: { data: FILAS } } });
    return Promise.resolve({ data: { data: null } });
});
const postMock = jest.fn((_u: string, _b?: any, _c?: any) => Promise.resolve({ data: new Blob(['x']) }));
jest.mock('@/utils/apiClient', () => ({
    __esModule: true,
    default: { get: (u: string, o?: any) => getMock(u, o), post: (u: string, b?: any, c?: any) => postMock(u, b, c), put: jest.fn(), patch: jest.fn() },
}));
const alertState = { alert: jest.fn() };
const authState = { auth: { rol: 'USUARIO_EMPRESA', id: 7 }, sedeActiva: { id: 3, esPrincipal: false } };
const sedesState = { sedes: [] as any[], listarSedes: jest.fn() };
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: Object.assign(() => alertState, { getState: () => alertState }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => authState }));
jest.mock('@/zustand/sedes', () => ({ useSedesStore: () => sedesState }));
jest.mock('react-router-dom', () => ({ useSearchParams: () => [new URLSearchParams('fecha=2026-11-28'), jest.fn()] }));

import { usePanelVentasViewModel } from '../usePanelVentasViewModel';
import { CANAL_SIN_MARCAR } from '../exportePanel';

const montar = async () => {
    const h = renderHook(() => usePanelVentasViewModel());
    await waitFor(() => expect(h.result.current.items).toHaveLength(FILAS.length));
    return h;
};
const cuerpoEnviado = () => postMock.mock.calls[0][1];

beforeEach(() => {
    jest.clearAllMocks();
    (URL as any).createObjectURL = jest.fn(() => 'blob:x');
    (URL as any).revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});

describe('Panel de ventas · exportar lo que se ve', () => {
    it('sin filtros manda por POST los comprobantes visibles (sin la NC ni el pedido sin comprobante)', async () => {
        const { result } = await montar();
        await act(async () => { await result.current.exportarResumen('excel', 'saldo,mpago'); });

        expect(postMock).toHaveBeenCalledTimes(1);
        expect(postMock.mock.calls[0][0]).toBe('/comprobante/exportar-resumen');
        expect(postMock.mock.calls[0][2].responseType).toBe('blob');
        expect(cuerpoEnviado()).toMatchObject({
            tipoComprobante: 'TODOS',
            ids: [1, 2, 3],
            formato: 'excel',
            columnas: 'saldo,mpago',
            fechaInicio: '2026-11-28',
            fechaFin: '2026-11-28',
            sedeId: 3,
        });
        // Un vendedor común no manda usuarioId: el backend lo clava en sí mismo.
        expect(cuerpoEnviado().usuarioId).toBeUndefined();
        // Avisa que el pedido de la tienda quedó fuera.
        expect(alertState.alert).toHaveBeenCalledWith(expect.stringContaining('1 pedido de la tienda sin comprobante'), 'warning');
    });

    it('respeta la búsqueda', async () => {
        const { result } = await montar();
        act(() => result.current.setBusqueda('beto'));
        await act(async () => { await result.current.exportarResumen('pdf'); });
        expect(cuerpoEnviado().ids).toEqual([2]);
        expect(cuerpoEnviado().formato).toBe('pdf');
        expect(cuerpoEnviado().descripcionFiltros).toBe('Búsqueda: beto');
    });

    it('respeta la pestaña', async () => {
        const { result } = await montar();
        act(() => result.current.setTab('POR_COBRAR'));
        await act(async () => { await result.current.exportarResumen('excel'); });
        expect(cuerpoEnviado().ids).toEqual([3]);
        expect(cuerpoEnviado().descripcionFiltros).toBe('Pestaña: Por cobrar');
    });

    it('respeta courier y estado de entrega', async () => {
        const { result } = await montar();
        act(() => { result.current.setFiltroCourier('SHALOM'); result.current.setFiltroEstado('EN_CAMINO'); });
        await act(async () => { await result.current.exportarResumen('excel'); });
        expect(cuerpoEnviado().ids).toEqual([2]);
        expect(cuerpoEnviado().descripcionFiltros).toBe('Courier: SHALOM · Estado: Despachado / en camino');
    });

    it('filtra por canal de venta, también "sin canal", y el exporte lo sigue', async () => {
        const { result } = await montar();
        act(() => result.current.setFiltroCanal('WHATSAPP'));
        expect(result.current.filtrados.map((f) => f.id)).toEqual([1]);
        act(() => result.current.setFiltroCanal(CANAL_SIN_MARCAR));
        expect(result.current.filtrados.map((f) => f.id)).toEqual([3]);
        await act(async () => { await result.current.exportarResumen('excel'); });
        expect(cuerpoEnviado().ids).toEqual([3]);
        expect(cuerpoEnviado().descripcionFiltros).toBe('Canal: Sin canal');
    });

    it('si los filtros no dejan ninguna venta, avisa y no llama al backend', async () => {
        const { result } = await montar();
        act(() => result.current.setBusqueda('nadie con este nombre'));
        await act(async () => { await result.current.exportarResumen('excel'); });
        expect(postMock).not.toHaveBeenCalled();
        expect(alertState.alert).toHaveBeenCalledWith('No hay ventas para exportar con los filtros elegidos', 'warning');
    });
});
