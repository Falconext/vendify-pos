/**
 * Detalle de una guía recibida: sus fotos en grande, agregar o quitar fotos y
 * anularla (solo administración, con motivo). Nada se borra: la foto quitada y
 * la guía anulada quedan registradas con quién lo hizo.
 */
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@iconify/react'
import moment from 'moment'
import Modal from '@/components/Modal'
import useAlertStore from '@/zustand/alert'
import { agregarFotos, anularGuia, quitarFoto } from './guiasRecibidasApi'
import { MAX_FOTOS, formatoDia, nombreCliente, type FotoGuia, type GuiaRecibida } from './guiasRecibidasModelo'

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
    return (
        <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{titulo}</p>
            <div className="text-sm text-gray-800 dark:text-gray-100">{children}</div>
        </div>
    )
}

/** Va al `body`: dentro del modal (que se anima con transform) un `fixed` no cubre la pantalla. */
function FotoAmpliada({ foto, onCerrar }: { foto: FotoGuia; onCerrar: () => void }) {
    return createPortal(
        <div className="fixed inset-0 z-[1000000] flex flex-col items-center justify-center bg-black/90 p-3" data-testid="guia-foto-ampliada">
            <button type="button" onClick={onCerrar} aria-label="Cerrar foto" className="absolute right-3 top-3 rounded-full bg-white/10 p-2 text-white hover:bg-white/20">
                <Icon icon="solar:close-circle-linear" width={24} />
            </button>
            <img src={foto.url} alt="Foto de la guía" className="max-h-[85vh] max-w-full rounded-xl object-contain" />
            <a href={foto.url} target="_blank" rel="noopener noreferrer" className="mt-3 text-sm font-bold text-white underline">
                Abrir en otra pestaña
            </a>
        </div>,
        document.body,
    )
}

export default function DetalleGuia({ guia, puedeAnular, onCerrar, onCambio, onEditar }: {
    guia: GuiaRecibida | null
    puedeAnular: boolean
    onCerrar: () => void
    onCambio: (g: GuiaRecibida) => void
    onEditar: (g: GuiaRecibida) => void
}) {
    const { alert } = useAlertStore()
    const [ampliada, setAmpliada] = useState<FotoGuia | null>(null)
    const [ocupado, setOcupado] = useState<string | null>(null)
    const [anulando, setAnulando] = useState(false)
    const [motivo, setMotivo] = useState('')
    const [confirmarQuitar, setConfirmarQuitar] = useState<number | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    if (!guia) return null
    const anulada = !!guia.anuladaEn
    const quedan = MAX_FOTOS - guia.fotos.length

    const correr = async (clave: string, fn: () => Promise<GuiaRecibida>, ok: string) => {
        if (ocupado) return
        setOcupado(clave)
        try {
            onCambio(await fn())
            alert(ok, 'success')
            return true
        } catch (e: any) {
            alert(e?.message || 'No se pudo completar la acción.', 'error')
            return false
        } finally {
            setOcupado(null)
        }
    }

    const subir = async (lista: FileList | null) => {
        if (!lista?.length) return
        const elegidas = Array.from(lista).slice(0, Math.max(0, quedan))
        if (elegidas.length < lista.length) alert(`Una guía puede tener hasta ${MAX_FOTOS} fotos.`, 'warning')
        if (inputRef.current) inputRef.current.value = ''
        if (!elegidas.length) return
        await correr('fotos', () => agregarFotos(guia.id, elegidas), elegidas.length === 1 ? 'Foto agregada' : `${elegidas.length} fotos agregadas`)
    }

    const cerrar = () => {
        if (ocupado) return
        setAnulando(false); setMotivo(''); setConfirmarQuitar(null); onCerrar()
    }

    return (
        <Modal isOpenModal={!!guia} closeModal={cerrar} width="640px" title={guia.numero ? `Guía ${guia.numero}` : 'Guía sin número'}
               icon="solar:document-text-bold-duotone" iconClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
            <div className="space-y-4 p-4" data-testid="guia-detalle">
                {anulada && (
                    <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:bg-red-900/20 dark:text-red-200" data-testid="guia-anulada-aviso">
                        <Icon icon="solar:forbidden-circle-bold-duotone" width={18} className="mt-0.5 shrink-0" />
                        <span>
                            <b>Anulada</b> el {moment(guia.anuladaEn).format('DD/MM/YYYY HH:mm')}{guia.anuladaPor ? ` por ${guia.anuladaPor}` : ''}.
                            {guia.motivoAnulacion && <> Motivo: {guia.motivoAnulacion}</>}
                        </span>
                    </div>
                )}

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="guia-fotos">
                    {guia.fotos.map((f, i) => (
                        <div key={f.id} className="relative aspect-[3/4] overflow-hidden rounded-xl border border-gray-200 bg-gray-100 dark:border-slate-700 dark:bg-slate-800">
                            <button type="button" onClick={() => setAmpliada(f)} className="h-full w-full" aria-label={`Ver foto ${i + 1}`} data-testid={`guia-foto-${f.id}`}>
                                <img src={f.url} alt={`Foto ${i + 1} de la guía`} loading="lazy" className="h-full w-full object-cover" />
                            </button>
                            {!anulada && guia.fotos.length > 1 && (
                                confirmarQuitar === f.id ? (
                                    <div className="absolute inset-x-1 bottom-1 flex gap-1">
                                        <button type="button" disabled={!!ocupado} data-testid={`guia-foto-confirmar-quitar-${f.id}`}
                                                onClick={async () => { await correr(`quitar-${f.id}`, () => quitarFoto(guia.id, f.id), 'Foto quitada'); setConfirmarQuitar(null) }}
                                                className="flex-1 rounded-lg bg-red-600 py-1 text-[11px] font-bold text-white">Quitar</button>
                                        <button type="button" onClick={() => setConfirmarQuitar(null)} className="flex-1 rounded-lg bg-white/90 py-1 text-[11px] font-bold text-gray-700">No</button>
                                    </div>
                                ) : (
                                    <button type="button" onClick={() => setConfirmarQuitar(f.id)} aria-label={`Quitar foto ${i + 1}`} data-testid={`guia-foto-quitar-${f.id}`}
                                            className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80">
                                        <Icon icon="solar:trash-bin-minimalistic-linear" width={14} />
                                    </button>
                                )
                            )}
                        </div>
                    ))}
                    {!anulada && quedan > 0 && (
                        <>
                            <input ref={inputRef} type="file" accept="image/*" multiple hidden data-testid="guia-detalle-fotos-input" onChange={(e) => void subir(e.target.files)} />
                            <button type="button" onClick={() => inputRef.current?.click()} disabled={!!ocupado} data-testid="guia-detalle-agregar-foto"
                                    className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-indigo-200 text-xs font-bold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-400 dark:hover:bg-indigo-900/20">
                                <Icon icon={ocupado === 'fotos' ? 'eos-icons:loading' : 'solar:camera-add-bold-duotone'} width={24} className={ocupado === 'fotos' ? 'animate-spin' : ''} />
                                {ocupado === 'fotos' ? 'Subiendo…' : 'Agregar foto'}
                            </button>
                        </>
                    )}
                </div>

                <div className="grid gap-3 rounded-2xl border border-gray-100 p-3 dark:border-slate-700 sm:grid-cols-2">
                    <Dato titulo="Cliente">
                        <span className="font-semibold">{nombreCliente(guia)}</span>
                        {guia.cliente?.nroDoc && <span className="ml-1 text-xs text-gray-400">{guia.cliente.nroDoc}</span>}
                        {!guia.clienteId && <span className="ml-1 text-[11px] text-gray-400">(no registrado)</span>}
                    </Dato>
                    <Dato titulo="Fecha de la guía">{formatoDia(guia.fecha)}</Dato>
                    <Dato titulo="N° de guía">{guia.numero || <span className="text-gray-400">Sin número</span>}</Dato>
                    <Dato titulo="Equipo">{guia.equipo || <span className="text-gray-400">—</span>}</Dato>
                    {guia.nota && <div className="sm:col-span-2"><Dato titulo="Nota"><span className="whitespace-pre-wrap">{guia.nota}</span></Dato></div>}
                    <p className="text-[11px] text-gray-400 sm:col-span-2">
                        Registrada el {moment(guia.creadoEn).format('DD/MM/YYYY HH:mm')}{guia.usuarioNombre ? ` por ${guia.usuarioNombre}` : ''}
                    </p>
                </div>

                {anulando && (
                    <div className="space-y-2 rounded-2xl border border-red-100 bg-red-50/60 p-3 dark:border-red-900/40 dark:bg-red-900/10" data-testid="guia-anular-form">
                        <label className="block text-xs font-bold text-red-800 dark:text-red-200" htmlFor="guia-motivo">¿Por qué se anula?</label>
                        <textarea id="guia-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={300} data-testid="guia-motivo"
                                  placeholder="Ej. Foto de otra guía, registrada dos veces…"
                                  className="w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm text-gray-700 dark:border-red-900/50 dark:bg-slate-800 dark:text-gray-200" />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => { setAnulando(false); setMotivo('') }} className="rounded-xl px-3 py-2 text-sm font-bold text-gray-600 dark:text-gray-300">Cancelar</button>
                            <button type="button" disabled={!motivo.trim() || !!ocupado} data-testid="guia-anular-confirmar"
                                    onClick={async () => { if (await correr('anular', () => anularGuia(guia.id, motivo.trim()), 'Guía anulada')) { setAnulando(false); setMotivo('') } }}
                                    className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-40">
                                Anular guía
                            </button>
                        </div>
                    </div>
                )}

                {!anulada && !anulando && (
                    <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4 dark:border-slate-700">
                        {puedeAnular && (
                            <button type="button" onClick={() => setAnulando(true)} data-testid="guia-anular"
                                    className="mr-auto rounded-xl px-3 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20">
                                Anular
                            </button>
                        )}
                        <button type="button" onClick={() => onEditar(guia)} data-testid="guia-editar"
                                className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-slate-700 dark:text-gray-200 dark:hover:bg-slate-700">
                            <Icon icon="solar:pen-linear" width={16} />
                            Editar datos
                        </button>
                    </div>
                )}
            </div>
            {ampliada && <FotoAmpliada foto={ampliada} onCerrar={() => setAmpliada(null)} />}
        </Modal>
    )
}
