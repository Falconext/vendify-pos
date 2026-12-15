/**
 * Clave inicial: el servidor ya no usa una clave fija. Al crear un
 * distribuidor, un cliente de distribuidor sin clave, o el administrador de
 * una empresa sin clave, la genera y la devuelve UNA vez como `claveInicial`.
 * Los stores la entregan a la pantalla y no la guardan.
 */
const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockApiPut = jest.fn();

jest.mock('../../utils/fetch', () => ({
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
    del: jest.fn(),
}));

jest.mock('../../utils/apiClient', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: (...a: unknown[]) => mockApiPut(...a),
        patch: jest.fn(),
        delete: jest.fn(),
    },
}));

import { useResellerStore } from '../resellers';
import { useResellerPanelStore } from '../reseller-panel';
import { useEmpresasStore } from '../empresas';
import { leerClaveInicial } from '../../utils/claveInicial';

beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue({ code: 1, success: true, data: [] });
});

describe('leerClaveInicial', () => {
    it('devuelve usuario y clave cuando el servidor la manda', () => {
        expect(leerClaveInicial({ id: 1, claveInicial: 'Xk7-pQ2m' }, 'ana@demo.pe')).toEqual({ usuario: 'ana@demo.pe', clave: 'Xk7-pQ2m' });
    });

    it('usa el correo de la respuesta si no se le pasa uno', () => {
        expect(leerClaveInicial({ email: 'r@demo.pe', claveInicial: 'abc12345' })).toEqual({ usuario: 'r@demo.pe', clave: 'abc12345' });
    });

    it('devuelve null con un servidor anterior o valores raros', () => {
        expect(leerClaveInicial({ id: 1 }, 'ana@demo.pe')).toBeNull();
        expect(leerClaveInicial({ claveInicial: '' })).toBeNull();
        expect(leerClaveInicial({ claveInicial: 123 })).toBeNull();
        expect(leerClaveInicial(undefined)).toBeNull();
    });
});

describe('crear distribuidor', () => {
    it('entrega la clave inicial que vino en la respuesta', async () => {
        mockPost.mockResolvedValue({ code: 1, success: true, message: 'OK', data: { id: 9, email: 'dist@demo.pe', claveInicial: 'Rt5-wZ8a' } });
        const r = await useResellerStore.getState().createReseller({ nombre: 'Dist', email: 'dist@demo.pe' });
        expect(mockPost).toHaveBeenCalledWith('resellers', { nombre: 'Dist', email: 'dist@demo.pe' });
        expect(r).toEqual({ success: true, claveInicial: { usuario: 'dist@demo.pe', clave: 'Rt5-wZ8a' } });
    });

    it('con un servidor anterior no entrega clave', async () => {
        mockPost.mockResolvedValue({ code: 1, success: true, data: { id: 9, email: 'dist@demo.pe' } });
        const r = await useResellerStore.getState().createReseller({ nombre: 'Dist', email: 'dist@demo.pe' });
        expect(r).toEqual({ success: true, claveInicial: null });
    });

    it('si falla no entrega clave', async () => {
        mockPost.mockResolvedValue({ success: false, error: 'El usuario con este email ya existe en el sistema.' });
        const r = await useResellerStore.getState().createReseller({ email: 'dist@demo.pe' });
        expect(r.success).toBe(false);
        expect(r.claveInicial).toBeUndefined();
    });
});

describe('crear cliente del distribuidor', () => {
    it('sin clave escrita: entrega la que generó el servidor', async () => {
        mockPost.mockResolvedValue({ code: 1, success: true, data: { id: 20, ruc: '20123456789', claveInicial: 'Mn3-bV6c' } });
        const r = await useResellerPanelStore.getState().createCliente(4, { rut: '20123456789', email: 'admin@cliente.pe', password: '' });
        expect(mockPost).toHaveBeenCalledWith('resellers/4/clientes', expect.objectContaining({ email: 'admin@cliente.pe' }));
        expect(r).toEqual({ success: true, claveInicial: { usuario: 'admin@cliente.pe', clave: 'Mn3-bV6c' } });
    });

    it('con clave escrita por el distribuidor: no hay nada que mostrar', async () => {
        mockPost.mockResolvedValue({ code: 1, success: true, data: { id: 20, ruc: '20123456789' } });
        const r = await useResellerPanelStore.getState().createCliente(4, { email: 'admin@cliente.pe', password: 'MiClave2026' });
        expect(r).toEqual({ success: true, claveInicial: null });
    });
});

describe('actualizar empresa (crea el administrador sin clave)', () => {
    it('entrega la clave y no la deja guardada en el store', async () => {
        mockApiPut.mockResolvedValue({ data: { code: 1, message: 'Empresa actualizada correctamente', data: { id: 7, ruc: '20123456789', claveInicial: 'Qp9-xL4d' } } });
        useEmpresasStore.setState({ empresas: [{ id: 7, ruc: '20123456789' } as any] });
        const r = await useEmpresasStore.getState().actualizarEmpresa({ id: 7, usuario: { email: 'nuevo@empresa.pe' } } as any);
        expect(r).toEqual({ claveInicial: { usuario: 'nuevo@empresa.pe', clave: 'Qp9-xL4d' } });
        const estado = useEmpresasStore.getState();
        expect((estado.empresa as any).claveInicial).toBeUndefined();
        expect((estado.empresas[0] as any).claveInicial).toBeUndefined();
        expect(JSON.stringify(estado)).not.toContain('Qp9-xL4d');
    });

    it('con un servidor anterior no entrega clave', async () => {
        mockApiPut.mockResolvedValue({ data: { code: 1, data: { id: 7, ruc: '20123456789' } } });
        const r = await useEmpresasStore.getState().actualizarEmpresa({ id: 7 } as any);
        expect(r).toEqual({ claveInicial: null });
    });
});
