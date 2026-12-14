/**
 * Paquete calculado de los productos (PUNTO FERRETERO 28-11): al coordinar el
 * envío por Shalom, el peso, las medidas y el tamaño se cargan solos desde la
 * ficha de los productos del carrito, sin pisar lo que el asesor escribió.
 */
import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const getUbigeos = jest.fn();
jest.mock('@/zustand/extentions', () => ({ useExtentionsStore: () => ({ ubigeos: [
    { codigo: '150102', departamento: 'Lima', provincia: 'Lima ', distrito: 'Ancón' },
    { codigo: '150103', departamento: 'Lima', provincia: 'Lima ', distrito: 'Ate' },
    { codigo: '040103', departamento: 'Arequipa', provincia: 'Arequipa', distrito: 'Cayma' },
], getUbigeos }) }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: jest.fn() }) }));
// En Vendify estas pantallas leen la sesión: se simula un administrador.
jest.mock('@/zustand/auth', () => ({ useAuthStore: Object.assign((sel?: any) => { const st = { auth: { rol: 'ADMIN_EMPRESA' } }; return sel ? sel(st) : st; }, { getState: () => ({ auth: { rol: 'ADMIN_EMPRESA' } }) }) }));
jest.mock('@/zustand/repartidores', () => ({ useRepartidoresStore: () => ({ repartidores: [{ id: 7, nombre: 'PEDRO MOTO', celular: '999', sede: null }], fetchRepartidores: () => Promise.resolve() }) }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/Date', () => ({ Calendar: (p: any) => <input aria-label={p.text} value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/components/Select', () => ({ __esModule: true, default: (p: any) => <select aria-label="turno" value={p.value} onChange={(e) => p.onChange(e.target.value)}>{(p.options || []).map((o: any) => <option key={o.id} value={o.id}>{o.value}</option>)}</select> }));
jest.mock('@/components/ShalomAgenciaSelect', () => ({ ShalomAgenciaSelect: () => null }));
jest.mock('@/components/ShalomProductoSelect', () => ({ ShalomProductoSelect: () => null }));
jest.mock('@/components/OlvaAgenciaSelect', () => ({ OlvaAgenciaSelect: () => null }));
jest.mock('@/components/EstablecimientoCombobox', () => ({ EstablecimientoCombobox: (p: any) => <input aria-label="Establecimiento" value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/services/shalom.service', () => ({ shalomService: { getInstancia: () => Promise.reject(new Error('n/a')) } }));

jest.mock('@/utils/fetch', () => ({ get: () => Promise.resolve({ data: [] }) }));
const post = jest.fn();
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { post: (...a: any[]) => post(...a), get: jest.fn() } }));

import { EnvioModal } from '../EnvioModal';

const inicial = {
    transportista: 'SHALOM_PRO', tipoEnvio: 'AGENCIA', agenciaDestino: '', celularDest: '', nroPaquetes: 1, turnoEnvio: 'MANANA',
    tipoMercaderia: '', claveEnvio: '', nroOrden: '', claveOrden: '', establecimiento: '', repartidor: '', repartidorId: null,
    empaquetador: 'ADMIN', observaciones: '', fechaEstimada: '', costoEnvio: 0, pagarFlete: 'CLIENTE', aplicacionMontoCliente: 'ADELANTO',
    nombreDestinatario: '', dniDestinatario: '', contenidoPaquete: '', montoCOD: 0, pesoKg: 0, shalomTipoProducto: undefined,
    tipoVentaReparto: '', distritoUbigeo: '', distrito: '', coordenadas: '', formaPagoCobro: '', revisarProducto: false,
};

const paquete = {
    pesoKg: 2.4, altoCm: 15, anchoCm: 20, largoCm: 30, volumenCm3: 9000,
    completos: false, sinDatos: ['LIJA FINA'], shalomTamano: null, shalomTipoProducto: 900004,
};

let ultimo: any = null;
function Harness({ envio = {} }: { envio?: Record<string, any> }) {
    const [envioData, setEnvioData] = useState<any>({ ...inicial, ...envio });
    ultimo = envioData;
    const vm = {
        envioData, setEnvioData, setEnvioActivo: jest.fn(), esInformal: true, formValues: { medioPago: 'Efectivo' }, totalCredito: 0,
        selectedClient: { nombre: 'ROSA QA', telefono: '957039998' },
        productsInvoice: [{ productoId: 7, cantidad: 2, descripcion: 'TALADRO' }, { productoId: 0, cantidad: 1, descripcion: 'ÍTEM LIBRE' }],
    };
    return <EnvioModal vm={vm} onClose={() => {}} />;
}

describe('Coordinación de Envío (POS) · paquete calculado', () => {
    beforeEach(() => { post.mockReset(); });

    it('pide el paquete del carrito y llena peso, medidas y tamaño vacíos', async () => {
        post.mockResolvedValue({ data: { code: 1, data: paquete } });
        render(<Harness />);
        await waitFor(() => expect(ultimo.pesoKg).toBe(2.4));
        expect(post).toHaveBeenCalledWith('/envio-despacho/paquete-sugerido', { items: [{ productoId: 7, cantidad: 2 }] });
        expect(ultimo).toMatchObject({ altoCm: 15, anchoCm: 20, largoCm: 30, shalomTipoProducto: 900004 });
        expect(await screen.findByTestId('paquete-sugerido')).toHaveTextContent('Paquete calculado de los productos: 2.4 kg · 30×20×15 cm');
        expect(screen.getByTestId('paquete-sin-datos')).toHaveTextContent('Faltan peso o medidas en: LIJA FINA');
    });

    it('no pisa el peso ni el tamaño que el asesor ya puso', async () => {
        post.mockResolvedValue({ data: { code: 1, data: paquete } });
        render(<Harness envio={{ pesoKg: 5, shalomTipoProducto: 900006 }} />);
        await waitFor(() => expect(ultimo.largoCm).toBe(30));
        expect(ultimo.pesoKg).toBe(5);
        expect(ultimo.shalomTipoProducto).toBe(900006);
    });

    it('el asesor puede cambiar el peso calculado', async () => {
        post.mockResolvedValue({ data: { code: 1, data: paquete } });
        render(<Harness />);
        await waitFor(() => expect(ultimo.pesoKg).toBe(2.4));
        fireEvent.change(screen.getByTestId('paquete-peso'), { target: { value: '3.1' } });
        expect(ultimo.pesoKg).toBe(3.1);
    });

    it('si el cálculo falla el modal sigue usable y no llena nada', async () => {
        post.mockRejectedValue(new Error('500'));
        render(<Harness />);
        await waitFor(() => expect(post).toHaveBeenCalled());
        expect(ultimo.pesoKg).toBe(0);
        expect(screen.queryByTestId('paquete-sugerido')).toBeNull();
        expect(screen.getByText('Confirmar envío')).toBeInTheDocument();
    });

    it('con reparto propio no se pide nada', async () => {
        render(<Harness envio={{ transportista: 'PROPIOS', tipoEnvio: 'DOMICILIO' }} />);
        await screen.findByText('Confirmar envío');
        expect(post).not.toHaveBeenCalled();
    });
});
