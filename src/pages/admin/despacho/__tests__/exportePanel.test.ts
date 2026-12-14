import { CANAL_SIN_MARCAR, describirFiltrosPanel, idsParaExportar, pasaFiltroCanal } from '../exportePanel';

describe('idsParaExportar', () => {
    it('toma los comprobantes visibles sin repetir y cuenta los pedidos sin comprobante', () => {
        const r = idsParaExportar([
            { comprobanteId: 10 },
            { comprobanteId: 7 },
            { comprobanteId: null }, // pedido de la tienda sin comprobante
            { comprobanteId: 10 },
        ]);
        expect(r.ids).toEqual([10, 7]);
        expect(r.sinComprobante).toBe(1);
    });

    it('sin filas no manda nada', () => {
        expect(idsParaExportar([])).toEqual({ ids: [], sinComprobante: 0 });
    });
});

describe('pasaFiltroCanal', () => {
    it('sin filtro pasan todas', () => {
        expect(pasaFiltroCanal(null, '')).toBe(true);
        expect(pasaFiltroCanal('TIKTOK', '')).toBe(true);
    });
    it('filtra por canal sin distinguir mayúsculas', () => {
        expect(pasaFiltroCanal('whatsapp', 'WHATSAPP')).toBe(true);
        expect(pasaFiltroCanal('TIKTOK', 'WHATSAPP')).toBe(false);
        expect(pasaFiltroCanal(null, 'WHATSAPP')).toBe(false);
    });
    it('"sin canal" trae solo las que no lo tienen marcado', () => {
        expect(pasaFiltroCanal(null, CANAL_SIN_MARCAR)).toBe(true);
        expect(pasaFiltroCanal('', CANAL_SIN_MARCAR)).toBe(true);
        expect(pasaFiltroCanal('WEB', CANAL_SIN_MARCAR)).toBe(false);
    });
});

describe('describirFiltrosPanel', () => {
    it('sin filtros queda vacío (la pestaña "Todo" no se nombra)', () => {
        expect(describirFiltrosPanel({ tab: 'TODO', busqueda: '  ' })).toBe('');
    });
    it('nombra cada filtro puesto', () => {
        expect(
            describirFiltrosPanel({
                tab: 'CON_DESPACHO',
                fechaEnvio: '2026-11-28',
                courier: 'Shalom',
                canal: 'TIKTOK',
                busqueda: ' ana ',
            }),
        ).toBe('Pestaña: Con despacho · Sale el: 2026-11-28 · Courier: Shalom · Canal: TikTok / Live · Búsqueda: ana');
        expect(describirFiltrosPanel({ canal: CANAL_SIN_MARCAR })).toBe('Canal: Sin canal');
    });
});
