/**
 * El formulario de guía mostraba T001 fijo aunque la empresa emitiera con otra
 * serie (WAWA, T004): ahora la serie viene del backend junto al número.
 */
jest.mock('../../utils/fetch', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn(), del: jest.fn() }));
jest.mock('../../utils/apiClient', () => ({ __esModule: true, default: {} }));
jest.mock('../alert', () => ({ __esModule: true, default: { getState: () => ({ alert: jest.fn() }) } }));

import { get as fetchGet } from '../../utils/fetch';
import { useGuiaRemisionStore } from '../guia-remision';

it('guarda la serie configurada y el número que sigue', async () => {
    (fetchGet as jest.Mock).mockResolvedValue({ code: 1, data: { serie: 'T004', correlativo: 2 } });
    await useGuiaRemisionStore.getState().getSiguienteCorrelativo('T001');
    expect(fetchGet).toHaveBeenCalledWith('guia-remision/siguiente-numero/T001');
    expect(useGuiaRemisionStore.getState()).toMatchObject({ siguienteSerie: 'T004', siguienteCorrelativo: 2 });
});
