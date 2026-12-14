/**
 * `/administrador/*`: el motorizado (usuario de reparto) no entra a
 * AdminLayout —que abre notificaciones y widgets que el backend le cierra—,
 * sino a un armazón mínimo, y cualquier otra ruta lo devuelve a sus entregas.
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

let auth: any = null;
const logout = jest.fn();
jest.mock('@/zustand/auth', () => ({
    useAuthStore: Object.assign((sel?: any) => (sel ? sel({ auth }) : { auth }), { getState: () => ({ logout }) }),
}));
jest.mock('@/zustand/theme', () => ({ useThemeStore: (sel?: any) => (sel ? sel({ initTheme: jest.fn() }) : { initTheme: jest.fn() }) }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/layouts/AdminLayout', () => {
    const { Outlet } = jest.requireActual('react-router-dom');
    return { __esModule: true, default: () => <div data-testid="admin-layout"><Outlet /></div> };
});

import PanelSegunUsuario from '@/app/PanelSegunUsuario';

const Donde = () => <span data-testid="ruta">{useLocation().pathname}</span>;
const montar = (ruta: string) => render(
    <MemoryRouter initialEntries={[ruta]}>
        <Donde />
        <Routes>
            <Route path="/login" element={<div data-testid="login" />} />
            <Route path="/administrador" element={<PanelSegunUsuario />}>
                <Route index element={<div data-testid="inicio" />} />
                <Route path="ventas" element={<div data-testid="ventas" />} />
                <Route path="mis-entregas" element={<div data-testid="pagina-mis-entregas" />} />
            </Route>
        </Routes>
    </MemoryRouter>,
);

const motorizado = { rol: 'USUARIO_EMPRESA', repartidorId: 7, jefeReparto: false, nombre: 'Juan', repartidor: { id: 7, nombre: 'Juan Moto' }, empresa: { nombreComercial: 'Punto Ferretero' } };

beforeEach(() => { jest.clearAllMocks(); });

describe('PanelSegunUsuario', () => {
    it('el motorizado que entra a /administrador cae en Mis entregas, sin AdminLayout', () => {
        auth = motorizado;
        montar('/administrador');
        expect(screen.getByTestId('ruta')).toHaveTextContent('/administrador/mis-entregas');
        expect(screen.getByTestId('layout-motorizado')).toBeInTheDocument();
        expect(screen.getByTestId('pagina-mis-entregas')).toBeInTheDocument();
        expect(screen.queryByTestId('admin-layout')).not.toBeInTheDocument();
        expect(screen.getByTestId('layout-motorizado')).toHaveTextContent('Punto Ferretero');
        expect(screen.getByTestId('layout-motorizado')).toHaveTextContent('Juan Moto');
    });

    it('cualquier otra pantalla del panel lo devuelve a Mis entregas', () => {
        auth = motorizado;
        montar('/administrador/ventas');
        expect(screen.getByTestId('ruta')).toHaveTextContent('/administrador/mis-entregas');
        expect(screen.queryByTestId('ventas')).not.toBeInTheDocument();
    });

    it('puede cerrar sesión desde su cabecera', () => {
        auth = motorizado;
        montar('/administrador/mis-entregas');
        fireEvent.click(screen.getByTestId('motorizado-salir'));
        expect(logout).toHaveBeenCalled();
        expect(screen.getByTestId('ruta')).toHaveTextContent('/login');
    });

    it('el resto (admin, vendedor, jefe que también reparte) usa AdminLayout y no se le mueve', () => {
        auth = { rol: 'ADMIN_EMPRESA' };
        const a = montar('/administrador/ventas');
        expect(screen.getByTestId('admin-layout')).toBeInTheDocument();
        expect(screen.getByTestId('ventas')).toBeInTheDocument();
        a.unmount();

        auth = { rol: 'USUARIO_EMPRESA', jefeReparto: true, repartidorId: 7 };
        montar('/administrador/mis-entregas');
        expect(screen.getByTestId('admin-layout')).toBeInTheDocument();
        expect(screen.getByTestId('pagina-mis-entregas')).toBeInTheDocument();
        expect(screen.queryByTestId('layout-motorizado')).not.toBeInTheDocument();
    });
});
