import { nombreExporteInformales, paramsFormales, paramsInformales } from '../filtrosListado';

const base = { fechaInicio: '2026-11-01', fechaFin: '2026-11-30' };

describe('paramsInformales', () => {
    it('sin filtros: solo tipo y rango', () => {
        expect(paramsInformales({ ...base, search: '  ', estadoPago: 'TODOS', estadoOT: 'TODOS', tipoDoc: 'TODOS', sedeId: null, usuarioId: null }))
            .toEqual({ tipoComprobante: 'INFORMAL', fechaInicio: '2026-11-01', fechaFin: '2026-11-30' });
    });

    it('lleva la búsqueda (el exporte la perdía)', () => {
        expect(paramsInformales({ ...base, search: ' ana ' }).search).toBe('ana');
    });

    it('filtro NV / NP', () => {
        expect(paramsInformales({ ...base, tipoDoc: 'NV' }).tipoDoc).toBe('NV');
        expect(paramsInformales({ ...base, tipoDoc: 'NP' }).tipoDoc).toBe('NP');
        expect(paramsInformales({ ...base, tipoDoc: 'TODOS' }).tipoDoc).toBeUndefined();
    });

    it('"Pedidos sin convertir" fuerza nota de pedido aunque esté elegido NV', () => {
        const p = paramsInformales({ ...base, tipoDoc: 'NV', sinConvertir: true });
        expect(p.sinConvertir).toBe('true');
        expect(p.tipoDoc).toBe('NP');
    });

    it('estado de pago, fabricación, sede y vendedor', () => {
        expect(paramsInformales({ ...base, estadoPago: 'PAGO_PARCIAL', estadoOT: 'EN_PROCESO', sedeId: 4, usuarioId: 9 }))
            .toMatchObject({ estadoPago: 'PAGO_PARCIAL', estadoOT: 'EN_PROCESO', sedeId: 4, usuarioId: 9 });
    });
});

describe('paramsFormales', () => {
    it('lleva búsqueda, estado SUNAT y pendientes', () => {
        expect(paramsFormales({ ...base, search: 'F001', estado: 'RECHAZADO', soloPendientesSunat: true, sedeId: 2 }))
            .toEqual({ tipoComprobante: 'FORMAL', search: 'F001', estado: 'RECHAZADO', soloPendientesSunat: 'true', sedeId: 2 });
    });
    it('sin "pendientes en SUNAT" manda el rango', () => {
        expect(paramsFormales({ ...base, usuarioId: 5 }))
            .toEqual({ tipoComprobante: 'FORMAL', fechaInicio: '2026-11-01', fechaFin: '2026-11-30', usuarioId: 5 });
    });
    it('"TODOS" no filtra', () => {
        expect(paramsFormales({ ...base, estado: 'TODOS' }).estado).toBeUndefined();
    });
});

describe('nombreExporteInformales', () => {
    it('dice qué recorte es', () => {
        expect(nombreExporteInformales({ ...base })).toBe('notas_de_venta_y_pedido_2026-11-01_a_2026-11-30');
        expect(nombreExporteInformales({ ...base, tipoDoc: 'NP' })).toBe('notas_de_pedido_2026-11-01_a_2026-11-30');
        expect(nombreExporteInformales({ ...base, tipoDoc: 'NV', sinConvertir: true })).toBe('pedidos_sin_convertir_2026-11-01_a_2026-11-30');
    });
});
