/**
 * Llamadas de las encuestas de satisfacción (`@Controller('encuestas')`).
 * Devuelven el dato ya desenvuelto del `{ code, message, data }` global y, si
 * fallan, lanzan un Error con el mensaje del backend listo para mostrar.
 */
import apiClient from '@/utils/apiClient'
import type { ConfigEncuestas, ListaEncuestas, ResumenEncuestas } from './encuestasModelo'

const dato = (res: any) => res?.data?.data ?? res?.data

export const mensajeDeError = (error: any, porDefecto: string): string => {
    const m = error?.response?.data?.message
    if (Array.isArray(m)) return m.join('. ')
    if (typeof m === 'string' && m) return m
    return porDefecto
}

async function llamar<T>(fn: () => Promise<any>, porDefecto: string): Promise<T> {
    try {
        return dato(await fn()) as T
    } catch (error: any) {
        throw new Error(mensajeDeError(error, porDefecto))
    }
}

export const obtenerConfig = () =>
    llamar<ConfigEncuestas>(() => apiClient.get('/encuestas/config'), 'No se pudo cargar la configuración.')

export const guardarConfig = (cambios: { activa?: boolean; mensaje?: string | null }) =>
    llamar<ConfigEncuestas>(() => apiClient.put('/encuestas/config', cambios), 'No se pudo guardar la configuración.')

export const obtenerResumen = (params: Record<string, string | number>) =>
    llamar<ResumenEncuestas>(() => apiClient.get('/encuestas/resumen', { params }), 'No se pudo cargar el resumen.')

export async function listarEncuestas(params: Record<string, string | number>): Promise<ListaEncuestas> {
    try {
        const res: any = await apiClient.get('/encuestas', { params })
        // El listado ya trae su propio `data`: el interceptor lo deja en `res.data.data`
        // o, si lo aplanó, directo en `res.data`.
        const cuerpo = res?.data
        const lista = Array.isArray(cuerpo?.data) ? cuerpo : cuerpo?.data
        return {
            data: Array.isArray(lista?.data) ? lista.data : [],
            total: Number(lista?.total ?? 0),
            page: Number(lista?.page ?? 1),
            totalPages: Number(lista?.totalPages ?? 1),
        }
    } catch (error: any) {
        throw new Error(mensajeDeError(error, 'No se pudieron cargar las encuestas.'))
    }
}
