/**
 * Hierba Sana 01-12: regeneraron la guía de un pedido que ya había salido. La
 * guía nueva pisó el N° de orden y la clave, y el cliente recibió los datos de
 * una guía sin paquete. Regenerar ahora avisa antes, igual que en Olva.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

let estado = 'EN_DESTINO';
const getMock = jest.fn((url: string) => {
    if (url.startsWith('/envio-despacho/comprobante/')) return Promise.resolve({ data: { data: {
        transportista: 'SHALOM_PRO', tipoEnvio: 'AGENCIA', agenciaDestino: 'CALLERIA JR JOSE GALVEZ', shalomAgenciaDestinoId: '53', celularDest: '941864276',
        dniDestinatario: '45678912', nombreDestinatario: 'JANAMPA PELE ROSA', estado,
        nroPaquetes: 1, montoCOD: 0, costoEnvio: null, nroOrden: '105916126', claveOrden: 'WNWM', claveEnvio: '4321',
    } } });
    if (url.startsWith('/comprobante/')) return Promise.resolve({ data: { data: { serie: 'NV01', correlativo: 16, tipoDoc: 'NV', tipoMoneda: 'PEN', mtoImpVenta: 51, saldo: 0, adelanto: 0, estadoPago: 'COMPLETADO', cliente: { id: 1, nombre: 'JANAMPA PELE ROSA', nroDoc: '45678912', telefono: '941864276' }, usuario: { nombre: 'VENDEDOR' } } } });
    return Promise.resolve({ data: {} });
});
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string) => getMock(u), put: jest.fn().mockResolvedValue({ data: {} }), patch: jest.fn().mockResolvedValue({ data: {} }), delete: jest.fn(), post: jest.fn() } }));
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => ({ auth: { rol: 'ADMIN_EMPRESA' } }) }));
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

const abrir = async () => {
    render(<EditarDespachoModal comprobanteId={16} onClose={() => {}} onSuccess={() => {}} />);
    await screen.findByTestId('generar-guia-shalom');
};

describe('Editar despacho · regenerar guía Shalom', () => {
    beforeEach(() => { crearGuia.mockClear(); estado = 'EN_DESTINO'; });

    it('avisa antes de crear otra guía y no crea nada al cancelar', async () => {
        await abrir();
        fireEvent.click(await screen.findByText('Regenerar guía en Shalom'));
        const aviso = screen.getByTestId('shalom-confirmar-otra-guia');
        expect(aviso).toHaveTextContent('Este despacho ya tiene la guía 105916126');
        expect(aviso).toHaveTextContent('si el paquete ya salió con esa guía, no crees otra');
        expect(crearGuia).not.toHaveBeenCalled();
        fireEvent.click(screen.getAllByText('Cancelar')[0]);
        expect(screen.queryByTestId('shalom-confirmar-otra-guia')).not.toBeInTheDocument();
        expect(crearGuia).not.toHaveBeenCalled();
    });

    it('si el pedido aún no sale, avisa sin la advertencia de despachado', async () => {
        estado = 'PREPARANDO';
        await abrir();
        fireEvent.click(await screen.findByText('Regenerar guía en Shalom'));
        expect(screen.getByTestId('shalom-confirmar-otra-guia')).not.toHaveTextContent('figura como despachado');
    });

    it('al confirmar, crea la otra guía forzada', async () => {
        await abrir();
        fireEvent.click(await screen.findByText('Regenerar guía en Shalom'));
        fireEvent.click(screen.getByText('Crear otra guía'));
        await waitFor(() => expect(crearGuia).toHaveBeenCalledTimes(1));
        expect((crearGuia.mock.calls[0] as any[])[1]).toMatchObject({ forzar: true });
        expect(screen.queryByTestId('shalom-confirmar-otra-guia')).not.toBeInTheDocument();
    });
});
