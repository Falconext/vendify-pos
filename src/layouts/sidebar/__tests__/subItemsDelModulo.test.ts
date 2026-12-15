/**
 * El submenú sale solo de los submódulos de la tabla (Sistema → Módulos), por
 * plan y por usuario. Antes Kardex, Tienda, Vehículos, Agenda, Couriers y
 * Médicos tenían ítems escritos en duro que no se podían quitar de un plan ni
 * de un usuario.
 */
import fs from 'fs';
import path from 'path';
import { MODULE_META, subItemsDelModulo } from '../sidebarMeta';

const sm = (moduloId: number, codigo: string, orden: number, ruta = `/administrador/${codigo.replace(':', '/')}`) => ({
  id: orden + moduloId * 100, moduloId, codigo, nombre: codigo.split(':')[1], ruta, orden,
});

const KARDEX = {
  id: 4,
  codigo: 'kardex',
  subModulos: [
    sm(4, 'kardex:productos', 2),
    sm(4, 'kardex:mermas', 10),
    sm(4, 'kardex:lotes', 7),
    sm(4, 'kardex:listas-precio', 12),
    sm(4, 'kardex:inventario-valorizado', 11),
  ],
};

const admin = (extra: any = {}) => ({ rol: 'ADMIN_EMPRESA', empresa: { rubro: { nombre: 'Ferretería' }, plan: {} }, ...extra });
const codigos = (auth: any, modulo: any = KARDEX) => subItemsDelModulo(auth, modulo).map((i) => i.codigo);

describe('subItemsDelModulo', () => {
  it('ordena por `orden` y respeta las condiciones de rubro', () => {
    expect(codigos(admin())).toEqual(['kardex:productos', 'kardex:mermas', 'kardex:inventario-valorizado', 'kardex:listas-precio']);
    const farmacia = admin({ empresa: { rubro: { nombre: 'Farmacia' }, plan: {} } });
    expect(codigos(farmacia)).toContain('kardex:lotes');
  });

  it('el plan manda: solo los submódulos que el plan tiene de ese módulo', () => {
    const auth = admin({
      empresa: { rubro: { nombre: 'Bodega' }, plan: { subModulosAsignados: [{ subModulo: KARDEX.subModulos[0] }, { subModulo: KARDEX.subModulos[1] }] } },
    });
    expect(codigos(auth)).toEqual(['kardex:productos', 'kardex:mermas']);
  });

  it('el usuario con submódulos elegidos solo ve esos', () => {
    const usuario = {
      rol: 'USUARIO_EMPRESA',
      permisos: ['kardex'],
      subModulos: [{ codigo: 'kardex:productos' }, { codigo: 'kardex:listas-precio' }],
      empresa: { rubro: { nombre: 'Bodega' }, plan: {} },
    };
    expect(codigos(usuario)).toEqual(['kardex:productos', 'kardex:listas-precio']);
  });

  it('un código repetido sale una sola vez', () => {
    const doble = { ...KARDEX, subModulos: [...KARDEX.subModulos, sm(4, 'kardex:mermas', 10)] };
    expect(codigos(admin(), doble).filter((c) => c === 'kardex:mermas')).toHaveLength(1);
  });

  it('las características del plan siguen mandando (Agenda, Couriers)', () => {
    const miNegocio = { id: 21, subModulos: [sm(21, 'mi-negocio:agenda', 4)] };
    const ventas = { id: 22, subModulos: [sm(22, 'ventas:couriers', 4)] };
    const sinFunciones = admin({ empresa: { plan: { features: {} } } });
    const conFunciones = admin({ empresa: { plan: { features: { tieneAgenda: true, tieneOlva: true } } } });
    expect(codigos(sinFunciones, miNegocio)).toEqual([]);
    expect(codigos(sinFunciones, ventas)).toEqual([]);
    expect(codigos(conFunciones, miNegocio)).toEqual(['mi-negocio:agenda']);
    expect(codigos(conFunciones, ventas)).toEqual(['ventas:couriers']);
  });

  it('farmacia ve Médicos bajo Clientes', () => {
    const clientes = { id: 7, subModulos: [sm(7, 'clientes:medicos', 5, '/administrador/medicos')] };
    const farmacia = admin({ empresa: { rubro: { nombre: 'Farmacia' }, plan: {} } });
    expect(subItemsDelModulo(farmacia, clientes)).toEqual([{ codigo: 'clientes:medicos', nombre: '🩺 Médicos', ruta: '/administrador/medicos', end: undefined }]);
    expect(codigos(admin(), clientes)).toEqual([]);
  });
});

describe('sin ítems escritos en duro', () => {
  it('ningún módulo agrega entradas por fuera de la tabla', () => {
    for (const meta of Object.values(MODULE_META)) expect(meta).not.toHaveProperty('extraItems');
    const fuente = fs.readFileSync(path.join(__dirname, '..', '..', 'AdminLayout.tsx'), 'utf-8');
    expect(fuente).not.toContain('extraItems');
  });
});

describe('etiquetaDeRuta', () => {
  it('toma el nombre de la opción del menú; gana la ruta más específica', () => {
    const { etiquetaDeRuta } = jest.requireActual('../sidebarMeta');
    const produccion = { id: 41, subModulos: [sm(41, 'produccion:recetas', 1), sm(41, 'produccion:ordenes', 2)] };
    const listas = { id: 4, subModulos: [sm(4, 'kardex:listas-precio', 12, '/administrador/listas-precio'), sm(4, 'kardex:reprecio-masivo', 13, '/administrador/listas-precio/reprecio')] };
    expect(etiquetaDeRuta('/administrador/produccion/recetas', admin(), [produccion])).toBe('recetas');
    expect(etiquetaDeRuta('/administrador/listas-precio/reprecio', admin(), [listas])).toBe('reprecio-masivo');
    expect(etiquetaDeRuta('/administrador/otra', admin(), [produccion])).toBeNull();
  });
});
