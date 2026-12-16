import { useEffect, useRef, useState } from 'react'
import { Icon } from '@iconify/react'
import { useDebounce } from '@/hooks/useDebounce'
import type { OpcionBuscada } from '@/services/historialVentas.service'

/**
 * Filtro con búsqueda: se escribe, se elige de la lista y queda fijo con una
 * X para quitarlo. Sirve para Cliente y Producto en el historial de ventas y
 * en el listado de comprobantes.
 */
export default function BuscadorFiltro({
  label,
  placeholder,
  valor,
  onCambiar,
  buscar,
  testId,
  icono = 'solar:magnifer-linear',
}: {
  label: string
  placeholder?: string
  valor: OpcionBuscada | null
  onCambiar: (v: OpcionBuscada | null) => void
  buscar: (texto: string) => Promise<OpcionBuscada[]>
  testId?: string
  icono?: string
}) {
  const [texto, setTexto] = useState('')
  const [opciones, setOpciones] = useState<OpcionBuscada[]>([])
  const [abierto, setAbierto] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const q = useDebounce(texto.trim(), 300)
  const caja = useRef<HTMLDivElement | null>(null)
  const buscarRef = useRef(buscar)
  buscarRef.current = buscar

  useEffect(() => {
    if (valor || q.length < 2) {
      setOpciones([])
      return
    }
    let vigente = true
    setBuscando(true)
    buscarRef.current(q)
      .then((r) => vigente && setOpciones(r))
      .catch(() => vigente && setOpciones([]))
      .finally(() => vigente && setBuscando(false))
    return () => {
      vigente = false
    }
  }, [q, valor])

  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('mousedown', fuera)
    return () => document.removeEventListener('mousedown', fuera)
  }, [])

  const elegir = (o: OpcionBuscada) => {
    onCambiar(o)
    setTexto('')
    setAbierto(false)
  }

  return (
    <div ref={caja} className="relative" data-testid={testId}>
      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-slate-400">{label}</label>
      {valor ? (
        <div className="flex h-10 items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 text-sm dark:border-violet-900 dark:bg-violet-950/30">
          <span className="min-w-0 flex-1 truncate font-semibold text-violet-800 dark:text-violet-200" data-testid={testId ? `${testId}-valor` : undefined}>
            {valor.nombre}
            {valor.detalle ? <span className="ml-1 text-xs font-normal text-violet-500">· {valor.detalle}</span> : null}
          </span>
          <button
            type="button"
            onClick={() => onCambiar(null)}
            title={`Quitar ${label.toLowerCase()}`}
            aria-label={`Quitar ${label.toLowerCase()}`}
            data-testid={testId ? `${testId}-quitar` : undefined}
            className="shrink-0 text-violet-500 hover:text-violet-800"
          >
            <Icon icon="solar:close-circle-bold" className="text-lg" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Icon icon={icono} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              setAbierto(true)
            }}
            onFocus={() => setAbierto(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && opciones[0]) {
                e.preventDefault()
                elegir(opciones[0])
              }
            }}
            placeholder={placeholder}
            aria-label={label}
            data-testid={testId ? `${testId}-input` : undefined}
            className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-sm text-gray-800 outline-none focus:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-gray-100"
          />
        </div>
      )}
      {!valor && abierto && q.length >= 2 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {buscando && opciones.length === 0 ? (
            <li className="px-3 py-2 text-xs text-gray-400">Buscando…</li>
          ) : opciones.length === 0 ? (
            <li className="px-3 py-2 text-xs text-gray-400">Sin resultados</li>
          ) : (
            opciones.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => elegir(o)}
                  data-testid={testId ? `${testId}-opcion-${o.id}` : undefined}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-violet-50 dark:hover:bg-slate-800"
                >
                  <span className="truncate font-semibold text-gray-800 dark:text-gray-100">{o.nombre}</span>
                  {o.detalle ? <span className="shrink-0 font-mono text-[11px] text-gray-400">{o.detalle}</span> : null}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
