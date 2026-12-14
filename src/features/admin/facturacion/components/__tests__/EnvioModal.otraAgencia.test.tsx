/**
 * "Otra agencia" en Coordinación de Envío (Cavassa, Emtrafesa…, 26-11): la
 * tarjeta pide el nombre de la agencia, sugiere las ya usadas y no deja
 * confirmar sin él.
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
// El modal lee las restricciones del asesor desde la sesión.
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel?: any) => { const st = { auth: { rol: 'ADMIN_EMPRESA' } }; return sel ? sel(st) : st; } }));
jest.mock('@/zustand/repartidores', () => ({ useRepartidoresStore: () => ({ repartidores: [{ id: 7, nombre: 'PEDRO MOTO', celular: '999', sede: null }], fetchRepartidores: () => Promise.resolve() }) }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/Date', () => ({ Calendar: (p: any) => <input aria-label={p.text} value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/components/Select', () => ({ __esModule: true, default: (p: any) => <select aria-label="turno" value={p.value} onChange={(e) => p.onChange(e.target.value)}>{(p.options || []).map((o: any) => <option key={o.id} value={o.id}>{o.value}</option>)}</select> }));
jest.mock('@/components/ShalomAgenciaSelect', () => ({ ShalomAgenciaSelect: () => null }));
jest.mock('@/components/ShalomProductoSelect', () => ({ ShalomProductoSelect: () => null }));
jest.mock('@/components/OlvaAgenciaSelect', () => ({ OlvaAgenciaSelect: () => null }));
jest.mock('@/components/EstablecimientoCombobox', () => ({ EstablecimientoCombobox: (p: any) => <input aria-label="Establecimiento" value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/services/shalom.service', () => ({ shalomService: { getInstancia: () => Promise.reject(new Error('n/a')) } }));

jest.mock('@/utils/fetch', () => ({ get: () => Promise.resolve({ data: ['Cavassa Cargo QA'] }) }));

import { EnvioModal } from '../EnvioModal';

const inicial = {
    transportista: 'SHALOM_PRO', tipoEnvio: 'AGENCIA', agenciaDestino: '', celularDest: '', nroPaquetes: 1, turnoEnvio: 'MANANA',
    tipoMercaderia: '', claveEnvio: '', nroOrden: '', claveOrden: '', establecimiento: '', repartidor: '', repartidorId: null,
    empaquetador: 'ADMIN', observaciones: '', fechaEstimada: '', costoEnvio: 0, pagarFlete: 'CLIENTE', aplicacionMontoCliente: 'ADELANTO',
    nombreDestinatario: '', dniDestinatario: '', contenidoPaquete: '', montoCOD: 0, pesoKg: 0, shalomTipoProducto: undefined,
    tipoVentaReparto: '', distritoUbigeo: '', distrito: '', coordenadas: '', formaPagoCobro: '', revisarProducto: false,
};

let ultimo: any = null;
function Harness() {
    const [envioData, setEnvioData] = useState<any>({ ...inicial, tipoEnvio: '' });
    ultimo = envioData;
    const vm = { envioData, setEnvioData, setEnvioActivo: jest.fn(), esInformal: true, formValues: { medioPago: 'Efectivo' }, totalCredito: 0, selectedClient: { nombre: 'ROSA QA', telefono: '957039998' } };
    return <EnvioModal vm={vm} onClose={() => {}} />;
}

describe('Coordinación de Envío (POS) · Otra agencia', () => {
    it('muestra la tarjeta, sugiere las agencias usadas y guarda el nombre', async () => {
        render(<Harness />);
        fireEvent.click(screen.getByText('Otra agencia'));
        await screen.findByTestId('otra-agencia');
        expect(ultimo.transportista).toBe('OTRA_AGENCIA');
        expect(ultimo.tipoEnvio).toBe('AGENCIA');
        await waitFor(() => expect(document.querySelector('#agencias-transporte option[value="Cavassa Cargo QA"]')).not.toBeNull());
        fireEvent.change(screen.getByPlaceholderText('Ej: Cavassa Cargo'), { target: { value: 'Emtrafesa Cargo' } });
        expect(ultimo.agenciaTransporte).toBe('Emtrafesa Cargo');
    });

    it('no deja confirmar sin el nombre de la agencia', async () => {
        render(<Harness />);
        fireEvent.click(screen.getByText('Otra agencia'));
        await screen.findByTestId('otra-agencia');
        fireEvent.click(screen.getByText('Confirmar envío'));
        expect(await screen.findByText('Escribe la agencia: Cavassa Cargo, Emtrafesa…')).toBeInTheDocument();
    });
});
