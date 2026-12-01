import { act, renderHook, waitFor } from '@testing-library/react';
import { get } from '@/utils/fetch';
import { useAuditoriaViewModel } from '../useAuditoriaViewModel';

jest.mock('@/utils/fetch', () => ({ get: jest.fn() }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: jest.fn() }) }));
jest.mock('@/hooks/useDebounce', () => ({ useDebounce: (v: unknown) => v }));
jest.mock('@/utils/fechaLima', () => ({ hoyLima: () => '2026-12-01' }));

const registro = (id: number) => ({
    id,
    usuarioId: 7,
    usuarioNombre: 'Ana',
    modulo: 'PRODUCTOS',
    accion: 'EDITAR',
    entidad: 'producto',
    entidadId: '11',
    descripcion: 'Cambió el precio de "Polo" de S/ 50.00 a S/ 35.00',
    antes: { precioUnitario: 50 },
    despues: { precioUnitario: 35 },
    ip: null,
    creadoEn: '2026-12-01T15:00:00.000Z',
});

const responder = (total = 45) =>
    (get as jest.Mock).mockImplementation((ruta: string) =>
        Promise.resolve(
            ruta.startsWith('auditoria/filtros')
                ? { success: true, data: { modulos: [], usuarios: [{ id: 7, nombre: 'Ana' }] } }
                : { success: true, data: { registros: [registro(2), registro(1)], paginacion: { page: 1, limit: 20, total, totalPages: 3 } } },
        ),
    );

const ultimaLista = () =>
    (get as jest.Mock).mock.calls.map((c) => c[0] as string).filter((r) => r.startsWith('auditoria?')).pop() as string;

beforeEach(() => {
    jest.clearAllMocks();
    responder();
});

describe('Auditoría · filtros y páginas', () => {
    it('abre con los últimos 7 días y trae la primera página', async () => {
        const { result } = renderHook(() => useAuditoriaViewModel());
        await waitFor(() => expect(result.current.cargando).toBe(false));
        const q = new URLSearchParams(ultimaLista().split('?')[1]);
        expect(q.get('fechaInicio')).toBe('2026-11-25');
        expect(q.get('fechaFin')).toBe('2026-12-01');
        expect(q.get('page')).toBe('1');
        expect(q.get('modulo')).toBeNull();
        expect(result.current.registros).toHaveLength(2);
        expect(result.current.total).toBe(45);
        expect(result.current.paginas).toEqual([1, 2, 3]);
        expect(result.current.usuarios).toEqual([{ id: 7, nombre: 'Ana' }]);
    });

    it('filtrar estando en la página 3 vuelve a la 1', async () => {
        const { result } = renderHook(() => useAuditoriaViewModel());
        await waitFor(() => expect(result.current.cargando).toBe(false));
        act(() => result.current.acciones.setPagina(3));
        await waitFor(() => expect(ultimaLista()).toContain('page=3'));
        act(() => result.current.acciones.cambiarFiltro('modulo', 'CAJA'));
        await waitFor(() => expect(ultimaLista()).toContain('modulo=CAJA'));
        expect(ultimaLista()).toContain('page=1');
        expect(result.current.pagina).toBe(1);
    });

    it('la fecha del calendario (DD/MM/YYYY) viaja como YYYY-MM-DD; una a medio escribir se ignora', async () => {
        const { result } = renderHook(() => useAuditoriaViewModel());
        await waitFor(() => expect(result.current.cargando).toBe(false));
        act(() => result.current.acciones.cambiarFecha('15/11/2026', 'fechaInicio'));
        await waitFor(() => expect(ultimaLista()).toContain('fechaInicio=2026-11-15'));
        const llamadas = (get as jest.Mock).mock.calls.length;
        act(() => result.current.acciones.cambiarFecha('15/1', 'fechaInicio'));
        expect(result.current.filtros.fechaInicio).toBe('2026-11-15');
        expect((get as jest.Mock).mock.calls.length).toBe(llamadas);
    });

    it('buscar y limpiar', async () => {
        const { result } = renderHook(() => useAuditoriaViewModel());
        await waitFor(() => expect(result.current.cargando).toBe(false));
        act(() => result.current.acciones.cambiarBusqueda('  yape '));
        await waitFor(() => expect(ultimaLista()).toContain('search=yape'));
        act(() => result.current.acciones.limpiar());
        await waitFor(() => expect(ultimaLista()).not.toContain('search='));
        expect(result.current.busqueda).toBe('');
    });

    it('si el servidor falla, la lista queda vacía y no se rompe', async () => {
        (get as jest.Mock).mockResolvedValue({ success: false, error: 'sin permiso' });
        const { result } = renderHook(() => useAuditoriaViewModel());
        await waitFor(() => expect(result.current.cargando).toBe(false));
        expect(result.current.registros).toEqual([]);
        expect(result.current.total).toBe(0);
        expect(result.current.paginas).toEqual([]);
    });
});
