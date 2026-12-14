/**
 * Aviso antes de subir el Excel a Shalom Pro: Shalom rechaza el archivo entero
 * si una fila no trae origen, mercadería o destino (un negocio en plan Negocio
 * lo descubría recién en su portal).
 */
const post = jest.fn();
jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { post: (...a: any[]) => post(...a) } }));
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: () => ({ alert: jest.fn() }) }));

import { faltantesShalom } from '../OperacionesLogisticasBar';

const responde = (data: any) => post.mockResolvedValueOnce({ data: { data } });
beforeEach(() => post.mockReset());

it('completo: no avisa nada', async () => {
    responde({ envios: 3, sinOrigen: false, sinMercaderia: [], sinDestino: [] });
    expect(await faltantesShalom([1, 2, 3])).toBeNull();
    expect(post).toHaveBeenCalledWith('/envio-despacho/operaciones/revisar-shalom', { comprobanteIds: [1, 2, 3] });
});

it('sin origen y sin tamaño: dice qué falta y dónde se arregla', async () => {
    responde({ envios: 5, sinOrigen: true, sinMercaderia: ['NV01-00000049', 'NV01-00000050', 'NV01-00000052', 'NV01-00000053', 'NV01-00000060'], sinDestino: [] });
    const m = await faltantesShalom([1]);
    expect(m).toMatch(/falta tu agencia de origen \(Configuración/);
    expect(m).toMatch(/5 envío\(s\) sin tamaño de paquete \(NV01-49, NV01-50, NV01-52 y 2 más\)/);
    expect(m).not.toMatch(/sin agencia de destino/);
});

it('sin destino: lo nombra', async () => {
    responde({ envios: 1, sinOrigen: false, sinMercaderia: [], sinDestino: ['NV01-00000070'] });
    expect(await faltantesShalom([1])).toMatch(/1 envío\(s\) sin agencia de destino \(NV01-70\)/);
});

it('si la revisión falla o no hay envíos de Shalom, no frena la descarga', async () => {
    post.mockRejectedValueOnce(new Error('caído'));
    expect(await faltantesShalom([1])).toBeNull();
    responde({ envios: 0, sinOrigen: true, sinMercaderia: [], sinDestino: [] });
    expect(await faltantesShalom([1])).toBeNull();
});
