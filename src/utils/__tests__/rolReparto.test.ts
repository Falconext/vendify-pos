/**
 * Reparto propio: quién es motorizado, quién jefe, y a dónde entra cada uno.
 */
import { esJefeReparto, esMotorizado, redireccionMotorizado, tieneRepartidor, RUTA_MIS_ENTREGAS, RUTA_PANEL_REPARTO } from '../rolReparto';
import { getRedirectPath } from '../permissions';

const motorizado = { rol: 'USUARIO_EMPRESA', repartidorId: 7, jefeReparto: false, permisos: ['comprobantes'] } as any;
const jefe = { rol: 'USUARIO_EMPRESA', jefeReparto: true, repartidorId: null, permisos: [] } as any;
const jefeQueReparte = { rol: 'USUARIO_EMPRESA', jefeReparto: true, repartidorId: 3 } as any;
const vendedor = { rol: 'USUARIO_EMPRESA', permisos: ['comprobantes'] } as any;
const admin = { rol: 'ADMIN_EMPRESA' } as any;

describe('esMotorizado', () => {
    it('usuario con repartidor vinculado y sin ser jefe', () => {
        expect(esMotorizado(motorizado)).toBe(true);
        expect(esMotorizado(vendedor)).toBe(false);
        expect(esMotorizado(null)).toBe(false);
    });

    it('el jefe que también reparte no queda cercado', () => {
        expect(esMotorizado(jefeQueReparte)).toBe(false);
        expect(tieneRepartidor(jefeQueReparte)).toBe(true);
    });

    it('un administrador nunca es motorizado aunque tenga repartidor', () => {
        expect(esMotorizado({ ...admin, repartidorId: 2 })).toBe(false);
    });
});

describe('esJefeReparto', () => {
    it('administrador de empresa o de sistema, o usuario con el interruptor', () => {
        expect(esJefeReparto(admin)).toBe(true);
        expect(esJefeReparto({ rol: 'ADMIN_SISTEMA' })).toBe(true);
        expect(esJefeReparto(jefe)).toBe(true);
        expect(esJefeReparto(vendedor)).toBe(false);
        expect(esJefeReparto(motorizado)).toBe(false);
        expect(esJefeReparto({ rol: 'RESELLER', jefeReparto: true })).toBe(false);
    });
});

describe('a dónde entra', () => {
    it('el motorizado solo puede estar en Mis entregas', () => {
        expect(redireccionMotorizado(motorizado, '/administrador')).toBe(RUTA_MIS_ENTREGAS);
        expect(redireccionMotorizado(motorizado, '/administrador/ventas')).toBe(RUTA_MIS_ENTREGAS);
        expect(redireccionMotorizado(motorizado, '/administrador/perfil')).toBe(RUTA_MIS_ENTREGAS);
        expect(redireccionMotorizado(motorizado, RUTA_MIS_ENTREGAS)).toBeNull();
        expect(redireccionMotorizado(motorizado, `${RUTA_MIS_ENTREGAS}/`)).toBeNull();
    });

    it('a los demás no se les mueve', () => {
        expect(redireccionMotorizado(vendedor, '/administrador/ventas')).toBeNull();
        expect(redireccionMotorizado(admin, '/administrador')).toBeNull();
    });

    it('después del login: el motorizado va directo a sus entregas aunque tenga módulos', () => {
        expect(getRedirectPath(motorizado, '/administrador')).toBe(RUTA_MIS_ENTREGAS);
    });

    it('el jefe sin ningún módulo cae en su panel; con módulos, donde siempre', () => {
        expect(getRedirectPath(jefe, '/administrador')).toBe(RUTA_PANEL_REPARTO);
        expect(getRedirectPath({ ...jefe, permisos: ['kardex'] }, '/administrador')).toBe('/administrador/kardex');
    });
});
