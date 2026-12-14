/**
 * Perfil → "Peso y medidas en los envíos" (Empresa.envioPesoMedidas). Apagado,
 * que es el valor por defecto, el despacho por Shalom queda como antes de
 * "Datos para envío": sin peso ni medidas, sin pedir el paquete calculado y
 * sin mandar las medidas al guardar. Encendido, como hoy.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

let auth: any = {};
const paquete = {
    pesoKg: 2.4, altoCm: 15, anchoCm: 20, largoCm: 30, volumenCm3: 9000,
    completos: true, sinDatos: [], shalomTamano: 'XS', shalomTipoProducto: 900004,
};
const getMock = jest.fn((url: string) => {
    if (url.endsWith('/paquete-sugerido')) return Promise.resolve({ data: { data: paquete } });
    // Despacho guardado cuando el interruptor estaba encendido: trae medidas.
    if (url.startsWith('/envio-despacho/comprobante/')) return Promise.resolve({ data: { data: {
        transportista: 'SHALOM_PRO', tipoEnvio: 'AGENCIA', agenciaDestino: 'CUSCO CENTRO', shalomAgenciaDestinoId: '582', celularDest: '957039998',
        nroPaquetes: 1, montoCOD: 0, costoEnvio: null, nroOrden: null, pesoKg: 1.2, altoCm: 11, anchoCm: 12, largoCm: 13,
    } } });
    if (url.startsWith('/comprobante/')) return Promise.resolve({ data: { data: { serie: 'NV01', correlativo: 47, tipoDoc: 'NV', tipoMoneda: 'PEN', mtoImpVenta: 80, saldo: 0, adelanto: 0, estadoPago: 'COMPLETADO', cliente: { id: 1, nombre: 'ROSA QA', nroDoc: '12345678', telefono: '957039998' }, usuario: { nombre: 'VENDEDOR' } } } });
    return Promise.resolve({ data: {} });
});
const patchMock = jest.fn((_url: string, _body: any) => Promise.resolve({ data: { data: {} } }));
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), put: jest.fn(() => Promise.resolve({ data: {} })), patch: (u: string, b: any) => patchMock(u, b), delete: jest.fn(), post: jest.fn(() => Promise.resolve({ data: {} })) } }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => ({ auth }) }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: jest.fn() }) }));
jest.mock('@/zustand/repartidores', () => ({ useRepartidoresStore: () => ({ repartidores: [], fetchRepartidores: () => Promise.resolve() }) }));
jest.mock('@/zustand/extentions', () => ({ useExtentionsStore: () => ({ ubigeos: [], getUbigeos: jest.fn() }) }));
jest.mock('@iconify/react', () => ({ Icon: () => null }));
jest.mock('@/components/Date', () => ({ Calendar: (p: any) => <input aria-label={p.text} value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/components/Select', () => ({ __esModule: true, default: (p: any) => <select aria-label="turno" value={p.value} onChange={(e) => p.onChange(e.target.value)}>{(p.options || []).map((o: any) => <option key={o.id} value={o.id}>{o.value}</option>)}</select> }));
jest.mock('@/components/ShalomAgenciaSelect', () => ({ ShalomAgenciaSelect: () => null }));
jest.mock('@/components/ShalomProductoSelect', () => ({ ShalomProductoSelect: () => null }));
jest.mock('@/components/OlvaAgenciaSelect', () => ({ OlvaAgenciaSelect: () => null }));
jest.mock('@/components/GuiaRemisionDespacho', () => ({ GuiaRemisionDespacho: () => null }));
jest.mock('@/components/EstablecimientoCombobox', () => ({ EstablecimientoCombobox: (p: any) => <input aria-label="Establecimiento" value={p.value} onChange={(e) => p.onChange(e.target.value)} /> }));
jest.mock('@/services/shalom.service', () => ({ shalomService: { getInstancia: () => Promise.reject(new Error('n/a')), crearGuia: jest.fn() }, mensajeErrorShalom: (_e: any, m: string) => m }));
jest.mock('@/services/olva.service', () => ({ olvaService: { getConfig: () => Promise.resolve({ habilitado: false }), crearGuia: jest.fn() }, mensajeErrorOlva: (_e: any, m: string) => m }));

import { EditarDespachoModal } from '../EditarDespachoModal';

const abrir = async () => {
    render(<EditarDespachoModal comprobanteId={47} onClose={() => {}} onSuccess={() => {}} />);
    await screen.findByText('Datos de entrega');
};
const pidioPaquete = () => getMock.mock.calls.some(([url]) => String(url).endsWith('/paquete-sugerido'));

describe('Editar Despacho · peso y medidas en los envíos', () => {
    beforeEach(() => { getMock.mockClear(); patchMock.mockClear(); });

    it.each([
        ['apagado', { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: false } }],
        ['sin el dato en la sesión', { rol: 'ADMIN_EMPRESA', empresa: {} }],
    ])('%s: Shalom no muestra peso ni medidas y no pide el paquete', async (_caso, sesion) => {
        auth = sesion;
        await abrir();
        expect(await screen.findByText('Tamaño del paquete (define el flete)')).toBeInTheDocument();
        expect(screen.queryByTestId('paquete-medidas')).toBeNull();
        expect(screen.queryByTestId('paquete-peso')).toBeNull();
        expect(screen.queryByTestId('paquete-sugerido')).toBeNull();
        expect(pidioPaquete()).toBe(false);
    });

    it('encendido: muestra los cuatro campos, pide el paquete y deja la nota', async () => {
        auth = { rol: 'ADMIN_EMPRESA', empresa: { envioPesoMedidas: true } };
        await abrir();
        expect(await screen.findByTestId('paquete-medidas')).toBeInTheDocument();
        for (const etiqueta of ['Peso (kg)', 'Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) {
            expect(screen.getByText(etiqueta)).toBeInTheDocument();
        }
        expect(screen.getByTestId('paquete-peso')).toHaveValue(1.2);
        await waitFor(() => expect(pidioPaquete()).toBe(true));
        expect(getMock).toHaveBeenCalledWith('/envio-despacho/comprobante/47/paquete-sugerido');
        expect(await screen.findByTestId('paquete-sugerido')).toHaveTextContent('2.4 kg · 30×20×15 cm');
    });
});
