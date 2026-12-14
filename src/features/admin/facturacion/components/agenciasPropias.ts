import { del, get, patch, post } from '@/utils/fetch';

/**
 * Agencias que registra el administrador (opción `agenciasPropiasActivo`):
 * Marvisur, Cavassa, la del pueblo… sin integración, solo para elegirlas al
 * coordinar el envío con sus datos y su flete.
 */
export interface AgenciaPropia {
    id: number;
    nombre: string;
    direccion?: string | null;
    distrito?: string | null;
    provincia?: string | null;
    departamento?: string | null;
    referencia?: string | null;
    costoFlete?: number | string | null;
    activo?: boolean;
}

export type AgenciaPropiaForm = Omit<AgenciaPropia, 'id' | 'activo'>;

const lista = (r: any): AgenciaPropia[] => {
    const d = r?.data ?? r;
    return Array.isArray(d) ? d : [];
};

let cache: Promise<AgenciaPropia[]> | null = null;

/** Las activas, una vez por sesión (se vuelve a pedir tras editar en Perfil). */
export const agenciasPropias = () => {
    cache ??= get<AgenciaPropia[]>('envio-despacho/agencias-propias').then((r: any) => {
        // Si falla, se vuelve a pedir la próxima vez.
        if (r?.success === false) cache = null;
        return lista(r);
    });
    return cache;
};

export const olvidarAgenciasPropias = () => { cache = null; };

/** Todas, también las desactivadas (Perfil, solo administrador). */
export const todasLasAgenciasPropias = async () => {
    const r: any = await get<AgenciaPropia[]>('envio-despacho/agencias-propias?todas=1');
    if (r?.success === false) throw new Error(r.error || 'No se pudieron cargar las agencias');
    return lista(r);
};

const respuestaOError = (r: any) => {
    if (r?.success === false) throw new Error(r?.error || r?.message || 'No se pudo guardar la agencia');
    olvidarAgenciasPropias();
    return r?.data ?? r;
};

export const crearAgenciaPropia = async (datos: AgenciaPropiaForm) => respuestaOError(await post('envio-despacho/agencias-propias', datos));
export const editarAgenciaPropia = async (id: number, datos: Partial<AgenciaPropiaForm> & { activo?: boolean }) =>
    respuestaOError(await patch(`envio-despacho/agencias-propias/${id}`, datos));
export const desactivarAgenciaPropia = async (id: number) => respuestaOError(await del(`envio-despacho/agencias-propias/${id}`));
