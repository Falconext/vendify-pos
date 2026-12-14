import { useState } from 'react';
import { Icon } from '@iconify/react';
import useEmpresasStore from '@/zustand/empresas';
import { useAuthStore } from '@/zustand/auth';
import useAlertStore from '@/zustand/alert';
import { MEDIOS_PAGO_EXTRA, METODOS_BASE, mediosExtraDeEmpresa } from '@/utils/mediosPago';

/**
 * Medios de pago del POS. Los cinco de siempre salen siempre; los adicionales
 * (Izipay, Niubiz, Mercado Pago, BBVA QR) solo si la empresa los activa aquí.
 * Debajo, en cada cuenta bancaria, se elige en qué banco abona cada uno.
 */
export default function MediosPagoConfig() {
  const empresa = (useAuthStore((s) => s.auth) as any)?.empresa;
  const activos = mediosExtraDeEmpresa(empresa).map((m) => m.codigo);
  const [guardando, setGuardando] = useState<string | null>(null);

  const alternar = async (codigo: string) => {
    if (guardando) return;
    const nuevos = activos.includes(codigo) ? activos.filter((c) => c !== codigo) : [...activos, codigo];
    setGuardando(codigo);
    try {
      await useEmpresasStore.getState().actualizarMiEmpresa({ mediosPagoExtra: nuevos } as any);
      // El POS lee la sesión: se ve al instante, sin volver a entrar.
      useAuthStore.setState((state: any) =>
        state.auth ? { auth: { ...state.auth, empresa: { ...state.auth.empresa, mediosPagoExtra: nuevos } } } : state,
      );
    } catch (error: any) {
      useAlertStore.getState().alert(error?.response?.data?.message || error?.message || 'No se pudo guardar', 'error');
    } finally {
      setGuardando(null);
    }
  };

  return (
    <div className="rounded-2xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-4" data-testid="medios-pago-config">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
        <Icon icon="solar:wallet-money-bold-duotone" className="text-emerald-500" width={20} />
        Medios de pago del POS
      </h3>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
        {METODOS_BASE.join(', ')} salen siempre. Activa los demás que usa tu negocio y aparecerán al cobrar.
        Después, en la cuenta bancaria, marca en qué banco abona cada uno.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {MEDIOS_PAGO_EXTRA.map((m) => {
          const activo = activos.includes(m.codigo);
          return (
            <button
              key={m.codigo}
              type="button"
              role="switch"
              aria-checked={activo}
              disabled={guardando !== null}
              onClick={() => alternar(m.codigo)}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors disabled:opacity-70 ${
                activo
                  ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-900/10'
                  : 'border-gray-200 dark:border-slate-700 hover:border-emerald-300'
              }`}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: m.color }}>
                <Icon icon={m.icono} width={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900 dark:text-white">{m.etiqueta}</span>
                <span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">{m.detalle}</span>
              </span>
              <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${activo ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${activo ? 'left-[18px]' : 'left-0.5'}`} />
              </span>
              {guardando === m.codigo && <Icon icon="svg-spinners:ring-resize" className="text-emerald-500" />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-gray-400">
        Las transferencias al BCP, BBVA o Interbank se cobran con "Transferencia" y eligiendo la cuenta de destino.
      </p>
    </div>
  );
}
