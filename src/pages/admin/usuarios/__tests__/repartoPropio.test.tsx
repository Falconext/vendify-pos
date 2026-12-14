/**
 * Usuarios → modal: "Jefe de reparto" y "Motorizado: vincular con repartidor".
 * Solo el administrador los ve y los manda (`jefeReparto`, `repartidorId`).
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const createUser = jest.fn().mockResolvedValue(undefined);
const updateUser = jest.fn().mockResolvedValue(undefined);
let auth: any = { rol: 'ADMIN_EMPRESA', empresa: { producto: 'facturacion' } };
const MOTORIZADOS = [
    { id: 7, nombre: 'Juan Moto', activo: true, usuario: { id: 5, nombre: 'Juan Pérez', email: 'j@x.pe' } },
    { id: 8, nombre: 'Pedro Libre', activo: true, usuario: null },
];

jest.mock('@/utils/fetch', () => ({ get: jest.fn().mockResolvedValue({ data: { disponible: true } }), post: jest.fn(), put: jest.fn(), patch: jest.fn(), del: jest.fn() }));
jest.mock('@/pages/admin/reparto/repartoApi', () => ({ listarMotorizados: jest.fn(() => Promise.resolve(MOTORIZADOS)) }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/Modal', () => ({ __esModule: true, default: ({ children, isOpenModal }: any) => (isOpenModal ? <div>{children}</div> : null) }));
jest.mock('@/zustand/users', () => ({ useUsersStore: () => ({ createUser, updateUser, loading: false }), MODULOS_SISTEMA: [] }));
jest.mock('@/zustand/modulos', () => ({ useModulosStore: () => ({ modulos: [], getAllModulos: jest.fn() }) }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: jest.fn() }) }));
jest.mock('@/zustand/sedes', () => ({ useSedesStore: () => ({ sedes: [{ id: 1, nombre: 'Principal', activo: true, esPrincipal: true }], listarSedes: jest.fn() }) }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => ({ auth }) }));

import ModalUsuario from '../ModalUsuario';
import { listarMotorizados } from '@/pages/admin/reparto/repartoApi';

const usuario = (extra: any = {}) => ({
    id: 5, nombre: 'Juan Pérez', email: 'juan@x.pe', dni: '', celular: '', rol: 'USUARIO_EMPRESA', estado: 'ACTIVO',
    permisos: [], sedes: [{ id: 1, nombre: 'Principal' }], subModulos: [], jefeReparto: false, repartidorId: null, ...extra,
});
const editar = (u: any) => render(<ModalUsuario isOpen onClose={jest.fn()} isEdit user={u} />);
const guardar = (container: HTMLElement) => fireEvent.submit(container.querySelector('form')!);

beforeEach(() => { jest.clearAllMocks(); auth = { rol: 'ADMIN_EMPRESA', empresa: { producto: 'facturacion' } }; });

describe('Usuarios · reparto propio', () => {
    it('lista los motorizados: "Ninguno", los libres y los ya vinculados a otro usuario (bloqueados)', async () => {
        editar(usuario({ id: 99 }));
        const select = await screen.findByTestId('usuario-repartidor');
        await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(3));
        const opciones = Array.from(select.querySelectorAll('option')) as HTMLOptionElement[];
        expect(opciones[0].textContent).toBe('Ninguno');
        expect(opciones[1].textContent).toBe('Juan Moto — ya vinculado a Juan Pérez');
        expect(opciones[1].disabled).toBe(true);
        expect(opciones[2].textContent).toBe('Pedro Libre');
        expect(opciones[2].disabled).toBe(false);
    });

    it('el repartidor del propio usuario no sale como "ya vinculado"', async () => {
        editar(usuario({ repartidorId: 7 }));
        const select = await screen.findByTestId('usuario-repartidor') as HTMLSelectElement;
        await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(3));
        expect(select.value).toBe('7');
        expect((select.querySelectorAll('option')[1] as HTMLOptionElement).disabled).toBe(false);
        expect(screen.getByTestId('usuario-repartidor-nota')).toHaveTextContent('Este usuario solo verá sus entregas.');
    });

    it('vincular un motorizado lo manda al guardar, sin exigir módulos', async () => {
        const { container } = editar(usuario());
        const select = await screen.findByTestId('usuario-repartidor');
        await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(3));
        fireEvent.change(select, { target: { value: '8' } });
        expect(screen.getByTestId('usuario-repartidor-nota')).toHaveTextContent('Este usuario solo verá sus entregas.');
        guardar(container);
        await waitFor(() => expect(updateUser).toHaveBeenCalledWith(5, expect.objectContaining({ repartidorId: 8, jefeReparto: false })));
    });

    it('"Ninguno" manda repartidorId null para desvincular', async () => {
        const { container } = editar(usuario({ repartidorId: 7, permisos: ['ventas'] }));
        const select = await screen.findByTestId('usuario-repartidor');
        await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(3));
        fireEvent.change(select, { target: { value: '' } });
        guardar(container);
        await waitFor(() => expect(updateUser).toHaveBeenCalledWith(5, expect.objectContaining({ repartidorId: null })));
    });

    it('el interruptor "Jefe de reparto" viaja como jefeReparto', async () => {
        const { container } = editar(usuario({ permisos: ['ventas'] }));
        const jefe = await screen.findByTestId('usuario-jefe-reparto') as HTMLInputElement;
        expect(jefe.checked).toBe(false);
        fireEvent.click(jefe);
        expect(jefe.checked).toBe(true);
        guardar(container);
        await waitFor(() => expect(updateUser).toHaveBeenCalledWith(5, expect.objectContaining({ jefeReparto: true, repartidorId: null })));
    });

    it('quien no es administrador no ve los controles, no pide los motorizados y no manda los campos', async () => {
        auth = { rol: 'USUARIO_EMPRESA', empresa: { producto: 'facturacion' } };
        const { container } = editar(usuario({ permisos: ['ventas'], jefeReparto: true, repartidorId: 7 }));
        expect(screen.queryByTestId('usuario-jefe-reparto')).not.toBeInTheDocument();
        expect(screen.queryByTestId('usuario-repartidor')).not.toBeInTheDocument();
        expect(listarMotorizados).not.toHaveBeenCalled();
        guardar(container);
        await waitFor(() => expect(updateUser).toHaveBeenCalled());
        const enviado = updateUser.mock.calls[0][1];
        expect(enviado).not.toHaveProperty('jefeReparto');
        expect(enviado).not.toHaveProperty('repartidorId');
    });
});
