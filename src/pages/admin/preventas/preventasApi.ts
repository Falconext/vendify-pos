/**
 * Llamadas de preventas (`@Controller('preventas')`). Devuelven el dato ya
 * desenvuelto del `{ code, message, data }` global y, si fallan, lanzan un
 * Error con el mensaje del backend listo para mostrar.
 */
import apiClient from '@/utils/apiClient';
import { consultaPreventas, type ProductoPreventa, type RespuestaPreventas } from './preventasModelo';

const dato = (res: any) => res?.data?.data ?? res?.data;

const mensajeDeError = (error: any, porDefecto: string): string => {
    const m = error?.response?.data?.message;
    if (Array.isArray(m)) return m.join('. ');
    if (typeof m === 'string' && m) return m;
    if (!error?.response) return 'Sin conexión. Intenta de nuevo.';
    return porDefecto;
};

async function llamar<T>(fn: () => Promise<any>, porDefecto: string): Promise<T> {
    try {
        return dato(await fn()) as T;
    } catch (error: any) {
        throw new Error(mensajeDeError(error, porDefecto));
    }
}

export const listarPreventas = (f: Parameters<typeof consultaPreventas>[0]) =>
    llamar<RespuestaPreventas>(() => apiClient.get(`/preventas?${consultaPreventas(f)}`), 'No se pudieron cargar las preventas.');

export const listarProductosPreventa = () =>
    llamar<ProductoPreventa[]>(() => apiClient.get('/preventas/productos'), 'No se pudo cargar el resumen por producto.');

export const recalcularPreventas = (productoId?: number) =>
    llamar<{ productos: number; cambios: number }>(
        () => apiClient.post('/preventas/recalcular', productoId ? { productoId } : {}),
        'No se pudo recalcular.',
    );
