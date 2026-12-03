import { adminConModulosLimitados, hasPermission } from '../permissions';

const plan = { modulosAsignados: ['comprobantes', 'ventas', 'compras', 'usuarios'].map((codigo) => ({ modulo: { codigo } })) };
const admin = (id: number, permisos: string[], usuarioPrincipalId: number | null) =>
    ({ id, rol: 'ADMIN_EMPRESA' as const, permisos, empresa: { usuarioPrincipalId, plan } });

describe('Usuario principal (PUNTO FERRETERO 03-12)', () => {
    it('con principal, un admin con lista ve solo sus módulos', () => {
        const gabriela = admin(219, ['comprobantes', 'ventas'], 300);
        expect(adminConModulosLimitados(gabriela)).toBe(true);
        expect(hasPermission(gabriela, 'ventas')).toBe(true);
        expect(hasPermission(gabriela, 'compras')).toBe(false);
    });
    it('el principal, los admins con acceso completo y las empresas sin principal ven todo', () => {
        expect(hasPermission(admin(300, ['ventas'], 300), 'compras')).toBe(true);
        expect(hasPermission(admin(219, ['*'], 300), 'compras')).toBe(true);
        expect(hasPermission(admin(219, [], 300), 'compras')).toBe(true);
        expect(hasPermission(admin(219, ['ventas'], null), 'compras')).toBe(true);
    });
    it('el plan sigue mandando sobre todos', () => {
        expect(hasPermission(admin(300, ['*'], 300), 'contabilidad')).toBe(false);
    });
});
