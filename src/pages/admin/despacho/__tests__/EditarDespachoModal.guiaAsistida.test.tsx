/**
 * 01-12: Shalom bloqueó el ingreso automático y ninguna guía salía desde el
 * sistema. El despacho ofrece crearla a mano en pro.shalom.pe con los datos
 * listos para copiar y lee lo que devuelve Shalom.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

let nroOrden = '';
let datosProtegidos = false;
let pendiente = false;
const putMock = jest.fn().mockResolvedValue({ data: {} });
const getMock = jest.fn((url: string) => {
    if (url.startsWith('/envio-despacho/comprobante/')) return Promise.resolve({ data: { data: {
        transportista: 'SHALOM_PRO', tipoEnvio: 'AGENCIA', agenciaDestino: 'ZARUMILLA - ZARUMILLA - TUMBES', shalomAgenciaDestinoId: '53', celularDest: '982906659',
        dniDestinatario: '00362614', nombreDestinatario: 'SARITA INFANTE DE SILVA', estado: 'PREPARANDO',
        nroPaquetes: 1, montoCOD: 0, costoEnvio: null, nroOrden, claveOrden: '', claveEnvio: '3618', guiaPendiente: pendiente, guiaIntentos: pendiente ? 2 : 0,
    } } });
    if (url.startsWith('/comprobante/')) return Promise.resolve({ data: { data: { serie: 'NV01', correlativo: 16, tipoDoc: 'NV', tipoMoneda: 'PEN', mtoImpVenta: 51, saldo: 0, adelanto: 0, estadoPago: 'COMPLETADO', cliente: { id: 1, nombre: 'JANAMPA PELE ROSA', nroDoc: '45678912', telefono: '941864276' }, usuario: { nombre: 'VENDEDOR' } } } });
    return Promise.resolve({ data: {} });
});
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), put: (...a: any[]) => putMock(...a), patch: jest.fn().mockResolvedValue({ data: {} }), delete: jest.fn(), post: jest.fn() } }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => ({ auth: datosProtegidos ? { rol: 'USUARIO_EMPRESA', datosCourierProtegidos: true } : { rol: 'ADMIN_EMPRESA' } }) }));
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
const crearGuia = jest.fn().mockResolvedValue({ nroOrden: '106096103', claveOrden: 'JCH3', claveEnvio: '6593' });
jest.mock('@/services/shalom.service', () => ({
    shalomService: {
        getInstancia: () => Promise.resolve({ habilitadoPorPlan: true, conectada: true, agenciaOrigenId: '7', agenciaOrigenNombre: 'AV MALECON CHECA' }),
        claveRetiro: () => Promise.resolve({ sugerida: '8080', usadasAyer: [] }),
        crearGuia: (...a: any[]) => crearGuia(...a),
    },
    mensajeErrorShalom: (_e: any, m: string) => m,
}));
jest.mock('@/services/olva.service', () => ({ olvaService: { getConfig: () => Promise.reject(new Error('n/a')), crearGuia: jest.fn() }, mensajeErrorOlva: (_e: any, m: string) => m }));

import { EditarDespachoModal } from '../EditarDespachoModal';

const writeText = jest.fn().mockResolvedValue(undefined);
Object.assign(navigator, { clipboard: { writeText } });

const abrir = async () => {
    render(<EditarDespachoModal comprobanteId={17} onClose={() => {}} onSuccess={() => {}} />);
    await screen.findByTestId('generar-guia-shalom');
};
const abrirTarjeta = async () => {
    await abrir();
    fireEvent.click(await screen.findByTestId('guia-asistida-abrir'));
    return screen.getByTestId('guia-asistida');
};

describe('Editar despacho · crear la guía a mano en Shalom Pro', () => {
    beforeEach(() => { nroOrden = ''; datosProtegidos = false; pendiente = false; writeText.mockClear(); putMock.mockClear(); crearGuia.mockClear(); });

    it('muestra los datos del envío listos para copiar, con la clave de retiro', async () => {
        const tarjeta = await abrirTarjeta();
        expect(screen.getByTestId('guia-asistida-destino')).toHaveTextContent('ZARUMILLA - ZARUMILLA - TUMBES');
        expect(screen.getByTestId('guia-asistida-dni')).toHaveTextContent('00362614');
        expect(screen.getByTestId('guia-asistida-celular')).toHaveTextContent('982906659');
        expect(screen.getByTestId('guia-asistida-clave')).toHaveTextContent('3618');
        expect(tarjeta.querySelector('a')).toHaveAttribute('href', 'https://pro.shalom.pe/');
    });

    it('copiar pone el dato en el portapapeles', async () => {
        await abrirTarjeta();
        fireEvent.click(screen.getByLabelText('Copiar documento de quien recibe'));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('00362614'));
        expect(await screen.findByText('Copiado')).toBeInTheDocument();
    });

    it('al pegar el ticket de Shalom llena el N° de orden y el código, sin llamar a Shalom', async () => {
        await abrirTarjeta();
        fireEvent.change(screen.getByTestId('guia-asistida-pegar'), { target: { value: 'DATOS TICKET SHALOM NRO. ORDEN: 105916126CÓDIGO: WNWM Fecha Emisión: 2026-11-29' } });
        expect(screen.getByPlaceholderText('Ej: 78560415')).toHaveValue('105916126');
        expect(screen.getByPlaceholderText('Clave orden Shalom')).toHaveValue('WNWM');
        expect(screen.getByTestId('guia-asistida-lista')).toHaveTextContent('Orden 105916126 con código WNWM');
        expect(crearGuia).not.toHaveBeenCalled();
    });

    it('si solo se pega el número, pide el código y no da la guía por lista', async () => {
        await abrirTarjeta();
        fireEvent.change(screen.getByTestId('guia-asistida-pegar'), { target: { value: '105916126' } });
        expect(screen.getByTestId('guia-asistida-aviso')).toHaveTextContent('Falta el código');
        expect(screen.queryByTestId('guia-asistida-lista')).not.toBeInTheDocument();
    });

    it('con la guía pendiente (Shalom no responde) la tarjeta ya sale abierta', async () => {
        pendiente = true;
        await abrir();
        expect(await screen.findByTestId('guia-asistida')).toBeInTheDocument();
    });

    it('con una guía ya registrada no se ofrece', async () => {
        nroOrden = '105916126';
        await abrir();
        await screen.findByText('Regenerar guía en Shalom');
        expect(screen.queryByTestId('guia-asistida-abrir')).not.toBeInTheDocument();
    });

});
