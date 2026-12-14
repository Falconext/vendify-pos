/**
 * La encuesta de satisfacción, abierta desde un enlace de WhatsApp.
 *
 * Es lo que ven los clientes de nuestros clientes, casi siempre en el
 * celular: el nombre y el logo del negocio, dos preguntas con estrellas
 * (el asesor y la experiencia de compra), un comentario opcional y gracias.
 *
 *  - Sin login: el enlace es la credencial (ver `encuestas/encuesta-venta.ts`).
 *  - Se responde una sola vez; si vuelve a abrir el enlace ve el "gracias".
 *  - `fetch` plano, como `DatosEnvioClientePage`: no hay sesión que refrescar.
 */
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Icon } from '@iconify/react'
import {
    ETIQUETA_NOTA,
    MAX_COMENTARIO,
    cuerpoDeRespuesta,
    faltaEnEncuesta,
    inicialesDe,
    tituloAsesor,
    type EncuestaPublica,
} from './encuestaPublica'

const API = import.meta.env.VITE_API_URL || '/api'
const CERRADO = 'Este enlace ya no está activo.'

function Estrellas({ nombre, titulo, ayuda, valor, onChange }: {
    nombre: string
    titulo: string
    ayuda: string
    valor: number
    onChange: (n: number) => void
}) {
    return (
        <fieldset className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <legend className="sr-only">{titulo}</legend>
            <p className="text-base font-bold text-gray-900" aria-hidden="true">{titulo}</p>
            <p className="mt-0.5 text-sm text-gray-500">{ayuda}</p>
            <div role="radiogroup" aria-label={titulo} className="mt-3 flex items-center justify-between gap-1">
                {[1, 2, 3, 4, 5].map((n) => {
                    const activa = n <= valor
                    return (
                        <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={valor === n}
                            aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}: ${ETIQUETA_NOTA[n]}`}
                            data-testid={`${nombre}-${n}`}
                            onClick={() => onChange(n)}
                            className={`flex h-12 w-12 items-center justify-center rounded-2xl min-[380px]:h-14 min-[380px]:w-14 transition-transform duration-150 active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                activa ? 'text-amber-400' : 'text-gray-200 hover:text-amber-200'
                            }`}
                        >
                            <Icon icon={activa ? 'solar:star-bold' : 'solar:star-linear'} width={38} />
                        </button>
                    )
                })}
            </div>
            <p className={`mt-1 h-5 text-center text-sm font-semibold ${valor ? 'text-amber-600' : 'text-gray-300'}`} aria-live="polite" data-testid={`${nombre}-etiqueta`}>
                {valor ? ETIQUETA_NOTA[valor] : 'Toca una estrella'}
            </p>
        </fieldset>
    )
}

function Marca({ empresa }: { empresa: EncuestaPublica['empresa'] }) {
    const [sinLogo, setSinLogo] = useState(false)
    return (
        <div className="flex flex-col items-center text-center">
            {empresa.logo && !sinLogo ? (
                <img src={empresa.logo} alt={empresa.nombre} onError={() => setSinLogo(true)}
                     className="h-16 max-w-[200px] object-contain" />
            ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-900 text-xl font-black text-white" aria-hidden="true">
                    {inicialesDe(empresa.nombre)}
                </div>
            )}
            <p className="mt-2 text-sm font-bold uppercase tracking-wide text-gray-500">{empresa.nombre}</p>
        </div>
    )
}

function Pantalla({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-gradient-to-b from-amber-50 via-gray-50 to-gray-100 px-4 py-6">
            <main className="mx-auto w-full max-w-md">{children}</main>
        </div>
    )
}

export default function EncuestaPublicaPage() {
    const { token = '' } = useParams()
    const [encuesta, setEncuesta] = useState<EncuestaPublica | null>(null)
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const [notaAsesor, setNotaAsesor] = useState(0)
    const [notaExperiencia, setNotaExperiencia] = useState(0)
    const [comentario, setComentario] = useState('')
    const [enviando, setEnviando] = useState(false)
    const [aviso, setAviso] = useState<string | null>(null)
    const [gracias, setGracias] = useState(false)

    const cargar = useCallback(async () => {
        setCargando(true)
        setError(null)
        try {
            const r = await fetch(`${API}/encuesta/${encodeURIComponent(token)}`)
            if (!r.ok) {
                setError(r.status === 404 ? CERRADO : 'No se pudo cargar. Intenta de nuevo en un momento.')
                return
            }
            const json = await r.json()
            const e: EncuestaPublica = json?.data ?? json
            setEncuesta(e)
            if (e.respondida) setGracias(true)
        } catch {
            setError('No se pudo cargar. Revisa tu conexión e intenta de nuevo.')
        } finally {
            setCargando(false)
        }
    }, [token])

    useEffect(() => { void cargar() }, [cargar])

    const enviar = async () => {
        if (enviando) return
        const falta = faltaEnEncuesta(notaAsesor, notaExperiencia, comentario)
        if (falta) {
            setAviso(falta)
            return
        }
        setEnviando(true)
        setAviso(null)
        try {
            const r = await fetch(`${API}/encuesta/${encodeURIComponent(token)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(cuerpoDeRespuesta(notaAsesor, notaExperiencia, comentario)),
            })
            if (r.ok || r.status === 409) {
                // 409 = ya había respondido (doble toque, otra pestaña): para él es lo mismo.
                setGracias(true)
                return
            }
            if (r.status === 404) {
                setError(CERRADO)
                return
            }
            if (r.status === 429) {
                setAviso('Demasiados intentos. Espera unos minutos y vuelve a intentar.')
                return
            }
            const json = await r.json().catch(() => ({}))
            const msg = json?.message
            setAviso((Array.isArray(msg) ? msg[0] : msg) || 'No se pudo enviar. Intenta de nuevo.')
        } catch {
            setAviso('No se pudo enviar. Revisa tu conexión e intenta de nuevo.')
        } finally {
            setEnviando(false)
        }
    }

    if (cargando) {
        return (
            <Pantalla>
                <div className="flex flex-col items-center gap-3 pt-24 text-gray-400" role="status">
                    <Icon icon="svg-spinners:180-ring-with-bg" width={32} />
                    <p className="text-sm">Cargando…</p>
                </div>
            </Pantalla>
        )
    }

    if (error || !encuesta) {
        return (
            <Pantalla>
                <div className="mt-16 rounded-3xl bg-white p-8 text-center shadow-sm" data-testid="encuesta-cerrada">
                    <Icon icon="solar:link-broken-bold-duotone" width={48} className="mx-auto mb-3 text-gray-300" />
                    <p className="text-base font-bold text-gray-800">{error ?? CERRADO}</p>
                    {error === CERRADO ? (
                        <p className="mt-1 text-sm text-gray-500">Si quieres contarnos algo, escríbele a la tienda por WhatsApp.</p>
                    ) : (
                        <button type="button" onClick={() => void cargar()}
                                className="mt-4 rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-bold text-white active:scale-95">
                            Reintentar
                        </button>
                    )}
                </div>
            </Pantalla>
        )
    }

    if (gracias) {
        return (
            <Pantalla>
                <div className="mt-6"><Marca empresa={encuesta.empresa} /></div>
                <div className="mt-6 rounded-3xl bg-white p-8 text-center shadow-sm" data-testid="encuesta-gracias">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
                        <Icon icon="solar:check-circle-bold" width={44} className="text-emerald-500" />
                    </div>
                    <h1 className="text-xl font-black text-gray-900">
                        ¡Gracias{encuesta.cliente ? `, ${encuesta.cliente}` : ''}!
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-gray-600">
                        Recibimos tu opinión. Nos ayuda a atenderte mejor la próxima vez.
                    </p>
                    <p className="mt-5 text-xs text-gray-400">Ya puedes cerrar esta página.</p>
                </div>
            </Pantalla>
        )
    }

    const restantes = MAX_COMENTARIO - comentario.length

    return (
        <Pantalla>
            <div className="mt-2"><Marca empresa={encuesta.empresa} /></div>

            <div className="mt-5 text-center">
                <h1 className="text-2xl font-black leading-tight text-gray-900">
                    {encuesta.cliente ? `Hola ${encuesta.cliente}, ` : ''}¿cómo te atendimos?
                </h1>
                <p className="mt-1.5 text-sm text-gray-500">
                    Son 2 preguntas sobre tu compra <span className="font-mono font-semibold text-gray-600">{encuesta.referencia}</span>. Menos de un minuto.
                </p>
            </div>

            <div className="mt-5 space-y-3">
                <Estrellas nombre="nota-asesor" titulo={tituloAsesor(encuesta.asesor)}
                           ayuda="¿Qué tal fue su atención?" valor={notaAsesor}
                           onChange={(n) => { setNotaAsesor(n); setAviso(null) }} />
                <Estrellas nombre="nota-experiencia" titulo="Tu experiencia de compra"
                           ayuda="El producto, los tiempos y la entrega." valor={notaExperiencia}
                           onChange={(n) => { setNotaExperiencia(n); setAviso(null) }} />

                <label className="block rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                    <span className="text-base font-bold text-gray-900">¿Algo que quieras contarnos?</span>
                    <span className="ml-1.5 text-sm text-gray-400">Opcional</span>
                    <textarea
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value.slice(0, MAX_COMENTARIO))}
                        maxLength={MAX_COMENTARIO}
                        rows={3}
                        data-testid="encuesta-comentario"
                        placeholder="Lo que más te gustó o lo que podemos mejorar"
                        className="mt-2 w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-base text-gray-900 outline-none placeholder:text-gray-400 focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                    />
                    {restantes <= 100 && (
                        <span className="mt-1 block text-right text-xs text-gray-400">{restantes} caracteres</span>
                    )}
                </label>

                {aviso && (
                    <p role="alert" className="flex items-start gap-1.5 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
                        <Icon icon="solar:danger-circle-linear" width={18} className="mt-0.5 shrink-0" /> {aviso}
                    </p>
                )}

                <button type="button" onClick={() => void enviar()} disabled={enviando} data-testid="encuesta-enviar"
                        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gray-900 text-base font-bold text-white shadow-lg shadow-gray-900/10 transition-transform active:scale-[0.98] disabled:opacity-60">
                    {enviando && <Icon icon="svg-spinners:180-ring-with-bg" width={20} />}
                    {enviando ? 'Enviando…' : 'Enviar mi opinión'}
                </button>
                <p className="pb-6 text-center text-xs text-gray-400">
                    Tu respuesta la ve solo {(encuesta.empresa.nombre || 'la tienda').replace(/\.+$/, '')}.
                </p>
            </div>
        </Pantalla>
    )
}
