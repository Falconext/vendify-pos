/**
 * Página de encuestas de administración contra el contrato de `/encuestas/*`:
 * resumen, tabla por asesor, listado con filtros, configuración y acceso.
 */
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import '@testing-library/jest-dom'
import { MemoryRouter } from 'react-router-dom'

const CONFIG = {
    activa: false, desde: null, mensaje: 'Hola {{nombre}} {{enlace}}', mensajePorDefecto: 'Hola {{nombre}} {{enlace}}',
    mensajePropio: false, whatsappConectado: false,
}
const RESUMEN = {
    enviadas: 5, respondidas: 3, tasaRespuesta: 60, promedioAsesor: 3.67, promedioExperiencia: 4.33,
    porVendedor: [
        { vendedorId: 5, nombre: 'Juan Asesor', enviadas: 3, respondidas: 2, promedioAsesor: 3.5, promedioExperiencia: 4.5, bajas: 1 },
        { vendedorId: 6, nombre: 'Rosa Asesora', enviadas: 2, respondidas: 1, promedioAsesor: 4, promedioExperiencia: 4, bajas: 0 },
    ],
}
const FILAS = [
    { id: 1, comprobanteId: 50, referencia: 'NV01-00000012', fecha: '2026-12-05T15:00:00Z', cliente: 'Luis Ramos', vendedor: 'Juan Asesor', vendedorId: 5,
      envioEstado: 'ENVIADA', enviadaEn: '2026-12-05T16:00:00Z', notaAsesor: 2, notaExperiencia: 5, comentario: 'Demoró en responder', respondidaEn: '2026-12-05T17:00:00Z' },
    { id: 2, comprobanteId: 51, referencia: 'B001-00000003', fecha: '2026-12-06T15:00:00Z', cliente: 'Ana Díaz', vendedor: 'Rosa Asesora', vendedorId: 6,
      envioEstado: 'ERROR', enviadaEn: null, notaAsesor: null, notaExperiencia: null, comentario: null, respondidaEn: null },
]

let config: any = CONFIG
let fallaListado = false
const getMock = jest.fn((url: string, _opts?: any): Promise<any> => {
    if (url === '/encuestas/config') return Promise.resolve({ data: { code: 1, data: config } })
    if (url === '/encuestas/resumen') return Promise.resolve({ data: { code: 1, data: RESUMEN } })
    if (fallaListado) return Promise.reject({ response: { data: { code: 0, message: 'No tienes permiso' } } })
    return Promise.resolve({ data: { code: 1, data: { data: FILAS, total: 2, page: 1, totalPages: 3 } } })
})
const putMock = jest.fn((_url: string, body: any): Promise<any> => {
    config = { ...config, ...(body.activa !== undefined ? { activa: body.activa, desde: '2026-12-10T15:00:00Z' } : {}),
        ...(body.mensaje !== undefined ? { mensaje: body.mensaje ?? CONFIG.mensajePorDefecto, mensajePropio: !!body.mensaje } : {}) }
    return Promise.resolve({ data: { code: 1, data: config } })
})
const alertMock = jest.fn()
let auth: any = { rol: 'ADMIN_EMPRESA', empresa: { nombreComercial: 'Punto Ferretero' } }

jest.mock('@/utils/apiClient', () => ({ __esModule: true, default: { get: (u: string, o?: any) => getMock(u, o), put: (u: string, b?: any) => putMock(u, b) } }))
jest.mock('@/zustand/alert', () => ({ __esModule: true, default: Object.assign(() => ({ alert: alertMock }), { getState: () => ({ alert: alertMock }) }) }))
jest.mock('@/zustand/auth', () => ({ useAuthStore: (sel: any) => sel({ auth }) }))
jest.mock('@/components/BotonExportar', () => ({
    __esModule: true,
    default: (p: any) => <button data-testid="exportar-mock" data-endpoint={p.endpoint} data-params={JSON.stringify(p.params())}>Exportar</button>,
}))

import EncuestasPage from '../EncuestasPage'

const abrir = () => render(<MemoryRouter><EncuestasPage /></MemoryRouter>)
const listados = () => getMock.mock.calls.filter((c) => c[0] === '/encuestas')
const ultimoListado = () => { const l = listados(); return l[l.length - 1][1].params }

beforeEach(() => {
    config = CONFIG
    fallaListado = false
    auth = { rol: 'ADMIN_EMPRESA', empresa: { nombreComercial: 'Punto Ferretero' } }
    getMock.mockClear()
    putMock.mockClear()
    alertMock.mockClear()
})

describe('EncuestasPage', () => {
    it('un vendedor no entra ni consulta nada', () => {
        auth = { rol: 'USUARIO_EMPRESA', permisos: ['ventas'] }
        abrir()
        expect(screen.queryByTestId('encuestas-page')).toBeNull()
        expect(getMock).not.toHaveBeenCalled()
    })

    it('muestra el resumen y la tabla por asesor', async () => {
        abrir()
        const tabla = await screen.findByTestId('encuestas-por-asesor')
        expect(screen.getByTestId('encuestas-tarjeta-enviadas')).toHaveTextContent('5')
        expect(screen.getByTestId('encuestas-tarjeta-respondidas')).toHaveTextContent('3')
        expect(screen.getByTestId('encuestas-tarjeta-tasa')).toHaveTextContent('60%')
        expect(screen.getByTestId('encuestas-tarjeta-asesor')).toHaveTextContent('3.7')
        expect(screen.getByTestId('encuestas-tarjeta-experiencia')).toHaveTextContent('4.3')
        const juan = within(tabla).getByTestId('encuestas-asesor-5')
        expect(juan).toHaveTextContent('Juan Asesor')
        expect(juan).toHaveTextContent('66.7%')
        expect(juan).toHaveTextContent('3.5')
    })

    it('lista las respuestas con su comentario y el estado del envío', async () => {
        abrir()
        const respondida = await screen.findByTestId('encuesta-1')
        expect(respondida).toHaveTextContent('NV01-00000012')
        expect(respondida).toHaveTextContent('Luis Ramos')
        expect(respondida).toHaveTextContent('Demoró en responder')
        expect(screen.getByTestId('encuesta-2')).toHaveTextContent('No se pudo enviar')
    })

    it('pide el mes en curso y pagina', async () => {
        abrir()
        await screen.findByTestId('encuesta-1')
        expect(ultimoListado()).toMatchObject({ page: 1, limit: 20 })
        expect(ultimoListado().desde).toMatch(/^\d{4}-\d{2}-01$/)
        fireEvent.click(screen.getByTestId('encuestas-siguiente'))
        await waitFor(() => expect(ultimoListado().page).toBe(2))
    })

    it('tocar un asesor filtra el listado; "solo notas bajas" manda notaMax y vuelve a la página 1', async () => {
        abrir()
        fireEvent.click(await screen.findByTestId('encuestas-asesor-5'))
        await waitFor(() => expect(ultimoListado().vendedorId).toBe(5))
        fireEvent.click(screen.getByTestId('encuestas-solo-bajas'))
        await waitFor(() => expect(ultimoListado()).toMatchObject({ vendedorId: 5, notaMax: 2, page: 1 }))
        fireEvent.click(screen.getByTestId('encuestas-quitar-asesor'))
        await waitFor(() => expect(ultimoListado().vendedorId).toBeUndefined())
    })

    it('el exporte sale con el rango y el asesor elegidos', async () => {
        abrir()
        fireEvent.click(await screen.findByTestId('encuestas-asesor-6'))
        await waitFor(() => {
            const boton = screen.getByTestId('exportar-mock')
            expect(boton.getAttribute('data-endpoint')).toBe('/encuestas/exportar')
            expect(JSON.parse(boton.getAttribute('data-params')!)).toMatchObject({ vendedorId: 6 })
        })
    })

    it('explica que la encuesta se envía a mano desde el Panel de ventas', async () => {
        abrir()
        expect(await screen.findByTestId('encuestas-envio-manual')).toHaveTextContent('Enviar encuesta')
        expect(screen.queryByTestId('encuestas-interruptor')).toBeNull()
    })

    it('guarda el mensaje propio y muestra cómo le llega al cliente', async () => {
        abrir()
        const texto = await screen.findByTestId('encuestas-mensaje')
        expect(screen.getByTestId('encuestas-guardar-mensaje')).toBeDisabled()
        fireEvent.change(texto, { target: { value: 'Gracias {{nombre}} por comprar en {{empresa}}' } })
        expect(screen.getByTestId('encuestas-vista-previa')).toHaveTextContent('Gracias María por comprar en Punto Ferretero')
        expect(screen.getByTestId('encuestas-mensaje-problema')).toHaveTextContent('Falta {{enlace}}')
        fireEvent.click(screen.getByTestId('encuestas-guardar-mensaje'))
        await waitFor(() => expect(putMock).toHaveBeenCalledWith('/encuestas/config', { mensaje: 'Gracias {{nombre}} por comprar en {{empresa}}' }))
    })

    it('si el listado falla muestra el mensaje del backend y deja reintentar', async () => {
        fallaListado = true
        abrir()
        expect(await screen.findByText('No tienes permiso')).toBeInTheDocument()
        fallaListado = false
        fireEvent.click(screen.getByText('Reintentar'))
        expect(await screen.findByTestId('encuesta-1')).toBeInTheDocument()
    })
})
