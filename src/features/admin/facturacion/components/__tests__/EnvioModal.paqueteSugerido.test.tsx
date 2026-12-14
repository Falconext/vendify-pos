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
// Perfil → "Peso y medidas en los envíos": encendido salvo en el bloque de abajo.
let auth: any = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } };
jest.mock('@/zustand/auth', () => ({ useAuthStore: Object.assign((sel?: any) => { const st = { auth }; return sel ? sel(st) : st; }, { getState: () => ({ auth }) }) }));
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

// El envío vive en la venta y sobrevive al modal: se abre, se cierra, cambia el
// carrito y se vuelve a abrir (QA 30-11, casaca + poleras en demo.ropa).
const memoria = { current: {} };
function VentaConModal({ abierto }: { abierto: boolean }) {
    const [envioData, setEnvioData] = useState<any>({ ...inicial });
    ultimo = envioData;
    const vm = {
        envioData, setEnvioData, setEnvioActivo: jest.fn(), esInformal: true, formValues: { medioPago: 'Efectivo' }, totalCredito: 0,
        selectedClient: { nombre: 'ROSA QA', telefono: '957039998' },
        productsInvoice: [{ productoId: 7, cantidad: abierto ? 2 : 1, descripcion: 'CASACA' }],
        paquetePuestoRef: memoria,
    };
    return abierto ? <EnvioModal vm={vm} onClose={() => {}} /> : null;
}

describe('Coordinación de Envío (POS) · paquete calculado', () => {
    beforeEach(() => { post.mockReset(); auth = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } }; });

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

// Apagado (el valor por defecto) el modal queda como antes de "Datos para
// envío": sin peso ni medidas en Shalom, sin nota y sin pedir el cálculo.
describe('Coordinación de Envío (POS) · sin "Peso y medidas en los envíos"', () => {
    beforeEach(() => { post.mockReset(); post.mockResolvedValue({ data: { code: 1, data: paquete } }); });

    it.each([
        ['apagado', { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: false } }],
        ['sin el dato en la sesión', { rol: 'ADMIN_EMPRESA', empresa: {} }],
    ])('%s: Shalom no muestra peso ni medidas y no pide el paquete', async (_caso, sesion) => {
        auth = sesion;
        render(<Harness />);
        await screen.findByText('Confirmar envío');
        expect(screen.getByText('Tamaño del paquete (define el flete)')).toBeInTheDocument();
        expect(screen.queryByTestId('paquete-medidas')).toBeNull();
        expect(screen.queryByTestId('paquete-peso')).toBeNull();
        expect(screen.queryByTestId('paquete-sugerido')).toBeNull();
        expect(post).not.toHaveBeenCalled();
        expect(ultimo).toMatchObject({ pesoKg: 0, shalomTipoProducto: undefined });
        expect(ultimo.altoCm).toBeUndefined();
    });

    it('encendido: Shalom muestra los cuatro campos', async () => {
        auth = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } };
        render(<Harness />);
        expect(await screen.findByTestId('paquete-medidas')).toBeInTheDocument();
        for (const etiqueta of ['Peso (kg)', 'Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) {
            expect(screen.getByText(etiqueta)).toBeInTheDocument();
        }
        await waitFor(() => expect(post).toHaveBeenCalledWith('/envio-despacho/paquete-sugerido', expect.anything()));
    });
});

describe('Coordinación de Envío (POS) · reabrir con otro carrito', () => {
    it('al reabrir con otro carrito recalcula el peso y el N° de paquetes que puso el cálculo', async () => {
        auth = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } };
        post.mockReset();
        post.mockResolvedValueOnce({ data: { code: 1, data: { ...paquete, pesoKg: 0.8, nroPaquetes: 3 } } });
        const { rerender } = render(<VentaConModal abierto />);
        await waitFor(() => expect(ultimo.nroPaquetes).toBe(3));
        expect(ultimo.pesoKg).toBe(0.8);

        // Se cierra el modal, cambia el carrito y se vuelve a abrir.
        rerender(<VentaConModal abierto={false} />);
        post.mockResolvedValueOnce({ data: { code: 1, data: { ...paquete, pesoKg: 1.6, nroPaquetes: 5 } } });
        rerender(<VentaConModal abierto />);
        await waitFor(() => expect(ultimo.nroPaquetes).toBe(5));
        expect(ultimo.pesoKg).toBe(1.6);
    });
});

describe('Coordinación de Envío (POS) · N° Paquetes a mano', () => {
    it('al borrarlo queda vacío (no "0") y lo escrito no sale como "01"', async () => {
        auth = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: false } };
        post.mockReset();
        const { container } = render(<Harness />);
        const input = container.querySelector('input[type=number][min="1"]') as HTMLInputElement;
        fireEvent.change(input, { target: { value: '' } });
        expect(input.value).toBe('');
        expect(ultimo.nroPaquetes).toBe('');
        fireEvent.change(input, { target: { value: '3' } });
        expect(input.value).toBe('3');
        expect(ultimo.nroPaquetes).toBe(3);
    });
});
