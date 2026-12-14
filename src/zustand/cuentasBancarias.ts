import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { get, post, put, del } from '../utils/fetch';
import useAlertStore from './alert';
import { useAuthStore } from './auth';

/**
 * Mantiene sincronizadas las cuentas activas dentro de la sesión (auth.empresa),
 * que es de donde leen los comprobantes/cotizaciones para mostrar los datos
 * bancarios. Así, al crear/editar/desactivar una cuenta, el PDF y la vista de
 * "cotizaciones/nuevo" se actualizan al instante sin recargar la página.
 */
const sincronizarAuth = (cuentas: ICuentaBancaria[]) => {
  const activas = cuentas.filter((c) => c.activo);
  useAuthStore.setState((state: any) =>
    state.auth
      ? { auth: { ...state.auth, empresa: { ...state.auth.empresa, cuentasBancarias: activas } } }
      : state,
  );
};

export const BANCOS_PERU = ['BCP', 'INTERBANK', 'BBVA', 'SCOTIABANK', 'PICHINCHA', 'BANBIF', 'NACION', 'OTROS'] as const;
export type BancoPeru = typeof BANCOS_PERU[number];

export interface ICuentaBancaria {
  id: number;
  empresaId: number;
  banco: string;
  numeroCuenta: string;
  cci?: string | null;
  titular?: string | null;
  tipoCuenta: string;
  moneda: string;
  alias?: string | null;
  activo: boolean;
  mostrarEnCotizacion: boolean;
  // 'YAPE' | 'PLIN' | null — los pagos con ese medio abonan automáticamente
  // a esta cuenta (máx. una cuenta activa por medio).
  medioPagoVinculado?: string | null;
  // Todos los medios que abonan en esta cuenta (BCP: Yape, Niubiz POS, Mercado
  // Pago…). Reemplaza a `medioPagoVinculado`; máx. una cuenta activa por medio.
  mediosPagoVinculados?: string[];
  // Lo que había en la cuenta al empezar `saldoInicialFecha`.
  saldoInicial?: number | string | null;
  saldoInicialFecha?: string | null;
  creadoEn: string;
}

export interface ICreateCuentaBancaria {
  banco: string;
  numeroCuenta: string;
  cci?: string;
  titular?: string;
  tipoCuenta?: string;
  moneda?: string;
  alias?: string;
  mostrarEnCotizacion?: boolean;
  medioPagoVinculado?: string | null;
  mediosPagoVinculados?: string[];
  saldoInicial?: number | null;
  saldoInicialFecha?: string | null;
}

export interface IUpdateCuentaBancaria extends Partial<ICreateCuentaBancaria> {
  activo?: boolean;
}

export interface ICuentaSaldo extends ICuentaBancaria {
  ingresos: number;
  egresos: number;
  saldo: number;
}

export interface IMovimientoBanco {
  id: string;
  fecha: string;
  tipo: 'INGRESO' | 'EGRESO';
  origen: 'COBRO' | 'DEPOSITO' | 'COMPRA' | 'GASTO';
  concepto: string;
  referencia: string | null;
  monto: number;
}

export interface IMovimientosResp {
  cuenta: ICuentaBancaria;
  ingresos: number;
  egresos: number;
  saldo: number;
  saldoInicial?: number;
  movimientos: IMovimientoBanco[];
}

interface CuentasBancariasState {
  cuentas: ICuentaBancaria[];
  saldos: ICuentaSaldo[];
  loading: boolean;
  loadingSaldos: boolean;
  listar: () => Promise<void>;
  cargarSaldos: () => Promise<void>;
  obtenerMovimientos: (
    id: number,
    desde?: string,
    hasta?: string,
  ) => Promise<IMovimientosResp | null>;
  crear: (data: ICreateCuentaBancaria) => Promise<void>;
  actualizar: (id: number, data: IUpdateCuentaBancaria) => Promise<void>;
  eliminar: (id: number) => Promise<void>;
}

export const useCuentasBancariasStore = create<CuentasBancariasState>()(
  devtools(
    (set, getState: () => CuentasBancariasState) => ({
      cuentas: [],
      saldos: [],
      loading: false,
      loadingSaldos: false,

      cargarSaldos: async () => {
        try {
          set({ loadingSaldos: true });
          const res: any = await get('empresa/cuentas-bancarias/saldos');
          if (res.code === 1) set({ saldos: res.data || [] });
        } catch {
          // silencioso
        } finally {
          set({ loadingSaldos: false });
        }
      },

      obtenerMovimientos: async (id, desde, hasta) => {
        try {
          const qs = new URLSearchParams();
          if (desde) qs.set('desde', desde);
          if (hasta) qs.set('hasta', hasta);
          const suffix = qs.toString() ? `?${qs.toString()}` : '';
          const res: any = await get(
            `empresa/cuentas-bancarias/${id}/movimientos${suffix}`,
          );
          if (res.code === 1) return res.data as IMovimientosResp;
          return null;
        } catch {
          return null;
        }
      },

      listar: async () => {
        try {
          set({ loading: true });
          const res: any = await get('empresa/cuentas-bancarias');
          if (res.code === 1) {
            set({ cuentas: res.data || [] });
            sincronizarAuth(res.data || []);
          }
        } catch {
          // silencioso
        } finally {
          set({ loading: false });
        }
      },

      crear: async (data) => {
        try {
          set({ loading: true });
          const res: any = await post('empresa/cuentas-bancarias', data);
          if (res.code === 1) {
            set((state) => ({ cuentas: [...state.cuentas, res.data] }));
            sincronizarAuth(getState().cuentas);
            getState().cargarSaldos();
            useAlertStore.getState().alert('Cuenta bancaria creada', 'success');
          } else {
            useAlertStore.getState().alert(res.message || 'Error al crear cuenta', 'error');
          }
        } finally {
          set({ loading: false });
        }
      },

      actualizar: async (id, data) => {
        try {
          set({ loading: true });
          const res: any = await put(`empresa/cuentas-bancarias/${id}`, data);
          if (res.code === 1) {
            set((state) => ({
              cuentas: state.cuentas.map((c) => (c.id === id ? res.data : c)),
            }));
            sincronizarAuth(getState().cuentas);
            getState().cargarSaldos();
            useAlertStore.getState().alert('Cuenta bancaria actualizada', 'success');
          } else {
            useAlertStore.getState().alert(res.message || 'Error al actualizar', 'error');
          }
        } finally {
          set({ loading: false });
        }
      },

      eliminar: async (id) => {
        try {
          set({ loading: true });
          const res: any = await del(`empresa/cuentas-bancarias/${id}`);
          if (res.code === 1) {
            set((state) => ({
              cuentas: state.cuentas.map((c) => (c.id === id ? { ...c, activo: false } : c)),
            }));
            sincronizarAuth(getState().cuentas);
            useAlertStore.getState().alert('Cuenta bancaria desactivada', 'success');
          } else {
            useAlertStore.getState().alert(res.message || 'Error al eliminar', 'error');
          }
        } finally {
          set({ loading: false });
        }
      },
    }),
    { name: 'cuentas-bancarias' }
  )
);
