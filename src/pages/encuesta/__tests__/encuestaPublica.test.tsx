/**
 * La encuesta de satisfacción que abre el cliente desde su WhatsApp.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import EncuestaPublicaPage from '../EncuestaPublicaPage'
import { cuerpoDeRespuesta, faltaEnEncuesta, inicialesDe, tituloAsesor } from '../encuestaPublica'

const ENCUESTA = {
    empresa: { nombre: 'Punto Ferretero', logo: 'https://cdn.test/logo.png' },
    asesor: 'Juan Pérez',
    cliente: 'Luis',
    referencia: 'NV01-00000012',
    respondida: false,
}

const respuesta = (body: unknown, status = 200) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response)

function abrir(fetchMock: jest.Mock) {
    ;(global as any).fetch = fetchMock
    render(
        <MemoryRouter initialEntries={['/encuesta/tok123']}>
            <Routes>
                <Route path="/encuesta/:token" element={<EncuestaPublicaPage />} />
            </Routes>
        </MemoryRouter>,
    )
}

const servidor = (extra: Partial<typeof ENCUESTA> = {}, post: () => Promise<Response> = () => respuesta({ data: { ok: true } })) =>
    jest.fn((_url: string, init?: RequestInit) =>
        init?.method === 'POST' ? post() : respuesta({ code: 1, data: { ...ENCUESTA, ...extra } }),
    )

const envios = (f: jest.Mock) => f.mock.calls.filter((c) => c[1]?.method === 'POST')

describe('lo puro', () => {
    it('pide las dos notas antes de enviar', () => {
        expect(faltaEnEncuesta(0, 5, '')).toMatch(/asesor/)
        expect(faltaEnEncuesta(5, 0, '')).toMatch(/experiencia/)
        expect(faltaEnEncuesta(6, 5, '')).toMatch(/asesor/)
        expect(faltaEnEncuesta(4, 5, '')).toBeNull()
    })

    it('comentario de más de 500: no', () => {
        expect(faltaEnEncuesta(5, 5, 'a'.repeat(500))).toBeNull()
        expect(faltaEnEncuesta(5, 5, 'a'.repeat(501))).toMatch(/500/)
    })

    it('manda el comentario solo si escribió algo', () => {
        expect(cuerpoDeRespuesta(5, 4, '   ')).toEqual({ notaAsesor: 5, notaExperiencia: 4 })
        expect(cuerpoDeRespuesta(5, 4, ' Bien ')).toEqual({ notaAsesor: 5, notaExperiencia: 4, comentario: 'Bien' })
    })

    it('título con o sin asesor, e iniciales del negocio', () => {
        expect(tituloAsesor('Juan')).toBe('Tu asesor Juan')
        expect(tituloAsesor(null)).toBe('La atención que recibiste')
        expect(inicialesDe('Punto Ferretero')).toBe('PF')
        expect(inicialesDe('')).toBe('★')
    })
})

describe('página de la encuesta', () => {
    it('muestra el negocio, el asesor y la compra', async () => {
        const f = servidor()
        abrir(f)
        expect(await screen.findByText(/¿cómo te atendimos\?/)).toBeTruthy()
        expect(screen.getByText(/Hola Luis/)).toBeTruthy()
        expect(screen.getAllByText('Tu asesor Juan Pérez').length).toBeGreaterThan(0)
        expect(screen.getAllByText('Tu experiencia de compra').length).toBeGreaterThan(0)
        expect(screen.getByText('NV01-00000012')).toBeTruthy()
        expect((screen.getByAltText('Punto Ferretero') as HTMLImageElement).src).toBe('https://cdn.test/logo.png')
        expect(String(f.mock.calls[0][0])).toMatch(/\/encuesta\/tok123$/)
    })

    it('sin logo (o logo roto) muestra las iniciales', async () => {
        abrir(servidor({ empresa: { nombre: 'Punto Ferretero', logo: null as never } }))
        expect(await screen.findByText('PF')).toBeTruthy()
    })

    it('no deja enviar sin las dos notas', async () => {
        const f = servidor()
        abrir(f)
        fireEvent.click(await screen.findByTestId('encuesta-enviar'))
        expect(screen.getByRole('alert').textContent).toMatch(/Califica a tu asesor/)
        fireEvent.click(screen.getByTestId('nota-asesor-4'))
        fireEvent.click(screen.getByTestId('encuesta-enviar'))
        expect(screen.getByRole('alert').textContent).toMatch(/experiencia/)
        expect(envios(f)).toHaveLength(0)
    })

    it('marca las estrellas y dice qué significa la nota', async () => {
        abrir(servidor())
        fireEvent.click(await screen.findByTestId('nota-asesor-4'))
        expect(screen.getByTestId('nota-asesor-4').getAttribute('aria-checked')).toBe('true')
        expect(screen.getByTestId('nota-asesor-5').getAttribute('aria-checked')).toBe('false')
        expect(screen.getByTestId('nota-asesor-etiqueta').textContent).toBe('Buena')
        expect(screen.getByTestId('nota-experiencia-etiqueta').textContent).toBe('Toca una estrella')
    })

    it('envía las notas y el comentario, y agradece', async () => {
        const f = servidor()
        abrir(f)
        fireEvent.click(await screen.findByTestId('nota-asesor-5'))
        fireEvent.click(screen.getByTestId('nota-experiencia-3'))
        fireEvent.change(screen.getByTestId('encuesta-comentario'), { target: { value: ' Llegó rápido ' } })
        fireEvent.click(screen.getByTestId('encuesta-enviar'))
        expect(await screen.findByTestId('encuesta-gracias')).toBeTruthy()
        expect(screen.getByText('¡Gracias, Luis!')).toBeTruthy()
        const [url, init] = envios(f)[0]
        expect(String(url)).toMatch(/\/encuesta\/tok123$/)
        expect(JSON.parse(String(init.body))).toEqual({ notaAsesor: 5, notaExperiencia: 3, comentario: 'Llegó rápido' })
        // Ya no hay formulario que reenviar.
        expect(screen.queryByTestId('encuesta-enviar')).toBeNull()
    })

    it('ya respondida: abre directo en el gracias', async () => {
        abrir(servidor({ respondida: true }))
        expect(await screen.findByTestId('encuesta-gracias')).toBeTruthy()
        expect(screen.queryByTestId('encuesta-enviar')).toBeNull()
    })

    it('409 al enviar (ya había respondido): también agradece', async () => {
        abrir(servidor({}, () => respuesta({ code: 0, message: 'Ya recibimos tu respuesta' }, 409)))
        fireEvent.click(await screen.findByTestId('nota-asesor-5'))
        fireEvent.click(screen.getByTestId('nota-experiencia-5'))
        fireEvent.click(screen.getByTestId('encuesta-enviar'))
        expect(await screen.findByTestId('encuesta-gracias')).toBeTruthy()
    })

    it('400 del servidor: muestra su mensaje y deja corregir', async () => {
        abrir(servidor({}, () => respuesta({ code: 0, message: 'Califica a tu asesor con 1 a 5 estrellas.' }, 400)))
        fireEvent.click(await screen.findByTestId('nota-asesor-5'))
        fireEvent.click(screen.getByTestId('nota-experiencia-5'))
        fireEvent.click(screen.getByTestId('encuesta-enviar'))
        await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/1 a 5 estrellas/))
        expect(screen.getByTestId('encuesta-enviar')).toBeTruthy()
    })

    it('enlace inválido o vencido: mensaje único, sin formulario', async () => {
        abrir(jest.fn(() => respuesta({ code: 0, message: 'Este enlace ya no está activo.' }, 404)))
        expect(await screen.findByTestId('encuesta-cerrada')).toBeTruthy()
        expect(screen.getByText('Este enlace ya no está activo.')).toBeTruthy()
        expect(screen.queryByTestId('encuesta-enviar')).toBeNull()
    })

    it('sin conexión: ofrece reintentar', async () => {
        const f = jest.fn().mockRejectedValueOnce(new Error('red')).mockImplementation(() => respuesta({ data: ENCUESTA }))
        abrir(f)
        fireEvent.click(await screen.findByText('Reintentar'))
        expect(await screen.findByTestId('encuesta-enviar')).toBeTruthy()
    })

    it('sin nombre de cliente ni asesor no deja huecos', async () => {
        abrir(servidor({ cliente: null as never, asesor: null as never }))
        expect(await screen.findByText('¿cómo te atendimos?')).toBeTruthy()
        expect(screen.getAllByText('La atención que recibiste').length).toBeGreaterThan(0)
    })
})
