/**
 * Panel del jefe de reparto: resumen, filtros, asignación (una y en lote),
 * enlace por WhatsApp, reprogramar, devolver y confirmar cobro, contra el
 * contrato de `/reparto/jefe/*`.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import '@testing-library/jest-dom';

const fila = (extra: any = {}) => ({
    comprobanteId: 21, referencia: 'NV01-00000021', situacion: 'SIN_ASIGNAR', estado: 'PREPARANDO',
    cliente: 'ROSA QA', destinatario: 'ROSA QA', telefono: '957039998', direccion: 'Mz B Lt 5', distrito: 'Ancón', provincia: 'Lima',
    referencia_direccion: null, coordenadas: null, fechaEstimada: '2026-11-28T12:00:00Z', turnoEnvio: 'MANANA', paquetes: 1,
    repartidorId: null, repartidor: null, tipoVentaReparto: 'CONTRAENTREGA', total: 35, saldoPendiente: 35, aCobrar: 35,
    cobro: null, noEntregado: null, fotosDespacho: 0, fotosEntrega: 0, entregadoEn: null, observaciones: null,
    ...extra,
});
const JUAN = { id: 7, nombre: 'Juan Moto', color: '#ff0000', celular: '999111222' };
const PEDRO = { id: 8, nombre: 'Pedro Enlace', color: '#00ff00', celular: '988777666' };

const FILAS = [
    fila(),
    fila({ comprobanteId: 22, referencia: 'NV01-00000022', destinatario: 'LUIS QA', situacion: 'ASIGNADO', estado: 'CONFIRMADO', repartidorId: 8, repartidor: PEDRO, aCobrar: 0 }),
    fila({
        comprobanteId: 23, referencia: 'NV01-00000023', destinatario: 'ANA QA', situacion: 'NO_ENTREGADO', estado: 'CONFIRMADO', repartidorId: 7, repartidor: JUAN,
        noEntregado: { en: '2026-11-28T16:00:00Z', motivo: 'CLIENTE_AUSENTE', motivoTexto: null, intentos: 2 },
    }),
    fila({
        comprobanteId: 24, referencia: 'NV01-00000024', destinatario: 'CARLOS QA', situacion: 'ENTREGADO', estado: 'ENTREGADO', repartidorId: 7, repartidor: JUAN,
        aCobrar: 80, fotosEntrega: 2, entregadoEn: '2026-11-28T17:00:00Z',
        cobro: { monto: 75, medio: 'YAPE', referencia: '0099', declaradoEn: '2026-11-28T17:05:00Z', declaradoPor: 'Juan Moto', confirmadoEn: null, confirmadoPor: null },
    }),
];
const respuesta = () => ({
    data: FILAS, total: 4, page: 1, totalPages: 1,
    resumen: { sinAsignar: 1, asignados: 1, enCamino: 0, entregados: 1, noEntregados: 1, devueltos: 0, porConfirmarCobro: 1, montoPorConfirmar: 75, montoPorCobrar: 35 },
    porRepartidor: [
        { repartidorId: 7, nombre: 'Juan Moto', color: '#ff0000', celular: '999111222', tieneUsuario: true, asignados: 0, enCamino: 0, entregados: 1, noEntregados: 1, montoDeclarado: 75 },
        { repartidorId: 8, nombre: 'Pedro Enlace', color: '#00ff00', celular: '988777666', tieneUsuario: false, asignados: 1, enCamino: 0, entregados: 0, noEntregados: 0, montoDeclarado: 0 },
    ],
});
const MOTORIZADOS = [
    { ...JUAN, tipo: 'PLANILLA', activo: true, usuario: { id: 5, nombre: 'Juan', email: 'j@x.pe' } },
    { ...PEDRO, tipo: 'EVENTUAL', activo: true, usuario: null },
];

const getMock = jest.fn((url: string): Promise<any> => {
    if (url.startsWith('/reparto/jefe/motorizados')) return Promise.resolve({ data: { code: 1, data: MOTORIZADOS } });
    return Promise.resolve({ data: { code: 1, data: respuesta() } });
});
const postMock = jest.fn((url: string, _body?: any): Promise<any> => {
    if (url === '/reparto/jefe/asignar') return Promise.resolve({ data: { code: 1, data: { asignados: 2, omitidos: [] } } });
    return Promise.resolve({ data: { code: 1, data: FILAS[0] } });
});
const alertMock = jest.fn();
let auth: any = { rol: 'ADMIN_EMPRESA' };

jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), post: (u: string, b?: any) => postMock(u, b), patch: jest.fn() } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: Object.assign(() => ({ alert: alertMock }), { getState: () => ({ alert: alertMock }) }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel?: any) => (sel ? sel({ auth }) : { auth }) }));
jest.mock('react-router-dom', () => ({
    Navigate: (p: any) => <div data-testid="navigate">{p.to}</div>,
    Link: (p: any) => <a href={p.to} data-testid={p['data-testid']}>{p.children}</a>,
}));
jest.mock('@iconify/react', () => ({ Icon: () => null }));

import PanelJefeReparto from '../PanelJefeReparto';

const filaDom = (id: number) => screen.getByTestId(`fila-reparto-${id}`);
const pedidos = () => getMock.mock.calls.map((c) => c[0]).filter((u) => u.startsWith('/reparto/jefe/pedidos'));
const abrir = async () => { render(<PanelJefeReparto />); await screen.findByTestId('fila-reparto-21'); };

beforeEach(() => { jest.clearAllMocks(); auth = { rol: 'ADMIN_EMPRESA' }; });

describe('Panel del jefe de reparto', () => {
    it('carga el día de hoy y muestra resumen, motorizados y filas', async () => {
        await abrir();
        expect(pedidos()[0]).toMatch(/^\/reparto\/jefe\/pedidos\?fecha=\d{4}-\d{2}-\d{2}&page=1&limit=50$/);
        expect(screen.getByTestId('resumen-SIN_ASIGNAR')).toHaveTextContent('1');
        expect(screen.getByTestId('resumen-por-confirmar')).toHaveTextContent('S/ 75.00');
        expect(screen.getByTestId('reparto-por-cobrar')).toHaveTextContent('S/ 35.00');
        expect(screen.getByTestId('motorizado-7')).toHaveTextContent('Juan Moto');
        expect(screen.getByTestId('motorizado-7')).toHaveTextContent('Declaró S/ 75.00');
        expect(screen.getByTestId('motorizado-8')).toHaveTextContent('sin usuario');
        expect(screen.getAllByTestId(/^fila-reparto-\d+$/)).toHaveLength(4);
    });

    it('el no entregado muestra el motivo y los intentos', async () => {
        await abrir();
        const f = within(filaDom(23));
        expect(f.getByTestId('fila-situacion')).toHaveTextContent('No entregado');
        expect(f.getByTestId('fila-no-entregado')).toHaveTextContent('No había nadie');
        expect(f.getByTestId('fila-intentos')).toHaveTextContent('2 intentos fallidos');
    });

    it('tocar una tarjeta del resumen o un motorizado filtra en el servidor', async () => {
        await abrir();
        fireEvent.click(screen.getByTestId('resumen-NO_ENTREGADO'));
        await waitFor(() => expect(pedidos().some((u) => u.includes('situacion=NO_ENTREGADO'))).toBe(true));
        fireEvent.click(screen.getByTestId('tab-TODOS'));
        fireEvent.click(screen.getByTestId('motorizado-7'));
        await waitFor(() => expect(pedidos().some((u) => u.includes('repartidorId=7') && !u.includes('situacion='))).toBe(true));
        // Segundo toque lo quita.
        fireEvent.click(screen.getByTestId('motorizado-7'));
        await waitFor(() => expect(screen.getByTestId('motorizado-7')).toHaveAttribute('aria-pressed', 'false'));
    });

    it('"Todo lo pendiente" consulta sin fecha', async () => {
        await abrir();
        fireEvent.click(screen.getByTestId('reparto-todos-pendientes'));
        await waitFor(() => expect(pedidos().some((u) => u === '/reparto/jefe/pedidos?page=1&limit=50')).toBe(true));
    });

    it('la búsqueda espera a que se deje de escribir', async () => {
        jest.useFakeTimers();
        try {
            render(<PanelJefeReparto />);
            await act(async () => { jest.advanceTimersByTime(500); });
            fireEvent.change(screen.getByTestId('reparto-buscar'), { target: { value: 'rosa' } });
            expect(pedidos().some((u) => u.includes('buscar=rosa'))).toBe(false);
            await act(async () => { jest.advanceTimersByTime(500); });
            expect(pedidos().some((u) => u.includes('buscar=rosa'))).toBe(true);
        } finally {
            jest.useRealTimers();
        }
    });

    it('se refresca solo cada minuto y con el botón', async () => {
        jest.useFakeTimers();
        try {
            render(<PanelJefeReparto />);
            await act(async () => { jest.advanceTimersByTime(500); });
            const antes = pedidos().length;
            await act(async () => { jest.advanceTimersByTime(60_000); });
            expect(pedidos().length).toBe(antes + 1);
            fireEvent.click(screen.getByTestId('reparto-actualizar'));
            await act(async () => { jest.advanceTimersByTime(10); });
            expect(pedidos().length).toBe(antes + 2);
        } finally {
            jest.useRealTimers();
        }
    });

    it('asignar en lote: marca varios y los manda juntos', async () => {
        await abrir();
        expect(screen.queryByTestId('reparto-asignar-lote')).not.toBeInTheDocument();
        fireEvent.click(screen.getByTestId('check-reparto-21'));
        fireEvent.click(screen.getByTestId('check-reparto-22'));
        // El entregado no se puede marcar.
        expect(screen.getByTestId('check-reparto-24')).toBeDisabled();
        expect(screen.getByTestId('reparto-barra-lote')).toHaveTextContent('2 pedidos marcados');
        fireEvent.click(screen.getByTestId('reparto-asignar-lote'));
        expect(screen.getByTestId('asignar-guardar')).toBeDisabled();
        fireEvent.click(screen.getByTestId('motorizado-opcion-7'));
        fireEvent.click(screen.getByTestId('asignar-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/asignar', { comprobanteIds: [21, 22], repartidorId: 7 }));
        await waitFor(() => expect(alertMock).toHaveBeenCalledWith('2 pedidos asignados.', 'success'));
        await waitFor(() => expect(screen.queryByTestId('reparto-barra-lote')).not.toBeInTheDocument());
    });

    it('"Marcar todos" toma solo los que se pueden asignar; los omitidos se avisan', async () => {
        postMock.mockImplementationOnce(() => Promise.resolve({ data: { code: 1, data: { asignados: 2, omitidos: [{ comprobanteId: 23, motivo: 'Ya fue entregado' }] } } }));
        await abrir();
        fireEvent.click(screen.getByTestId('reparto-marcar-todos'));
        fireEvent.click(screen.getByTestId('reparto-asignar-lote'));
        fireEvent.click(screen.getByTestId('motorizado-opcion-8'));
        fireEvent.click(screen.getByTestId('asignar-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/asignar', { comprobanteIds: [21, 22, 23], repartidorId: 8 }));
        await waitFor(() => expect(alertMock).toHaveBeenCalledWith(expect.stringContaining('1 no se cambió: Ya fue entregado'), 'warning'));
    });

    it('cambiar el motorizado de una fila, o quitarlo', async () => {
        await abrir();
        fireEvent.click(within(filaDom(22)).getByTestId('accion-asignar'));
        // Viene marcado el actual.
        expect(screen.getByTestId('motorizado-opcion-8')).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(screen.getByTestId('motorizado-opcion-ninguno'));
        fireEvent.click(screen.getByTestId('asignar-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/asignar', { comprobanteIds: [22], repartidorId: null }));
    });

    it('el WhatsApp con el pedido solo sale para el motorizado sin usuario y abre wa.me con su celular', async () => {
        const abrirVentana = jest.spyOn(window, 'open').mockImplementation(() => null);
        await abrir();
        await waitFor(() => expect(within(filaDom(22)).getByTestId('accion-avisar')).toBeInTheDocument());
        expect(within(filaDom(23)).queryByTestId('accion-avisar')).not.toBeInTheDocument(); // Juan tiene usuario
        fireEvent.click(within(filaDom(22)).getByTestId('accion-avisar'));
        await waitFor(() => expect(abrirVentana).toHaveBeenCalled());
        const url = String(abrirVentana.mock.calls[0][0]);
        expect(url.startsWith('https://wa.me/51988777666?text=')).toBe(true);
        expect(decodeURIComponent(url)).toContain('✅ Ya está pagado');
        abrirVentana.mockRestore();
    });

    it('reprogramar manda fecha, turno y el motorizado solo si cambió', async () => {
        await abrir();
        fireEvent.click(within(filaDom(23)).getByTestId('accion-reprogramar'));
        fireEvent.change(screen.getByTestId('reprogramar-fecha'), { target: { value: '2026-11-30' } });
        fireEvent.change(screen.getByTestId('reprogramar-turno'), { target: { value: 'TARDE' } });
        fireEvent.click(screen.getByTestId('reprogramar-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/pedidos/23/reprogramar', { fechaEstimada: '2026-11-30', turnoEnvio: 'TARDE' }));
        await waitFor(() => expect(screen.queryByTestId('modal-reprogramar')).not.toBeInTheDocument());

        fireEvent.click(within(filaDom(23)).getByTestId('accion-reprogramar'));
        fireEvent.change(screen.getByTestId('reprogramar-fecha'), { target: { value: '2026-12-01' } });
        fireEvent.click(screen.getByTestId('motorizado-opcion-8'));
        fireEvent.click(screen.getByTestId('reprogramar-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/pedidos/23/reprogramar', { fechaEstimada: '2026-12-01', turnoEnvio: 'MANANA', repartidorId: 8 }));
    });

    it('devolver pide confirmación antes de mandar', async () => {
        await abrir();
        fireEvent.click(within(filaDom(21)).getByTestId('accion-devolver'));
        expect(screen.getByTestId('modal-devolver')).toHaveTextContent('no se puede deshacer');
        expect(postMock).not.toHaveBeenCalled();
        fireEvent.change(screen.getByTestId('devolver-nota'), { target: { value: 'cliente canceló' } });
        fireEvent.click(screen.getByTestId('devolver-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/pedidos/21/devolver', { nota: 'cliente canceló' }));
    });

    it('confirmar cobro muestra lo que declaró el motorizado y deja corregir el monto', async () => {
        await abrir();
        expect(within(filaDom(24)).getByTestId('fila-cobro')).toHaveTextContent('Declaró S/ 75.00 · Yape');
        expect(within(filaDom(21)).queryByTestId('accion-confirmar-cobro')).not.toBeInTheDocument();
        fireEvent.click(within(filaDom(24)).getByTestId('accion-confirmar-cobro'));
        expect(screen.getByTestId('cobro-declarado')).toHaveTextContent('Juan Moto declaró S/ 75.00 · Yape · Op. 0099');
        expect(screen.getByTestId('cobro-declarado')).toHaveTextContent('había que cobrar S/ 80.00');
        expect(screen.getByTestId('cobro-monto')).toHaveValue(75);
        expect(screen.getByTestId('cobro-referencia')).toHaveValue('0099');
        fireEvent.change(screen.getByTestId('cobro-monto'), { target: { value: '80' } });
        fireEvent.click(screen.getByTestId('cobro-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/pedidos/24/confirmar-cobro', { monto: 80, medio: 'YAPE', referencia: '0099' }));
        await waitFor(() => expect(alertMock).toHaveBeenCalledWith(expect.stringContaining('Cobro confirmado'), 'success'));
    });

    it('si el backend rechaza el cobro (N° de operación repetido) muestra su mensaje y no cierra', async () => {
        postMock.mockImplementationOnce(() => Promise.reject({ response: { status: 400, data: { message: 'El N° de operación 0099 ya fue usado.' } } }));
        await abrir();
        fireEvent.click(within(filaDom(24)).getByTestId('accion-confirmar-cobro'));
        fireEvent.click(screen.getByTestId('cobro-guardar'));
        await waitFor(() => expect(alertMock).toHaveBeenCalledWith('El N° de operación 0099 ya fue usado.', 'error'));
        expect(screen.getByTestId('dialogo-cobro')).toBeInTheDocument();
    });

    it('"Por confirmar cobro" deja solo las filas con cobro declarado', async () => {
        await abrir();
        fireEvent.click(screen.getByTestId('resumen-por-confirmar'));
        expect(screen.getAllByTestId(/^fila-reparto-\d+$/).map((n) => n.getAttribute('data-testid'))).toEqual(['fila-reparto-24']);
    });

    it('ver fotos: si la fila solo trae el conteo, las pide a las evidencias del despacho', async () => {
        getMock.mockImplementation((url: string) => {
            if (url.startsWith('/envio-despacho/comprobante/24/evidencias')) return Promise.resolve({ data: { code: 1, data: { evidencias: [{ id: 1, url: 'https://s3/a.jpg', etapa: 'ENTREGA' }] } } });
            if (url.startsWith('/reparto/jefe/motorizados')) return Promise.resolve({ data: { code: 1, data: MOTORIZADOS } });
            return Promise.resolve({ data: { code: 1, data: respuesta() } });
        });
        await abrir();
        fireEvent.click(within(filaDom(24)).getByTestId('accion-fotos'));
        const modal = await screen.findByTestId('modal-fotos');
        await waitFor(() => expect(within(modal).getByRole('img')).toHaveAttribute('src', 'https://s3/a.jpg'));
    });

    it('vacío y error tienen su estado', async () => {
        getMock.mockImplementation((url: string) => url.startsWith('/reparto/jefe/motorizados')
            ? Promise.resolve({ data: { code: 1, data: [] } })
            : Promise.resolve({ data: { code: 1, data: { ...respuesta(), data: [], porRepartidor: [] } } }));
        const { unmount } = render(<PanelJefeReparto />);
        expect(await screen.findByTestId('reparto-vacio')).toHaveTextContent('No hay pedidos de reparto propio para este día.');
        unmount();
        getMock.mockImplementation(() => Promise.reject({ response: { status: 500, data: { message: 'Se cayó.' } } }));
        render(<PanelJefeReparto />);
        expect(await screen.findByTestId('reparto-error')).toHaveTextContent('Se cayó.');
    });

    it('lo ve el usuario marcado como jefe; un vendedor o un motorizado son redirigidos sin llamar al API', async () => {
        auth = { rol: 'USUARIO_EMPRESA', jefeReparto: true, repartidorId: 3 };
        const { unmount } = render(<PanelJefeReparto />);
        await screen.findByTestId('reparto-jefe');
        expect(screen.getByTestId('reparto-ir-mis-entregas')).toHaveAttribute('href', '/administrador/mis-entregas');
        unmount();
        getMock.mockClear();

        auth = { rol: 'USUARIO_EMPRESA', permisos: ['ventas'] };
        const r2 = render(<PanelJefeReparto />);
        expect(screen.getByTestId('navigate')).toHaveTextContent('/administrador');
        r2.unmount();

        auth = { rol: 'USUARIO_EMPRESA', repartidorId: 7 };
        render(<PanelJefeReparto />);
        expect(screen.getByTestId('navigate')).toHaveTextContent('/administrador/mis-entregas');
        expect(getMock).not.toHaveBeenCalled();
    });
});

describe('Pago del flete al confirmar el cobro (Gastos de envío)', () => {
    const conPlan = () => { auth = { rol: 'ADMIN_EMPRESA', empresa: { plan: { features: { tieneGastosEnvio: true } } } }; };
    const filasConFlete = (costo: number | null) => {
        const r = respuesta();
        r.data = r.data.map((f: any) => (f.comprobanteId === 24 ? { ...f, costoCourier: costo } : f));
        getMock.mockImplementation((url: string) =>
            url.startsWith('/reparto/jefe/motorizados')
                ? Promise.resolve({ data: { code: 1, data: MOTORIZADOS } })
                : Promise.resolve({ data: { code: 1, data: r } }));
    };

    it('con el plan sale el campo con lo ya anotado y viaja con la confirmación', async () => {
        conPlan();
        filasConFlete(8);
        await abrir();
        fireEvent.click(within(filaDom(24)).getByTestId('accion-confirmar-cobro'));
        expect(screen.getByTestId('input-pago-flete')).toHaveValue(8);
        expect(screen.getByText(/Lo que le pagaste al motorizado por este envío/)).toBeInTheDocument();
        fireEvent.change(screen.getByTestId('input-pago-flete'), { target: { value: '12' } });
        fireEvent.click(screen.getByTestId('cobro-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/pedidos/24/confirmar-cobro', { monto: 75, medio: 'YAPE', referencia: '0099', pagoFlete: 12 }));
        await waitFor(() => expect(alertMock).toHaveBeenCalledWith(expect.stringContaining('y el flete (S/ 12.00) en el envío'), 'success'));
    });

    it('sin cambiarlo no se manda', async () => {
        conPlan();
        filasConFlete(8);
        await abrir();
        fireEvent.click(within(filaDom(24)).getByTestId('accion-confirmar-cobro'));
        fireEvent.click(screen.getByTestId('cobro-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/jefe/pedidos/24/confirmar-cobro', { monto: 75, medio: 'YAPE', referencia: '0099' }));
    });

    it('sin el plan no sale el campo', async () => {
        filasConFlete(8);
        await abrir();
        fireEvent.click(within(filaDom(24)).getByTestId('accion-confirmar-cobro'));
        expect(screen.queryByTestId('campo-pago-flete')).not.toBeInTheDocument();
    });
});
