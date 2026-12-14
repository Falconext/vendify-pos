/**
 * Entrega a domicilio en "Coordinar envío" (PUNTO FERRETERO, 28-11): la
 * dirección del último envío del cliente se trae sola a los campos vacíos, se
 * avisa de dónde salió y al guardar viajan provincia, departamento y referencia.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

let despachoActual: any = null;
let ultimaDireccion: any = null;
const CLIENTE = { id: 7, nombre: 'ROSA QUISPE', nroDoc: '47065472', telefono: '991065217' };

const getMock = jest.fn((url: string) => {
    if (url.startsWith('/envio-despacho/cliente/')) {
        return ultimaDireccion === 'ERROR'
            ? Promise.reject(new Error('caído'))
            : Promise.resolve({ data: { code: 1, message: 'OK', data: ultimaDireccion } });
    }
    if (url.startsWith('/envio-despacho/comprobante/')) return Promise.resolve({ data: { code: 1, message: 'OK', data: despachoActual } });
    if (url.startsWith('/comprobante/')) return Promise.resolve({ data: { data: {
        tipoDoc: 'NV', adelanto: 0, saldo: 0, mtoImpVenta: 100, serie: 'NV01', correlativo: 9,
        estadoPago: 'COMPLETADO', tipoMoneda: 'PEN', cliente: CLIENTE, usuario: { nombre: 'Demo' },
    } } });
    return Promise.resolve({ data: {} });
});
const putMock = jest.fn((_u: string, _b: any) => Promise.resolve({ data: { code: 1 } }));
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), put: (u: string, b: any) => putMock(u, b), patch: (u: string, b: any) => putMock(u, b), delete: jest.fn(), post: jest.fn() } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: jest.fn() }) }));
// En Vendify estas pantallas leen la sesión: se simula un administrador.
jest.mock('@/zustand/auth', () => ({ useAuthStore: Object.assign((sel?: any) => { const st = { auth: { rol: 'ADMIN_EMPRESA' } }; return sel ? sel(st) : st; }, { getState: () => ({ auth: { rol: 'ADMIN_EMPRESA' } }) }) }));
jest.mock('@/zustand/repartidores', () => ({ useRepartidoresStore: () => ({ repartidores: [], fetchRepartidores: () => Promise.resolve() }) }));
jest.mock('@/zustand/extentions', () => ({ useExtentionsStore: () => ({ ubigeos: [{ codigo: '150103', distrito: 'Ate', provincia: 'Lima ', departamento: 'Lima' }], getUbigeos: jest.fn() }) }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/Date', () => ({ Calendar: (p: any) => <input aria-label={p.text} value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/components/Select', () => ({ __esModule: true, default: (p: any) => <select aria-label="turno" value={p.value} onChange={(e) => p.onChange(e.target.value)}>{(p.options || []).map((o: any) => <option key={o.id} value={o.id}>{o.value}</option>)}</select> }));
jest.mock('@/components/ShalomAgenciaSelect', () => ({ ShalomAgenciaSelect: (p: any) => <input aria-label="agencia-shalom" value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/components/ShalomProductoSelect', () => ({ ShalomProductoSelect: () => null }));
jest.mock('@/components/OlvaAgenciaSelect', () => ({ OlvaAgenciaSelect: () => null }));
jest.mock('@/components/EstablecimientoCombobox', () => ({ EstablecimientoCombobox: (p: any) => <input aria-label="Establecimiento" value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/services/shalom.service', () => ({ shalomService: { getInstancia: () => Promise.reject(new Error('n/a')), claveRetiro: jest.fn(), crearGuia: jest.fn() }, mensajeErrorShalom: (_e: any, m: string) => m }));
jest.mock('@/services/olva.service', () => ({ olvaService: { getConfig: () => Promise.reject(new Error('n/a')), crearGuia: jest.fn() }, mensajeErrorOlva: (_e: any, m: string) => m }));

import { EditarDespachoModal } from '../EditarDespachoModal';

const ULTIMA = {
    origen: 'ENVIO_ANTERIOR', direccion: 'Jr. Los Pinos 456', distrito: 'Ate', distritoUbigeo: '150103',
    provincia: 'Lima', departamento: 'Lima', referencia: 'Frente al parque, portón verde',
    coordenadas: null, celularDest: '999888777', nombreDestinatario: 'Ana',
};
const REPARTO = { id: 1, transportista: 'PROPIOS', tipoEnvio: 'DOMICILIO', establecimiento: 'Tienda', turnoEnvio: 'MANANA' };

const abrir = async () => {
    render(<EditarDespachoModal comprobanteId={9} onClose={() => {}} onSuccess={() => {}} />);
    return (await screen.findByPlaceholderText(/Calle, número, piso/)) as HTMLInputElement;
};

describe('Coordinar envío · entrega a domicilio', () => {
    beforeEach(() => { getMock.mockClear(); putMock.mockClear(); despachoActual = { ...REPARTO }; ultimaDireccion = { ...ULTIMA }; });

    it('trae la dirección del último envío a los campos vacíos y dice de dónde salió', async () => {
        const direccion = await abrir();
        await waitFor(() => expect(direccion.value).toBe('Jr. Los Pinos 456'));
        expect(screen.getByText('Dirección del último envío de este cliente')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Frente al parque, portón verde…')).toHaveValue('Frente al parque, portón verde');
        expect(screen.getByPlaceholderText('Ej: Lima, Cusco')).toHaveValue('Lima');
        // El celular estaba vacío: llega con el del último envío.
        expect(screen.getByDisplayValue('999888777')).toBeInTheDocument();
        expect(getMock).toHaveBeenCalledWith('/envio-despacho/cliente/7/ultima-direccion');
    });

    it('no pisa una dirección ya guardada ni le mezcla la referencia de otra', async () => {
        despachoActual = { ...REPARTO, agenciaDestino: 'Av. Otra 999', distrito: 'Comas' };
        const direccion = await abrir();
        await waitFor(() => expect(getMock).toHaveBeenCalledWith('/envio-despacho/cliente/7/ultima-direccion'));
        expect(direccion.value).toBe('Av. Otra 999');
        expect(screen.getByPlaceholderText('Frente al parque, portón verde…')).toHaveValue('');
        expect(screen.queryByText('Dirección del último envío de este cliente')).not.toBeInTheDocument();
    });

    it('si la consulta falla el formulario sigue igual', async () => {
        ultimaDireccion = 'ERROR';
        const direccion = await abrir();
        await waitFor(() => expect(getMock).toHaveBeenCalledWith('/envio-despacho/cliente/7/ultima-direccion'));
        expect(direccion.value).toBe('');
        expect(screen.getByPlaceholderText('Frente al parque, portón verde…')).toBeInTheDocument();
    });

    it('la ficha del cliente se anuncia distinto; en recojo en agencia no hay campos de casa', async () => {
        ultimaDireccion = { ...ULTIMA, origen: 'CLIENTE' };
        const direccion = await abrir();
        await waitFor(() => expect(direccion.value).toBe('Jr. Los Pinos 456'));
        expect(screen.getByText('Dirección de la ficha del cliente')).toBeInTheDocument();
        fireEvent.change(screen.getByDisplayValue('Entrega a domicilio'), { target: { value: 'AGENCIA' } });
        expect(screen.queryByPlaceholderText('Frente al parque, portón verde…')).not.toBeInTheDocument();
        // La dirección de la casa que se trajo sola no es una agencia: se quita.
        await waitFor(() => expect((screen.getByPlaceholderText('Agencia donde se deja el pedido') as HTMLInputElement).value).toBe(''));
    });

    it('al guardar manda dirección, provincia, departamento y referencia', async () => {
        const direccion = await abrir();
        await waitFor(() => expect(direccion.value).toBe('Jr. Los Pinos 456'));
        fireEvent.change(screen.getByPlaceholderText('Frente al parque, portón verde…'), { target: { value: 'Casa de rejas negras' } });
        fireEvent.click(screen.getByRole('button', { name: /guardar/i }));
        await waitFor(() => expect(putMock).toHaveBeenCalled());
        const body: any = putMock.mock.calls.find(([u]) => String(u).includes('/envio-despacho/comprobante/9'))?.[1];
        expect(body).toMatchObject({
            tipoEnvio: 'DOMICILIO',
            agenciaDestino: 'Jr. Los Pinos 456',
            direccionDestino: 'Jr. Los Pinos 456',
            distrito: 'Ate',
            distritoUbigeo: '150103',
            provincia: 'Lima',
            departamento: 'Lima',
            referencia: 'Casa de rejas negras',
        });
    });
});
