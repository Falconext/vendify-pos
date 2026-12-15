/**
 * Llamadas del reparto propio (`@Controller('reparto')`). Todas devuelven el
 * dato ya desenvuelto del `{ code, message, data }` global y, si fallan, lanzan
 * un Error con el mensaje del backend listo para mostrar.
 */
import apiClient from '@/utils/apiClient';
import { prepararFoto } from '@/utils/fotoParaSubir';
import type {
    EntregaMotorizado, FilaReparto, MotorizadoOpcion, RespuestaMisEntregas, RespuestaPedidosJefe,
} from './repartoModelo';

const dato = (res: any) => res?.data?.data ?? res?.data;

export const mensajeDeError = (error: any, porDefecto: string): string => {
    const m = error?.response?.data?.message;
    if (Array.isArray(m)) return m.join('. ');
    if (typeof m === 'string' && m) return m;
    if (!error?.response) return 'Sin conexión. Intenta de nuevo cuando tengas señal.';
    return porDefecto;
};

async function llamar<T>(fn: () => Promise<any>, porDefecto: string): Promise<T> {
    try {
        return dato(await fn()) as T;
    } catch (error: any) {
        throw new Error(mensajeDeError(error, porDefecto));
    }
}

/* ── Jefe ──────────────────────────────────────────────────────────────── */

export interface FiltrosJefe {
    fecha?: string;
    fechaFin?: string;
    situacion?: string;
    repartidorId?: number | null;
    sinAsignar?: boolean;
    buscar?: string;
    page?: number;
    limit?: number;
}

export function consultaJefe(f: FiltrosJefe): string {
    const q = new URLSearchParams();
    if (f.fecha) q.set('fecha', f.fecha);
    if (f.fechaFin) q.set('fechaFin', f.fechaFin);
    if (f.situacion) q.set('situacion', f.situacion);
    if (f.repartidorId != null) q.set('repartidorId', String(f.repartidorId));
    if (f.sinAsignar) q.set('sinAsignar', '1');
    if (f.buscar?.trim()) q.set('buscar', f.buscar.trim());
    q.set('page', String(f.page ?? 1));
    q.set('limit', String(f.limit ?? 50));
    return q.toString();
}

export const listarPedidosJefe = (f: FiltrosJefe) =>
    llamar<RespuestaPedidosJefe>(() => apiClient.get(`/reparto/jefe/pedidos?${consultaJefe(f)}`), 'No se pudo cargar el reparto.');

export const listarMotorizados = () =>
    llamar<MotorizadoOpcion[]>(() => apiClient.get('/reparto/jefe/motorizados'), 'No se pudieron cargar los motorizados.');

export const asignarPedidos = (comprobanteIds: number[], repartidorId: number | null) =>
    llamar<{ asignados: number; omitidos: { comprobanteId: number; motivo: string }[] }>(
        () => apiClient.post('/reparto/jefe/asignar', { comprobanteIds, repartidorId }),
        'No se pudo asignar.',
    );

export const reprogramarPedido = (
    comprobanteId: number,
    body: { fechaEstimada?: string; repartidorId?: number | null; turnoEnvio?: string },
) => llamar<FilaReparto>(() => apiClient.post(`/reparto/jefe/pedidos/${comprobanteId}/reprogramar`, body), 'No se pudo reprogramar.');

export const devolverPedido = (comprobanteId: number, nota?: string) =>
    llamar<FilaReparto>(
        () => apiClient.post(`/reparto/jefe/pedidos/${comprobanteId}/devolver`, nota?.trim() ? { nota: nota.trim() } : {}),
        'No se pudo marcar como devuelto.',
    );

export const confirmarCobro = (comprobanteId: number, body: { monto?: number; medio?: string; referencia?: string; pagoFlete?: number }) =>
    llamar<FilaReparto>(() => apiClient.post(`/reparto/jefe/pedidos/${comprobanteId}/confirmar-cobro`, body), 'No se pudo confirmar el cobro.');

/* ── Motorizado ────────────────────────────────────────────────────────── */

export const listarMisEntregas = (fecha: string, ver: 'PENDIENTES' | 'HECHAS' | 'TODAS' = 'TODAS') =>
    llamar<RespuestaMisEntregas>(
        () => apiClient.get(`/reparto/mis-entregas?fecha=${encodeURIComponent(fecha)}&ver=${ver}`),
        'No se pudieron cargar tus entregas.',
    );

export const marcarEstadoEntrega = (comprobanteId: number, estado: 'EN_CAMINO' | 'ENTREGADO') =>
    llamar<EntregaMotorizado>(() => apiClient.patch(`/reparto/mis-entregas/${comprobanteId}/estado`, { estado }), 'No se pudo guardar. Intenta de nuevo.');

export const marcarNoEntregado = (comprobanteId: number, motivo: string, nota?: string) =>
    llamar<EntregaMotorizado>(
        () => apiClient.post(`/reparto/mis-entregas/${comprobanteId}/no-entregado`, { motivo, ...(nota?.trim() ? { nota: nota.trim() } : {}) }),
        'No se pudo guardar. Intenta de nuevo.',
    );

export const declararCobro = (comprobanteId: number, body: { monto: number; medio: string; referencia?: string }) =>
    llamar<EntregaMotorizado>(() => apiClient.post(`/reparto/mis-entregas/${comprobanteId}/cobro`, body), 'No se pudo registrar el cobro.');

/** Sube hasta 6 fotos de la entrega, reducidas antes (datos móviles, HEIC). */
export async function subirFotosEntrega(comprobanteId: number, archivos: File[], nota?: string): Promise<any> {
    const fd = new FormData();
    const listas = await Promise.all(archivos.slice(0, 6).map((a) => prepararFoto(a)));
    listas.forEach((f) => fd.append('fotos', f));
    if (nota?.trim()) fd.append('nota', nota.trim());
    return llamar<any>(
        () => apiClient.post(`/reparto/mis-entregas/${comprobanteId}/evidencias`, fd),
        'No se pudo subir la foto. Intenta de nuevo.',
    );
}
