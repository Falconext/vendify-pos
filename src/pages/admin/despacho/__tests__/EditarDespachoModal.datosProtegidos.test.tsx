/**
 * Usuarios → "Datos de Shalom protegidos" (PUNTO FERRETERO 27-11): el asesor
 * con la marca no ve la clave de retiro, no escribe el N° de guía y no
 * regenera una guía ya hecha. La primera guía sí la genera.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

let auth: any = {};
let nroOrden: string | null = null;
const getMock = jest.fn((url: string) => {
    if (url.startsWith('/envio-despacho/comprobante/')) return Promise.resolve({ data: { data: {
        transportista: 'OLVA', tipoEnvio: 'AGENCIA', agenciaDestino: 'OLVA MIRAFLORES', olvaAgenciaDestinoCodigo: '145', celularDest: '957039998',
        nroPaquetes: 1, montoCOD: 0, costoEnvio: null, nroOrden, // El servidor no le manda la clave al asesor con la marca.
        claveEnvio: auth.rol === 'USUARIO_EMPRESA' && auth.datosCourierProtegidos ? null : '4200',
    } } });
    if (url.startsWith('/comprobante/')) return Promise.resolve({ data: { data: { serie: 'NV01', correlativo: 47, tipoDoc: 'NV', tipoMoneda: 'PEN', mtoImpVenta: 80, saldo: 0, adelanto: 0, estadoPago: 'COMPLETADO', cliente: { id: 1, nombre: 'ROSA QA', nroDoc: '12345678', telefono: '957039998' }, usuario: { nombre: 'VENDEDOR' } } } });
    return Promise.resolve({ data: {} });
});
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), put: jest.fn(), patch: jest.fn(), delete: jest.fn(), post: jest.fn() } }));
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
jest.mock('@/services/olva.service', () => ({ olvaService: { getConfig: () => Promise.resolve({ habilitado: true, habilitadoPorPlan: true, apiConfigurada: true, agenciaOrigenCodigo: '7', agenciaOrigenNombre: 'LINCE' }), crearGuia: jest.fn() }, mensajeErrorOlva: (_e: any, m: string) => m }));

import { EditarDespachoModal } from '../EditarDespachoModal';

const abrir = async () => {
    render(<EditarDespachoModal comprobanteId={47} onClose={() => {}} onSuccess={() => {}} />);
    await screen.findByText('Datos de entrega');
};

describe('Editar Despacho · datos de Shalom protegidos', () => {
    beforeEach(() => { nroOrden = null; });

    it('el asesor con la marca no ve la clave ni puede regenerar la guía', async () => {
        auth = { rol: 'USUARIO_EMPRESA', datosCourierProtegidos: true };
        nroOrden = '2965869-26';
        await abrir();
        expect(await screen.findByPlaceholderText('Número de orden')).toHaveAttribute('readonly');
        expect(screen.queryByTestId('olva-clave-retiro')).not.toBeInTheDocument();
        expect(screen.queryByText('Regenerar guía en Olva')).not.toBeInTheDocument();
        expect(screen.getByTestId('aviso-datos-protegidos')).toHaveTextContent('Estos datos los maneja el administrador.');
    });

    it('la primera guía sí la puede generar', async () => {
        auth = { rol: 'USUARIO_EMPRESA', datosCourierProtegidos: true };
        await abrir();
        expect(await screen.findByText('Generar guía en Olva')).toBeInTheDocument();
        expect(screen.queryByTestId('olva-clave-retiro')).not.toBeInTheDocument();
    });

    it('al administrador no le cambia nada, aunque tenga la marca', async () => {
        auth = { rol: 'ADMIN_EMPRESA', datosCourierProtegidos: true };
        nroOrden = '2965869-26';
        await abrir();
        expect(await screen.findByText('Regenerar guía en Olva')).toBeInTheDocument();
        expect(screen.getByTestId('olva-clave-retiro')).toHaveValue('4200');
        expect(screen.getByPlaceholderText('Número de orden')).not.toHaveAttribute('readonly');
        expect(screen.queryByTestId('aviso-datos-protegidos')).not.toBeInTheDocument();
    });
});
