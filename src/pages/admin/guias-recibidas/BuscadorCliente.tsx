/**
 * Elegir el cliente de la guía: uno de Clientes o, si quien trae el equipo no
 * está registrado, su nombre tal cual. No obliga a registrarlo: en el mostrador
 * lo que importa es que la foto quede guardada con un nombre que se pueda buscar.
 */
import { useEffect, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import { useDebounce } from '@/hooks/useDebounce'
import { buscarClientes } from './guiasRecibidasApi'
import type { ClienteElegido, ClienteOpcion } from './guiasRecibidasModelo'

const campo = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200'

export default function BuscadorCliente({ valor, onCambio }: {
    valor: ClienteElegido | null
    onCambio: (c: ClienteElegido | null) => void
}) {
    const [texto, setTexto] = useState('')
    const [opciones, setOpciones] = useState<ClienteOpcion[]>([])
    const [buscando, setBuscando] = useState(false)
    const [abierto, setAbierto] = useState(false)
    const buscado = useDebounce(texto, 300)
    const turno = useRef(0)

    useEffect(() => {
        const q = buscado.trim()
        if (q.length < 2) { setOpciones([]); return }
        const mio = ++turno.current
        setBuscando(true)
        buscarClientes(q)
            .then((r) => { if (mio === turno.current) setOpciones(r) })
            .catch(() => { if (mio === turno.current) setOpciones([]) })
            .finally(() => { if (mio === turno.current) setBuscando(false) })
    }, [buscado])

    if (valor) {
        return (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 dark:border-indigo-800 dark:bg-indigo-900/20" data-testid="guia-cliente-elegido">
                <Icon icon={valor.tipo === 'REGISTRADO' ? 'solar:user-check-bold-duotone' : 'solar:user-hand-up-bold-duotone'} width={20} className="shrink-0 text-indigo-600 dark:text-indigo-300" />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{valor.nombre}</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        {valor.tipo === 'REGISTRADO' ? (valor.nroDoc ? `Doc. ${valor.nroDoc}` : 'Cliente registrado') : 'No está en Clientes: se guarda solo el nombre'}
                    </p>
                </div>
                <button type="button" onClick={() => { onCambio(null); setTexto('') }} data-testid="guia-cliente-cambiar"
                        className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-indigo-600 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-900/40">
                    Cambiar
                </button>
            </div>
        )
    }

    const escrito = texto.trim()
    return (
        <div className="relative">
            <input value={texto} onChange={(e) => { setTexto(e.target.value); setAbierto(true) }} onFocus={() => setAbierto(true)}
                   placeholder="Nombre, DNI o RUC del cliente" aria-label="Cliente" data-testid="guia-cliente-buscar"
                   className={campo} autoComplete="off" />
            {abierto && escrito.length >= 2 && (
                <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800" data-testid="guia-cliente-opciones">
                    {buscando && opciones.length === 0 && <li className="px-3 py-2 text-xs text-gray-400">Buscando…</li>}
                    {opciones.map((c) => (
                        <li key={c.id}>
                            <button type="button" data-testid={`guia-cliente-opcion-${c.id}`}
                                    onClick={() => { onCambio({ tipo: 'REGISTRADO', id: c.id, nombre: c.nombre, nroDoc: c.nroDoc }); setAbierto(false) }}
                                    className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-slate-700">
                                <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">{c.nombre}</span>
                                {c.nroDoc && <span className="text-[11px] text-gray-400">{c.nroDoc}</span>}
                            </button>
                        </li>
                    ))}
                    <li className="border-t border-gray-100 dark:border-slate-700">
                        <button type="button" data-testid="guia-cliente-usar-texto"
                                onClick={() => { onCambio({ tipo: 'ESCRITO', nombre: escrito }); setAbierto(false) }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-900/20">
                            <Icon icon="solar:pen-new-square-linear" width={16} />
                            Usar «{escrito}» sin registrarlo
                        </button>
                    </li>
                </ul>
            )}
        </div>
    )
}
