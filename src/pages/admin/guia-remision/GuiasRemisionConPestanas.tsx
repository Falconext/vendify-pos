/**
 * Comprobantes → Guías de remisión, con dos pestañas: "Emitidas" (las guías
 * del negocio, la pantalla de siempre) y "Recibidas" (la foto de la guía que
 * entrega el cliente con su equipo). Recibidas va aquí y no como otra entrada
 * del menú, y solo sale con la característica `tieneGuiasRecibidas` del plan
 * (Sistema → Planes). La pestaña elegida queda en la URL (`?vista=recibidas`).
 */
import { useSearchParams } from 'react-router-dom'
import { Icon } from '@iconify/react'
import { useAuthStore } from '@/zustand/auth'
import { hasPlanFeature } from '@/utils/permissions'
import GuiaRemision from './GuiaRemision'
import GuiasRecibidasPage from '../guias-recibidas/GuiasRecibidasPage'

const PESTANAS = [
    { clave: 'emitidas', texto: 'Emitidas', icono: 'solar:delivery-bold-duotone' },
    { clave: 'recibidas', texto: 'Recibidas', icono: 'solar:document-text-bold-duotone' },
] as const

export default function GuiasRemisionConPestanas() {
    const auth = useAuthStore((s: any) => s.auth)
    const [params, setParams] = useSearchParams()
    const conRecibidas = hasPlanFeature(auth, 'tieneGuiasRecibidas')

    if (!conRecibidas) return <GuiaRemision />

    const vista = params.get('vista') === 'recibidas' ? 'recibidas' : 'emitidas'
    const elegir = (clave: string) => {
        const p = new URLSearchParams(params)
        if (clave === 'emitidas') p.delete('vista')
        else p.set('vista', clave)
        setParams(p, { replace: true })
    }

    return (
        <div className="bg-gray-50 dark:bg-[#0A0D14]">
            <div className="px-3 pt-3 sm:px-4 sm:pt-4">
                <div role="tablist" aria-label="Guías de remisión" className="inline-flex rounded-xl bg-gray-200/70 p-1 dark:bg-slate-800" data-testid="guias-pestanas">
                    {PESTANAS.map((t) => (
                        <button key={t.clave} type="button" role="tab" aria-selected={vista === t.clave} data-testid={`guias-pestana-${t.clave}`}
                                onClick={() => elegir(t.clave)}
                                className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors ${
                                    vista === t.clave
                                        ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-700 dark:text-white'
                                        : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                                }`}>
                            <Icon icon={t.icono} width={16} />
                            {t.texto}
                        </button>
                    ))}
                </div>
            </div>
            {vista === 'emitidas'
                ? <GuiaRemision />
                : <div className="min-h-screen p-3 sm:p-4"><GuiasRecibidasPage /></div>}
        </div>
    )
}
