/**
 * Llamadas de Guías recibidas (`@Controller('guias-recibidas')`). Devuelven el
 * dato ya desenvuelto del `{ code, message, data }` global y, si fallan, lanzan
 * un Error con el mensaje del backend listo para mostrar.
 */
import apiClient from '@/utils/apiClient'
import { prepararFoto } from '@/utils/fotoParaSubir'
import { LADO_FOTO, type ClienteOpcion, type GuiaRecibida, type ListaGuias } from './guiasRecibidasModelo'

const dato = (res: any) => res?.data?.data ?? res?.data

/** Lo que dice multer cuando se pasa de tamaño o de cantidad, en castellano. */
const TRADUCCIONES: Record<string, string> = {
    'File too large': 'La foto pesa demasiado (máximo 12 MB).',
    'Too many files': 'Una guía puede tener hasta 6 fotos.',
}

export const mensajeDeError = (error: any, porDefecto: string): string => {
    const m = error?.response?.data?.message
    if (Array.isArray(m)) return m.join('. ')
    if (typeof m === 'string' && m) return TRADUCCIONES[m] ?? m
    return porDefecto
}

async function llamar<T>(fn: () => Promise<any>, porDefecto: string): Promise<T> {
    try {
        return dato(await fn()) as T
    } catch (error: any) {
        throw new Error(mensajeDeError(error, porDefecto))
    }
}

/** El HEIC del iPhone no lo acepta el servidor y una foto de 12 MP por datos móviles no sube. */
async function formularioConFotos(campos: Record<string, string>, fotos: File[]): Promise<FormData> {
    const listas = await Promise.all(fotos.map((f) => prepararFoto(f, LADO_FOTO)))
    const form = new FormData()
    for (const [k, v] of Object.entries(campos)) form.append(k, v)
    for (const f of listas) form.append('fotos', f)
    return form
}

export async function listarGuias(params: Record<string, string | number>): Promise<ListaGuias> {
    const lista = await llamar<ListaGuias>(() => apiClient.get('/guias-recibidas', { params }), 'No se pudieron cargar las guías.')
    return {
        items: Array.isArray(lista?.items) ? lista.items : [],
        total: Number(lista?.total ?? 0),
        page: Number(lista?.page ?? 1),
        limit: Number(lista?.limit ?? 20),
    }
}

export const crearGuia = async (campos: Record<string, string>, fotos: File[]) => {
    const form = await formularioConFotos(campos, fotos)
    return llamar<GuiaRecibida>(() => apiClient.post('/guias-recibidas', form), 'No se pudo guardar la guía.')
}

export const editarGuia = (id: number, cambios: Record<string, unknown>) =>
    llamar<GuiaRecibida>(() => apiClient.patch(`/guias-recibidas/${id}`, cambios), 'No se pudo guardar el cambio.')

export const agregarFotos = async (id: number, fotos: File[]) => {
    const form = await formularioConFotos({}, fotos)
    return llamar<GuiaRecibida>(() => apiClient.post(`/guias-recibidas/${id}/fotos`, form), 'No se pudieron subir las fotos.')
}

export const quitarFoto = (id: number, fotoId: number) =>
    llamar<GuiaRecibida>(() => apiClient.delete(`/guias-recibidas/${id}/fotos/${fotoId}`), 'No se pudo quitar la foto.')

export const anularGuia = (id: number, motivo: string) =>
    llamar<GuiaRecibida>(() => apiClient.post(`/guias-recibidas/${id}/anular`, { motivo }), 'No se pudo anular la guía.')

export async function buscarClientes(texto: string): Promise<ClienteOpcion[]> {
    const res = await llamar<any>(() => apiClient.get('/clientes', { params: { search: texto, limit: 8 } }), 'No se pudo buscar clientes.')
    const lista = Array.isArray(res?.clientes) ? res.clientes : []
    return lista.map((c: any) => ({ id: c.id, nombre: c.nombre, nroDoc: c.nroDoc ?? null }))
}
