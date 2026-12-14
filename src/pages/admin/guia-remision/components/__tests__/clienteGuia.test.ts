import { datosDestinatario, sirveComoDestinatario, tipoDocGuia } from '../clienteGuia';
import { motivoImpreso } from '../motivoGuia';

const sitemim = {
    id: 7,
    nombre: 'SISTEMAS TECNOLOGICOS EN MECATRONICA INDUSTRIAL Y MINERA E.I.R.L.',
    nroDoc: '20604412014',
    direccion: 'AV. LA ESPERANZA MZA. C LOTE. 2 URB. SAN CARLOS',
    ubigeo: '150103',
    tipoDocumento: { codigo: '6' },
};

describe('tipoDocGuia', () => {
    it('usa el tipo del cliente o lo deduce del largo', () => {
        expect(tipoDocGuia(sitemim)).toBe('6');
        expect(tipoDocGuia({ nroDoc: '45678912', tipoDocumento: null })).toBe('1');
        expect(tipoDocGuia({ nroDoc: '001234567', tipoDocumento: { codigo: '4' } })).toBe('4');
    });
});

describe('sirveComoDestinatario', () => {
    it('descarta CLIENTES VARIOS y documentos vacíos', () => {
        expect(sirveComoDestinatario({ nroDoc: '00000000', nombre: 'X' })).toBe(false);
        expect(sirveComoDestinatario({ nroDoc: '10000000', nombre: 'X' })).toBe(false);
        expect(sirveComoDestinatario({ nroDoc: '45678912', nombre: 'Clientes Varios' })).toBe(false);
        expect(sirveComoDestinatario({ nroDoc: '', nombre: 'X' })).toBe(false);
        expect(sirveComoDestinatario(sitemim)).toBe(true);
    });
});

describe('datosDestinatario', () => {
    it('en una venta llena documento, razón social y la llegada', () => {
        expect(datosDestinatario(sitemim, { conLlegada: true })).toEqual({
            clienteId: 7,
            destinatarioTipoDoc: '6',
            destinatarioNumDoc: '20604412014',
            destinatarioRazonSocial: sitemim.nombre,
            llegadaDireccion: sitemim.direccion,
            llegadaUbigeo: '150103',
        });
    });
    it('en una compra no toca la llegada (es tu almacén)', () => {
        const d = datosDestinatario(sitemim, { conLlegada: false });
        expect(d.llegadaDireccion).toBeUndefined();
        expect(d.llegadaUbigeo).toBeUndefined();
    });
    it('sin dirección no borra la llegada que ya estaba', () => {
        expect(datosDestinatario({ ...sitemim, direccion: '' }, { conLlegada: true }).llegadaDireccion).toBeUndefined();
    });
});

describe('motivoImpreso', () => {
    it('Otros con su descripción', () => {
        expect(motivoImpreso('13', 'servicio')).toBe('OTROS: servicio');
        expect(motivoImpreso('13', '')).toBe('OTROS');
    });
    it('cada motivo con su nombre, no todo "OTROS"', () => {
        expect(motivoImpreso('04', 'x')).toBe('TRASLADO ENTRE ESTABLECIMIENTOS DE LA MISMA EMPRESA');
        expect(motivoImpreso('01', null)).toBe('VENTA');
    });
});
