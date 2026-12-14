/**
 * El "panel" del motorizado: una cabecera con su nombre y salir, y sus
 * entregas. Sin menú, sin campana, sin avisos de suscripción.
 *
 * No es AdminLayout con cosas ocultas a propósito: AdminLayout abre el
 * WebSocket de notificaciones y monta widgets (soporte, avisos de plan y de
 * couriers) que llaman a rutas que el backend le cierra a este usuario (403
 * "Tu usuario es de reparto…"). Acá solo se llama a `auth/*` y
 * `reparto/mis-entregas*`.
 */
import { Suspense, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useAuthStore } from '@/zustand/auth';
import { useThemeStore } from '@/zustand/theme';

export default function MotorizadoLayout() {
    const auth = useAuthStore((s: any) => s.auth);
    const initTheme = useThemeStore((s: any) => s.initTheme);
    const navigate = useNavigate();

    useEffect(() => { initTheme?.(); }, [initTheme]);

    const salir = () => {
        useAuthStore.getState().logout();
        navigate('/login', { replace: true });
    };

    const empresa = auth?.empresa?.nombreComercial || auth?.empresa?.razonSocial || 'Reparto';

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-[#0A0D14]" data-testid="layout-motorizado">
            <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                        <Icon icon="solar:scooter-bold" width={20} />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{empresa}</p>
                        <p className="truncate text-xs text-gray-500 dark:text-gray-400">{auth?.repartidor?.nombre || auth?.nombre || ''}</p>
                    </div>
                </div>
                <button type="button" onClick={salir} data-testid="motorizado-salir"
                        className="flex shrink-0 items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-bold text-gray-600 dark:border-slate-700 dark:text-gray-300">
                    <Icon icon="solar:logout-2-bold" width={18} />
                    Salir
                </button>
            </header>
            <main className="px-4 py-4">
                <Suspense fallback={<p className="py-10 text-center text-sm text-gray-500">Cargando…</p>}>
                    <Outlet />
                </Suspense>
            </main>
        </div>
    );
}
