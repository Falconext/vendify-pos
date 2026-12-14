/**
 * La pantalla a la que entra un usuario sale de lo que el administrador le
 * configuró en Usuarios → permisos (submenús), no de reglas por rol.
 * Caso PUNTO FERRETERO: a las asesoras se les quita "Comprobantes SUNAT".
 */
import { rutaDeAterrizaje, rutaDeEntradaDelModulo } from '../rutaDeEntrada';

const COMPROBANTES = {
    id: 3,
    codigo: 'comprobantes',
    subModulos: [
        { id: 1, moduloId: 3, codigo: 'comprobantes:lista', nombre: 'Comprobantes SUNAT', ruta: null, orden: 1 },
        { id: 2, moduloId: 3, codigo: 'comprobantes:emitir', nombre: 'Crear comprobantes', ruta: null, orden: 2 },
        { id: 3, moduloId: 3, codigo: 'comprobantes:informales', nombre: 'Notas de ventas', ruta: null, orden: 3 },
    ],
};
const VENTAS = { id: 22, codigo: 'ventas', subModulos: [{ id: 9, moduloId: 22, codigo: 'ventas:panel', nombre: 'Panel', ruta: '/administrador/ventas', orden: 1 }] };
const empresa = { tipoEmpresa: 'FORMAL', rubro: { nombre: 'Ferretería' }, plan: { modulosAsignados: [{ modulo: COMPROBANTES }, { modulo: VENTAS }], subModulosAsignados: [] } };
const usuario = (subModulos?: string[], extra: any = {}) => ({
    rol: 'USUARIO_EMPRESA', permisos: ['comprobantes', 'ventas'], empresa,
    subModulos: subModulos?.map((codigo) => ({ codigo })), ...extra,
});
const SUNAT = '/administrador/facturacion/comprobantes';

describe('entrada a un módulo según los submenús configurados', () => {
    it('sin submenús configurados (ve todo) entra a la pantalla por defecto', () => {
        expect(rutaDeEntradaDelModulo(usuario(), COMPROBANTES)).toBe(SUNAT);
        expect(rutaDeEntradaDelModulo(usuario([]), COMPROBANTES)).toBe(SUNAT);
    });

    it('si el administrador le quitó la pantalla por defecto, entra por la primera que sí tiene', () => {
        const asesora = usuario(['comprobantes:emitir', 'comprobantes:informales', 'ventas:panel']);
        expect(rutaDeEntradaDelModulo(asesora, COMPROBANTES)).toBe('/administrador/facturacion/nuevo');
        const soloPedidos = usuario(['comprobantes:informales', 'ventas:panel']);
        expect(rutaDeEntradaDelModulo(soloPedidos, COMPROBANTES)).toBe('/administrador/facturacion/comprobantes-informales');
    });

    it('si la conserva, no cambia nada', () => {
        expect(rutaDeEntradaDelModulo(usuario(['comprobantes:lista', 'comprobantes:informales']), COMPROBANTES)).toBe(SUNAT);
    });

    it('el administrador de la empresa siempre entra a la pantalla por defecto', () => {
        expect(rutaDeEntradaDelModulo({ rol: 'ADMIN_EMPRESA', empresa, subModulos: [{ codigo: 'comprobantes:informales' }] }, COMPROBANTES)).toBe(SUNAT);
    });

    it('no depende de marcas del usuario: solo de sus submenús', () => {
        expect(rutaDeEntradaDelModulo(usuario(undefined, { soloNotasPedido: true }), COMPROBANTES)).toBe(SUNAT);
    });

    it('un módulo cuya pantalla por defecto no es un submenú se respeta', () => {
        const modulo = { id: 50, codigo: 'x-sin-catalogo', ruta: '/administrador/x', subModulos: [{ id: 70, moduloId: 50, codigo: 'x:otra', nombre: 'Otra', ruta: '/administrador/x/otra', orden: 1 }] };
        expect(rutaDeEntradaDelModulo({ rol: 'USUARIO_EMPRESA', permisos: ['*'], empresa: { plan: {} } }, modulo)).toBe('/administrador/x');
    });
});

describe('aterrizaje tras iniciar sesión', () => {
    it('la asesora sin "Comprobantes SUNAT" cae en su primera pantalla permitida', () => {
        expect(rutaDeAterrizaje(usuario(['comprobantes:informales', 'ventas:panel']), SUNAT)).toBe('/administrador/facturacion/comprobantes-informales');
    });
    it('quien la tiene, y cualquier otra ruta, quedan igual', () => {
        expect(rutaDeAterrizaje(usuario(), SUNAT)).toBe(SUNAT);
        expect(rutaDeAterrizaje(usuario(['comprobantes:informales']), '/administrador')).toBe('/administrador');
        expect(rutaDeAterrizaje(null, SUNAT)).toBe(SUNAT);
    });
});
