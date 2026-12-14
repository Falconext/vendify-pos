import { avisoCatalogo, guardarCatalogoLocal, leerCatalogo, leerCatalogoLocal, metaCatalogoLocal, vigenciaCatalogoMs } from '../catalogoCourier';

describe('lista de agencias del courier', () => {
    it('lista normal: sin aviso y se guarda en la sesión', () => {
        const r = leerCatalogo<any>({ data: { code: 1, data: { success: true, data: [{ terId: '1' }] } } });
        expect(r.data).toHaveLength(1);
        expect(r.meta.origen).toBeNull();
        expect(vigenciaCatalogoMs(r.meta, 1)).toBe(Number.POSITIVE_INFINITY);
        expect(avisoCatalogo('Shalom', r.meta)).toBeNull();
    });
    it('respaldo guardado: aviso con la fecha y se vuelve a pedir en 5 min', () => {
        const r = leerCatalogo<any>({ data: { data: { success: true, data: [{ terId: '1' }], respaldo: { origen: 'guardada', guardadoEn: '2026-11-19T15:00:00Z' }, caida: { caido: true, mensaje: 'Shalom no está respondiendo' } } } });
        expect(r.meta.caido).toBe(true);
        expect(vigenciaCatalogoMs(r.meta, 1)).toBe(300000);
        expect(avisoCatalogo('Shalom', r.meta)).toMatch(/lista de agencias guardada el 19\/11/);
    });
    it('vacía: no se guarda (se reintenta)', () => {
        const r = leerCatalogo<any>({ data: { data: { success: false, data: [], caida: { caido: true } } } });
        expect(vigenciaCatalogoMs(r.meta, r.data.length)).toBe(0);
    });
    it('historial: invita a escribir la agencia si no está', () => {
        expect(avisoCatalogo('Shalom', { origen: 'historial', guardadoEn: null, caido: true, mensaje: null })).toMatch(/escríbela/);
    });
});

describe('copia de la lista en el navegador (06-12)', () => {
    beforeEach(() => localStorage.clear());
    it('guarda la lista buena y la devuelve con aviso de "guardada"', () => {
        guardarCatalogoLocal('SHALOM_AGENCIAS', [{ terId: '7' }, { terId: '582' }]);
        const local = leerCatalogoLocal<any>('SHALOM_AGENCIAS');
        expect(local?.data).toHaveLength(2);
        const meta = metaCatalogoLocal(local!);
        expect(meta.origen).toBe('guardada');
        expect(vigenciaCatalogoMs(meta, 2)).toBe(300000);
        expect(avisoCatalogo('Shalom', meta)).toMatch(/lista de agencias guardada/);
    });
    it('una lista vacía no pisa la guardada', () => {
        guardarCatalogoLocal('SHALOM_AGENCIAS', [{ terId: '7' }]);
        guardarCatalogoLocal('SHALOM_AGENCIAS', []);
        expect(leerCatalogoLocal<any>('SHALOM_AGENCIAS')?.data).toHaveLength(1);
    });
    it('sin nada guardado o con basura: null', () => {
        expect(leerCatalogoLocal('SHALOM_AGENCIAS')).toBeNull();
        localStorage.setItem('SHALOM_AGENCIAS', '{no json');
        expect(leerCatalogoLocal('SHALOM_AGENCIAS')).toBeNull();
    });
});
