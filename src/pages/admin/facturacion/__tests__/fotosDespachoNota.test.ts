import { fotosDeRespuesta } from '../FotosDespachoNota';
import { OPCIONES_VENTA, tieneOpcionVenta } from '@/utils/opcionesVentaEmpresa';

describe('Fotos del despacho en la nota (PF 10-12)', () => {
    it('lee la lista venga envuelta o no', () => {
        const f = { id: 1, url: 'https://s3/a.webp' };
        expect(fotosDeRespuesta([f])).toEqual([f]);
        expect(fotosDeRespuesta({ code: 1, data: [f] })).toEqual([f]);
        expect(fotosDeRespuesta({ data: { data: [f] } })).toEqual([f]);
        expect(fotosDeRespuesta(null)).toEqual([]);
        expect(fotosDeRespuesta([{ id: 2, url: '' }])).toEqual([]);
    });
    it('es una opción de la empresa, apagada por defecto', () => {
        expect(OPCIONES_VENTA).toContain('fotosDespachoObligatorias');
        expect(tieneOpcionVenta({ empresa: {} }, 'fotosDespachoObligatorias')).toBe(false);
        expect(tieneOpcionVenta({ empresa: { fotosDespachoObligatorias: true } }, 'fotosDespachoObligatorias')).toBe(true);
    });
});
