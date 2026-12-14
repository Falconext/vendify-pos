/**
 * Registrar una guía recibida (con sus fotos) o corregir sus datos. Al editar
 * no se tocan las fotos: eso se hace desde el detalle, una por una.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import Modal from '@/components/Modal'
import useAlertStore from '@/zustand/alert'
import BuscadorCliente from './BuscadorCliente'
import { crearGuia, editarGuia } from './guiasRecibidasApi'
import {
    MAX_FOTOS, cambiosParaEditar, camposParaCrear, formularioDe, formularioVacio, hoyLima, problemaDelFormulario,
    type FormularioGuia as Formulario, type GuiaRecibida,
} from './guiasRecibidasModelo'

const campo = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200'
const etiqueta = 'mb-1 block text-xs font-bold uppercase tracking-wide text-gray-400'

function Miniaturas({ fotos, onQuitar }: { fotos: File[]; onQuitar: (i: number) => void }) {
    // Las URL locales se crean una vez por archivo y se liberan al salir.
    const urls = useMemo(() => fotos.map((f) => URL.createObjectURL(f)), [fotos])
    useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])
    return (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="guia-fotos-nuevas">
            {urls.map((u, i) => (
                <div key={u} className="relative aspect-[3/4] overflow-hidden rounded-xl border border-gray-200 bg-gray-100 dark:border-slate-700 dark:bg-slate-800">
                    <img src={u} alt={`Foto ${i + 1} de la guía`} className="h-full w-full object-cover" />
                    <button type="button" onClick={() => onQuitar(i)} aria-label={`Quitar foto ${i + 1}`} data-testid={`guia-foto-nueva-quitar-${i}`}
                            className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80">
                        <Icon icon="solar:close-circle-linear" width={16} />
                    </button>
                </div>
            ))}
        </div>
    )
}

export default function FormularioGuia({ abierto, guia, onCerrar, onGuardada }: {
    abierto: boolean
    /** Sin guía es "registrar"; con guía, "editar". */
    guia: GuiaRecibida | null
    onCerrar: () => void
    onGuardada: (g: GuiaRecibida) => void
}) {
    const { alert } = useAlertStore()
    const editando = !!guia
    const inicial = useMemo(() => (guia ? formularioDe(guia) : formularioVacio()), [guia])
    const [form, setForm] = useState<Formulario>(inicial)
    const [fotos, setFotos] = useState<File[]>([])
    const [guardando, setGuardando] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (abierto) { setForm(inicial); setFotos([]) }
    }, [abierto, inicial])

    const cambiar = (c: Partial<Formulario>) => setForm((f) => ({ ...f, ...c }))
    const problema = problemaDelFormulario(form, fotos.length, { exigirFotos: !editando })
    const cambios = editando ? cambiosParaEditar(inicial, form) : null
    const sinCambios = editando && Object.keys(cambios ?? {}).length === 0

    const agregar = (lista: FileList | null) => {
        if (!lista?.length) return
        const quedan = MAX_FOTOS - fotos.length
        const nuevas = Array.from(lista).filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
        if (nuevas.length < lista.length) alert('Solo se pueden adjuntar fotos.', 'warning')
        if (nuevas.length > quedan) alert(`Una guía puede tener hasta ${MAX_FOTOS} fotos: se agregaron ${Math.max(0, quedan)}.`, 'warning')
        setFotos((f) => [...f, ...nuevas.slice(0, Math.max(0, quedan))])
        if (inputRef.current) inputRef.current.value = ''
    }

    const guardar = async () => {
        if (guardando || problema || sinCambios) return
        setGuardando(true)
        try {
            const g = editando && guia
                ? await editarGuia(guia.id, cambios ?? {})
                : await crearGuia(camposParaCrear(form), fotos)
            alert(editando ? 'Guía actualizada' : 'Guía guardada', 'success')
            onGuardada(g)
        } catch (e: any) {
            alert(e?.message || 'No se pudo guardar la guía.', 'error')
        } finally {
            setGuardando(false)
        }
    }

    return (
        <Modal isOpenModal={abierto} closeModal={() => { if (!guardando) onCerrar() }} width="560px"
               title={editando ? 'Editar guía recibida' : 'Registrar guía recibida'} icon="solar:document-add-bold-duotone"
               iconClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
            <div className="space-y-4 p-4" data-testid="guia-formulario">
                {!editando && (
                    <section>
                        <span className={etiqueta}>Fotos de la guía <span className="normal-case text-gray-400">({fotos.length}/{MAX_FOTOS})</span></span>
                        {fotos.length > 0 && <Miniaturas fotos={fotos} onQuitar={(i) => setFotos((f) => f.filter((_, j) => j !== i))} />}
                        {fotos.length < MAX_FOTOS && (
                            <>
                                {/* Sin `capture`: en el celular deja elegir cámara o galería (la guía también llega por WhatsApp). */}
                                <input ref={inputRef} type="file" accept="image/*" multiple hidden data-testid="guia-fotos-input"
                                       onChange={(e) => agregar(e.target.files)} />
                                <button type="button" onClick={() => inputRef.current?.click()} data-testid="guia-fotos-agregar"
                                        className={`${fotos.length ? 'mt-2' : ''} flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-indigo-200 text-sm font-black text-indigo-600 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-400 dark:hover:bg-indigo-900/20`}>
                                    <Icon icon="solar:camera-add-bold-duotone" className="text-lg" />
                                    {fotos.length ? 'Agregar otra foto' : 'Tomar o subir foto de la guía'}
                                </button>
                            </>
                        )}
                        <p className="mt-1.5 text-[11px] text-gray-400">Que se lean el número y los datos. Si la guía tiene reverso, agrégalo como otra foto.</p>
                    </section>
                )}

                <section>
                    <span className={etiqueta}>Cliente</span>
                    <BuscadorCliente valor={form.cliente} onCambio={(cliente) => cambiar({ cliente })} />
                </section>

                <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                        <span className={etiqueta}>N° de guía</span>
                        <input value={form.numero} onChange={(e) => cambiar({ numero: e.target.value })} maxLength={60}
                               placeholder="Ej. T001-00012345" data-testid="guia-numero" className={`${campo} uppercase placeholder:normal-case`} />
                    </label>
                    <label className="block">
                        <span className={etiqueta}>Fecha</span>
                        <input type="date" value={form.fecha} max={hoyLima()} onChange={(e) => cambiar({ fecha: e.target.value })}
                               data-testid="guia-fecha" className={campo} />
                    </label>
                </div>

                <label className="block">
                    <span className={etiqueta}>Equipo</span>
                    <input value={form.equipo} onChange={(e) => cambiar({ equipo: e.target.value })} maxLength={300}
                           placeholder="Marca, modelo y serie. Ej. Laptop HP 15, serie 5CD123" data-testid="guia-equipo" className={campo} />
                </label>

                <label className="block">
                    <span className={etiqueta}>Nota <span className="normal-case text-gray-400">(opcional)</span></span>
                    <textarea value={form.nota} onChange={(e) => cambiar({ nota: e.target.value })} maxLength={1000} rows={2}
                              placeholder="Falla que reporta, accesorios que dejó…" data-testid="guia-nota" className={`${campo} resize-y`} />
                </label>

                {problema && (form.cliente || fotos.length > 0) && (
                    <p className="text-xs text-amber-700 dark:text-amber-300" data-testid="guia-problema">{problema}</p>
                )}

                <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-slate-700">
                    <button type="button" onClick={onCerrar} disabled={guardando}
                            className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-gray-300 dark:hover:bg-slate-700">
                        Cancelar
                    </button>
                    <button type="button" onClick={() => void guardar()} disabled={guardando || !!problema || sinCambios} data-testid="guia-guardar"
                            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-40">
                        {guardando && <Icon icon="eos-icons:loading" className="animate-spin" />}
                        {guardando ? (editando ? 'Guardando…' : 'Subiendo fotos…') : editando ? 'Guardar cambios' : 'Guardar guía'}
                    </button>
                </div>
            </div>
        </Modal>
    )
}
