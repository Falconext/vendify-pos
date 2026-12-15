/**
 * Pantalla de distribuidores: tras crear uno, la clave que generó el servidor
 * queda disponible para el aviso; con un servidor anterior no aparece nada.
 */
import { act, renderHook } from '@testing-library/react';

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock('@/utils/fetch', () => ({
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: jest.fn(),
}));

import { useResellersViewModel } from '../useResellersViewModel';

const evento = { preventDefault: jest.fn() } as any;
const escribir = (name: string, value: string) => ({ target: { name, value } }) as any;

beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue({ code: 1, success: true, data: [] });
});

describe('crear distribuidor desde la pantalla', () => {
    it('guarda la clave inicial para mostrarla y la suelta al cerrar el aviso', async () => {
        mockPost.mockResolvedValue({ code: 1, success: true, data: { id: 3, email: 'dist@demo.pe', claveInicial: 'Rt5-wZ8a' } });
        const { result } = renderHook(() => useResellersViewModel());
        await act(async () => { result.current.openCreateModal(); });
        await act(async () => { result.current.handleCreateChange(escribir('email', 'dist@demo.pe')); });
        await act(async () => { await result.current.handleCreateSubmit(evento); });

        expect(result.current.isCreateModalOpen).toBe(false);
        expect(result.current.claveInicial).toEqual({ usuario: 'dist@demo.pe', clave: 'Rt5-wZ8a' });

        await act(async () => { result.current.cerrarClaveInicial(); });
        expect(result.current.claveInicial).toBeNull();
    });

    it('con un servidor anterior no hay clave que mostrar', async () => {
        mockPost.mockResolvedValue({ code: 1, success: true, data: { id: 3, email: 'dist@demo.pe' } });
        const { result } = renderHook(() => useResellersViewModel());
        await act(async () => { result.current.openCreateModal(); });
        await act(async () => { await result.current.handleCreateSubmit(evento); });
        expect(result.current.claveInicial).toBeNull();
    });
});
