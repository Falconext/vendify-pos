import {
    comprobanteDefaultEfectivo,
    esRegimenRus,
    payloadSire,
    payloadSunatValidez,
} from '../credencialesSunat';

describe('SIRE: guardar sin reescribir el secret no lo borra', () => {
    it('secret y clave vacíos no viajan', () => {
        expect(payloadSire({ clientId: ' ID ', clientSecret: '', usuarioSol: ' USR01 ', claveSol: '' })).toEqual({
            sireClientId: 'ID',
            sireUsuarioSol: 'USR01',
        });
    });

    it('un secret con solo espacios cuenta como vacío', () => {
        expect(payloadSire({ clientId: 'ID', clientSecret: '   ', usuarioSol: 'U', claveSol: '' })).not.toHaveProperty('sireClientSecret');
    });

    it('lo que se escribe sí viaja', () => {
        expect(payloadSire({ clientId: 'ID', clientSecret: ' nuevo ', usuarioSol: 'U', claveSol: 'clave' })).toEqual({
            sireClientId: 'ID',
            sireUsuarioSol: 'U',
            sireClientSecret: 'nuevo',
            sireClaveSol: 'clave',
        });
    });
});

describe('Consulta de Validez: el secret solo viaja si se escribió', () => {
    it('cambiar solo el Client ID conserva el secret', () => {
        expect(payloadSunatValidez('nuevo-id', '')).toEqual({ sunatClientId: 'nuevo-id' });
    });

    it('un secret nuevo viaja sin espacios', () => {
        expect(payloadSunatValidez('id', ' sec ')).toEqual({ sunatClientId: 'id', sunatClientSecret: 'sec' });
    });
});

describe('comprobante con el que arranca el POS', () => {
    it.each([
        ['FACTURA', 'RUS', 'BOLETA'],
        ['FACTURA', 'rus', 'BOLETA'],
        ['FACTURA', 'GENERAL', 'FACTURA'],
        ['FACTURA', undefined, 'FACTURA'],
        ['BOLETA', 'RUS', 'BOLETA'],
        ['NOTA_DE_VENTA', 'RUS', 'NOTA_DE_VENTA'],
        [undefined, 'RUS', 'MANTENER_ULTIMO'],
        [null, 'GENERAL', 'MANTENER_ULTIMO'],
    ])('guardado %p, régimen %p → %p', (guardado, regimen, esperado) => {
        expect(comprobanteDefaultEfectivo(guardado, regimen)).toBe(esperado);
    });

    it('esRegimenRus', () => {
        expect(esRegimenRus('RUS')).toBe(true);
        expect(esRegimenRus('MYPE')).toBe(false);
        expect(esRegimenRus(undefined)).toBe(false);
    });
});
