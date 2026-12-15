import { respuestaSunat, tieneCdrSunat, tieneXmlSunat } from '../adjuntosSunat';

describe('listado sin XML/CDR', () => {
    it('usa tieneXml/tieneCdr del listado nuevo', () => {
        expect(tieneXmlSunat({ tieneXml: true })).toBe(true);
        expect(tieneCdrSunat({ tieneCdr: true })).toBe(true);
        expect(tieneXmlSunat({ tieneXml: false })).toBe(false);
        expect(tieneCdrSunat({ tieneCdr: false })).toBe(false);
    });

    it('con un servidor sin actualizar sigue mirando el XML y el CDR', () => {
        expect(tieneXmlSunat({ sunatXml: '<Invoice/>' })).toBe(true);
        expect(tieneCdrSunat({ sunatCdrZip: 'UEsDB' })).toBe(true);
        expect(tieneXmlSunat({ sunatXml: null })).toBe(false);
        expect(tieneCdrSunat({})).toBe(false);
        expect(tieneXmlSunat(undefined)).toBe(false);
    });

    it('lee código y estado de los campos cortos del listado', () => {
        expect(respuestaSunat({ estadoEnvioSunat: 'PENDIENTE', sunatCode: '0', sunatCdrEstado: 'aceptado' }))
            .toEqual({ code: '0', label: 'ACEPTADO' });
        expect(respuestaSunat({ estadoEnvioSunat: 'RECHAZADO', sunatCode: '3105', sunatCdrEstado: 'rechazado' }))
            .toEqual({ code: '3105', label: 'RECHAZADO' });
    });

    it('da lo mismo con el CDR completo (detalle o servidor sin actualizar)', () => {
        const cdr = JSON.stringify({ code: '98', state_label: 'en_proceso', cdr: 'PD94' });
        expect(respuestaSunat({ estadoEnvioSunat: 'PENDIENTE', sunatCdrResponse: cdr }))
            .toEqual({ code: '98', label: 'EN_PROCESO' });
        expect(respuestaSunat({ estadoEnvioSunat: 'PENDIENTE', sunatCdrResponse: { code: '0', estado: 200 } }))
            .toEqual({ code: '0', label: '200' });
    });

    it('sin respuesta de SUNAT el estado es el del comprobante', () => {
        expect(respuestaSunat({ estadoEnvioSunat: 'fallido_envio', sunatCode: null, sunatCdrEstado: null }))
            .toEqual({ code: '', label: 'FALLIDO_ENVIO' });
        expect(respuestaSunat({ estadoEnvioSunat: 'EMITIDO', sunatCdrResponse: '{roto' }))
            .toEqual({ code: '', label: 'EMITIDO' });
        expect(respuestaSunat(undefined)).toEqual({ code: '', label: '' });
    });
});
