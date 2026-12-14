/**
 * "Mis entregas" del motorizado: sus pedidos del día con lo pendiente arriba,
 * y las cuatro acciones contra el contrato (`/reparto/mis-entregas/*`).
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const entrega = (extra: any = {}) => ({
    comprobanteId: 11, referencia: 'NV01-00000011', situacion: 'ASIGNADO', estado: 'CONFIRMADO',
    destinatario: 'ROSA QA', telefono: '957039998', direccion: 'Mz B Lt 5', distrito: 'Ancón', provincia: 'Lima',
    referencia_direccion: 'Frente al parque', coordenadas: '-11.77,-77.17', fechaEstimada: '2026-11-28T12:00:00Z', turnoEnvio: 'MANANA',
    paquetes: 1, observaciones: null, aCobrar: 35, formaPagoCobro: 'YAPE', tipoVentaReparto: 'CONTRAENTREGA',
    cobro: null, noEntregado: null, items: [{ cantidad: 2, descripcion: 'Bisagra 3"' }], fotosEntrega: 0, entregadoEn: null,
    ...extra,
});

let datos: any[] = [];
const resumen = { pendientes: 2, enCamino: 0, entregados: 1, noEntregados: 0, cobradoDeclarado: 50 };
const getMock = jest.fn((_url: string): Promise<any> => Promise.resolve({ data: { code: 1, data: { repartidor: { id: 7, nombre: 'Juan Moto' }, data: datos, resumen } } }));
const patchMock = jest.fn((url: string, body: any): Promise<any> => {
    const id = Number(url.split('/')[3]);
    const situacion = body.estado === 'EN_CAMINO' ? 'EN_CAMINO' : 'ENTREGADO';
    datos = datos.map((e) => (e.comprobanteId === id ? { ...e, estado: body.estado, situacion } : e));
    return Promise.resolve({ data: { code: 1, data: datos.find((e) => e.comprobanteId === id) } });
});
const postMock = jest.fn((url: string, body: any): Promise<any> => {
    const id = Number(url.split('/')[3]);
    if (url.endsWith('/no-entregado')) {
        datos = datos.map((e) => (e.comprobanteId === id ? { ...e, estado: 'CONFIRMADO', situacion: 'NO_ENTREGADO', noEntregado: { en: 'x', motivo: body.motivo, motivoTexto: null, intentos: 1 } } : e));
    } else if (url.endsWith('/cobro')) {
        datos = datos.map((e) => (e.comprobanteId === id ? { ...e, cobro: { ...body, declaradoEn: '2026-11-28T15:00:00Z', confirmadoEn: null } } : e));
    } else if (url.endsWith('/evidencias')) {
        datos = datos.map((e) => (e.comprobanteId === id ? { ...e, fotosEntrega: 1 } : e));
        return Promise.resolve({ data: { code: 1, data: { evidencias: [{ id: 1, url: 'u' }] } } });
    }
    return Promise.resolve({ data: { code: 1, data: datos.find((e) => e.comprobanteId === id) } });
});
const alertMock = jest.fn();
let auth: any = { rol: 'USUARIO_EMPRESA', repartidorId: 7, jefeReparto: false, nombre: 'Juan' };

jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), patch: (u: string, b: any) => patchMock(u, b), post: (u: string, b: any) => postMock(u, b) } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: Object.assign(() => ({ alert: alertMock }), { getState: () => ({ alert: alertMock }) }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel?: any) => (sel ? sel({ auth }) : { auth }) }));
jest.mock('@/utils/fotoParaSubir', () => ({ prepararFoto: jest.fn((f: File) => Promise.resolve(new File(['chica'], 'chica.jpg', { type: 'image/jpeg' }))) }));
jest.mock('react-router-dom', () => ({ Navigate: (p: any) => <div data-testid="navigate">{p.to}</div> }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));

import MisEntregasPage from '../MisEntregasPage';
import { prepararFoto } from '@/utils/fotoParaSubir';

const tarjeta = (id: number) => screen.getByTestId(`entrega-${id}`);

beforeEach(() => {
    jest.clearAllMocks();
    auth = { rol: 'USUARIO_EMPRESA', repartidorId: 7, jefeReparto: false, nombre: 'Juan' };
    datos = [
        entrega({ comprobanteId: 13, referencia: 'NV01-00000013', situacion: 'ENTREGADO', estado: 'ENTREGADO', aCobrar: 0, destinatario: 'YA ENTREGADO' }),
        entrega({ comprobanteId: 11 }),
        entrega({ comprobanteId: 12, referencia: 'NV01-00000012', situacion: 'EN_CAMINO', estado: 'EN_CAMINO', aCobrar: 0, coordenadas: null, destinatario: 'LUIS QA' }),
    ];
});

describe('Mis entregas', () => {
    it('pide las de hoy y muestra lo pendiente, con lo que está en la calle arriba', async () => {
        render(<MisEntregasPage />);
        await screen.findByTestId('entrega-11');
        expect(getMock).toHaveBeenCalledWith(expect.stringMatching(/^\/reparto\/mis-entregas\?fecha=\d{4}-\d{2}-\d{2}&ver=TODAS$/));
        const ids = screen.getAllByTestId(/^entrega-\d+$/).map((n) => n.getAttribute('data-testid'));
        expect(ids).toEqual(['entrega-12', 'entrega-11']);
        expect(screen.getByTestId('tab-pendientes')).toHaveTextContent('Pendientes (2)');
        expect(screen.getByTestId('tab-hechas')).toHaveTextContent('Hechas (1)');
        expect(screen.getByTestId('resumen-entregados')).toHaveTextContent('1');
        expect(screen.getByTestId('resumen-cobrado')).toHaveTextContent('S/ 50.00');
    });

    it('la tarjeta trae lo que cobra en grande, teléfono, WhatsApp, mapa por coordenadas y los productos', async () => {
        render(<MisEntregasPage />);
        const t = within(await screen.findByTestId('entrega-11'));
        expect(t.getByTestId('entrega-a-cobrar')).toHaveTextContent('S/ 35.00');
        expect(t.getByTestId('link-llamar')).toHaveAttribute('href', 'tel:957039998');
        expect(t.getByTestId('link-whatsapp')).toHaveAttribute('href', 'https://wa.me/51957039998');
        expect(t.getByTestId('link-como-llegar')).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=-11.77%2C-77.17');
        expect(t.getByTestId('entrega-items')).toHaveTextContent('2× Bisagra 3"');
        // Sin coordenadas, por el texto de la dirección.
        expect(within(tarjeta(12)).getByTestId('link-como-llegar').getAttribute('href')).toContain(encodeURIComponent('Mz B Lt 5, Ancón, Lima'));
    });

    it('"Salir a entregar" pide confirmar y marca EN_CAMINO', async () => {
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-11')).getByTestId('btn-en-camino'));
        expect(patchMock).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('confirmar-si'));
        await waitFor(() => expect(patchMock).toHaveBeenCalledWith('/reparto/mis-entregas/11/estado', { estado: 'EN_CAMINO' }));
        await waitFor(() => expect(within(tarjeta(11)).getByTestId('entrega-situacion')).toHaveTextContent('En camino'));
        expect(within(tarjeta(11)).queryByTestId('btn-en-camino')).not.toBeInTheDocument();
        expect(within(tarjeta(11)).getByTestId('btn-no-entregado')).toBeInTheDocument();
    });

    it('cancelar la confirmación no manda nada', async () => {
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-11')).getByTestId('btn-en-camino'));
        fireEvent.click(screen.getByTestId('confirmar-no'));
        expect(screen.queryByTestId('dialogo-confirmar')).not.toBeInTheDocument();
        expect(patchMock).not.toHaveBeenCalled();
    });

    it('"Entregado" sin foto la pide primero, pero deja continuar sin ella', async () => {
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-12')).getByTestId('btn-entregado'));
        expect(screen.getByTestId('entregar-pedir-foto')).toBeInTheDocument();
        expect(screen.getByTestId('confirmar-si')).toHaveTextContent('Entregar sin foto');
        fireEvent.click(screen.getByTestId('confirmar-si'));
        await waitFor(() => expect(patchMock).toHaveBeenCalledWith('/reparto/mis-entregas/12/estado', { estado: 'ENTREGADO' }));
        // Pasa a Hechas y sale de Pendientes.
        await waitFor(() => expect(screen.queryByTestId('entrega-12')).not.toBeInTheDocument());
        fireEvent.click(screen.getByTestId('tab-hechas'));
        expect(tarjeta(12)).toHaveAttribute('data-situacion', 'ENTREGADO');
    });

    it('la foto tomada en el diálogo se reduce antes de subir y habilita "Sí, entregado"', async () => {
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-12')).getByTestId('btn-entregado'));
        const foto = new File(['grande'], 'IMG_1.heic', { type: 'image/heic' });
        fireEvent.change(screen.getByTestId('entregar-input-foto'), { target: { files: [foto] } });
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/mis-entregas/12/evidencias', expect.any(FormData)));
        expect(prepararFoto).toHaveBeenCalledWith(foto);
        const fd: FormData = postMock.mock.calls[0][1];
        expect((fd.getAll('fotos')[0] as File).name).toBe('chica.jpg');
        await waitFor(() => expect(screen.getByTestId('confirmar-si')).toHaveTextContent('Sí, entregado'));
        expect(screen.getByTestId('entregar-con-foto')).toBeInTheDocument();
    });

    it('al entregar un contraentrega sin cobro declarado, pide registrar el cobro con el monto ya puesto', async () => {
        datos = [entrega({ comprobanteId: 11, situacion: 'EN_CAMINO', estado: 'EN_CAMINO', fotosEntrega: 1 })];
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-11')).getByTestId('btn-entregado'));
        fireEvent.click(screen.getByTestId('confirmar-si'));
        await screen.findByTestId('dialogo-cobro');
        expect(screen.getByTestId('cobro-monto')).toHaveValue(35);
        // Yape (lo acordado en la venta) viene elegido y pide N° de operación.
        expect(screen.getByTestId('cobro-medio-YAPE')).toHaveAttribute('aria-pressed', 'true');
        fireEvent.change(screen.getByTestId('cobro-referencia'), { target: { value: '00123456' } });
        fireEvent.click(screen.getByTestId('cobro-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/mis-entregas/11/cobro', { monto: 35, medio: 'YAPE', referencia: '00123456' }));
        await waitFor(() => expect(screen.queryByTestId('dialogo-cobro')).not.toBeInTheDocument());
    });

    it('"Registrar cobro" en efectivo no pide ni manda N° de operación', async () => {
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-11')).getByTestId('btn-cobro'));
        fireEvent.click(screen.getByTestId('cobro-medio-EFECTIVO'));
        expect(screen.queryByTestId('cobro-referencia')).not.toBeInTheDocument();
        fireEvent.change(screen.getByTestId('cobro-monto'), { target: { value: '30' } });
        fireEvent.click(screen.getByTestId('cobro-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/mis-entregas/11/cobro', { monto: 30, medio: 'EFECTIVO' }));
        await waitFor(() => expect(within(tarjeta(11)).getByTestId('entrega-cobro-declarado')).toHaveTextContent('Cobraste S/ 30.00'));
    });

    it('cobro sin monto no se envía', async () => {
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-11')).getByTestId('btn-cobro'));
        fireEvent.change(screen.getByTestId('cobro-monto'), { target: { value: '' } });
        fireEvent.click(screen.getByTestId('cobro-guardar'));
        expect(screen.getByTestId('cobro-error')).toHaveTextContent('Escribe cuánto cobraste.');
        expect(postMock).not.toHaveBeenCalled();
    });

    it('"No se pudo entregar" solo aparece en camino, exige motivo y con OTRO exige la nota', async () => {
        render(<MisEntregasPage />);
        await screen.findByTestId('entrega-11');
        expect(within(tarjeta(11)).queryByTestId('btn-no-entregado')).not.toBeInTheDocument();
        fireEvent.click(within(tarjeta(12)).getByTestId('btn-no-entregado'));
        fireEvent.click(screen.getByTestId('no-entregado-guardar'));
        expect(screen.getByTestId('no-entregado-error')).toHaveTextContent('Elige el motivo.');
        fireEvent.click(screen.getByTestId('motivo-OTRO'));
        fireEvent.click(screen.getByTestId('no-entregado-guardar'));
        expect(screen.getByTestId('no-entregado-error')).toHaveTextContent('Escribe qué pasó.');
        expect(postMock).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId('motivo-CLIENTE_AUSENTE'));
        fireEvent.change(screen.getByTestId('no-entregado-nota'), { target: { value: 'toqué 3 veces' } });
        fireEvent.click(screen.getByTestId('no-entregado-guardar'));
        await waitFor(() => expect(postMock).toHaveBeenCalledWith('/reparto/mis-entregas/12/no-entregado', { motivo: 'CLIENTE_AUSENTE', nota: 'toqué 3 veces' }));
        fireEvent.click(screen.getByTestId('tab-hechas'));
        await waitFor(() => expect(within(tarjeta(12)).getByTestId('entrega-no-entregado')).toHaveTextContent('No entregado: No había nadie'));
        // Puede volver a salir con el mismo pedido.
        expect(within(tarjeta(12)).getByTestId('btn-en-camino')).toHaveTextContent('Volver a salir');
    });

    it('si el backend rechaza (400), muestra su mensaje y no cambia la tarjeta', async () => {
        patchMock.mockImplementationOnce(() => Promise.reject({ response: { status: 400, data: { message: 'Este pedido ya fue entregado.' } } }));
        render(<MisEntregasPage />);
        fireEvent.click(within(await screen.findByTestId('entrega-11')).getByTestId('btn-en-camino'));
        fireEvent.click(screen.getByTestId('confirmar-si'));
        await waitFor(() => expect(alertMock).toHaveBeenCalledWith('Este pedido ya fue entregado.', 'error'));
        expect(within(tarjeta(11)).getByTestId('entrega-situacion')).toHaveTextContent('Asignado');
    });

    it('día sin entregas y error de carga tienen su pantalla', async () => {
        datos = [];
        const { unmount } = render(<MisEntregasPage />);
        expect(await screen.findByTestId('mis-entregas-vacio')).toHaveTextContent('No tienes entregas para este día.');
        unmount();
        getMock.mockImplementationOnce(() => Promise.reject({ response: { status: 403, data: { message: 'No eres motorizado.' } } }));
        render(<MisEntregasPage />);
        expect(await screen.findByTestId('mis-entregas-error')).toHaveTextContent('No eres motorizado.');
    });

    it('cambiar la fecha vuelve a pedir', async () => {
        render(<MisEntregasPage />);
        await screen.findByTestId('entrega-11');
        fireEvent.change(screen.getByTestId('mis-entregas-fecha'), { target: { value: '2026-11-27' } });
        await waitFor(() => expect(getMock).toHaveBeenCalledWith('/reparto/mis-entregas?fecha=2026-11-27&ver=TODAS'));
    });

    it('quien no tiene repartidor vinculado no ve la pantalla ni llama al API', () => {
        auth = { rol: 'USUARIO_EMPRESA', permisos: ['comprobantes'] };
        render(<MisEntregasPage />);
        expect(screen.getByTestId('navigate')).toHaveTextContent('/administrador');
        expect(screen.queryByTestId('mis-entregas')).not.toBeInTheDocument();
        expect(getMock).not.toHaveBeenCalled();
    });
});
