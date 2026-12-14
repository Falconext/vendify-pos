/**
 * Una entrega en "Mis entregas". Pensada para una mano y sol en la pantalla:
 * lo que se cobra va grande, la dirección y el teléfono se tocan, y los
 * botones ocupan todo el ancho.
 */
import { Icon } from '@iconify/react';
import {
    SITUACIONES, accionesEntrega, contarFotos, enlaceComoLlegar, etiquetaMedio, etiquetaMotivo,
    etiquetaSituacion, etiquetaTurno, soles, telefonoWhatsapp, zonaTexto,
    type EntregaMotorizado, type SituacionReparto,
} from './repartoModelo';

export type AccionEntrega = 'salir' | 'entregar' | 'noEntregado' | 'cobro';

interface Props {
    entrega: EntregaMotorizado;
    /** Acción en curso sobre esta tarjeta (deshabilita los botones). */
    ocupada?: boolean;
    subiendoFoto?: boolean;
    onAccion: (accion: AccionEntrega, entrega: EntregaMotorizado) => void;
    onFotos: (entrega: EntregaMotorizado, archivos: File[]) => void;
}

const botonGrande = 'flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold text-white active:scale-[0.99] disabled:opacity-60';

export function TarjetaEntrega({ entrega, ocupada, subiendoFoto, onAccion, onFotos }: Props) {
    const puede = accionesEntrega(entrega);
    const situacion = SITUACIONES[entrega.situacion as SituacionReparto];
    const mapa = enlaceComoLlegar(entrega);
    const zona = zonaTexto(entrega.distrito, entrega.provincia);
    const wsp = telefonoWhatsapp(entrega.telefono);
    const fotos = contarFotos(entrega.fotosEntrega);
    const turno = etiquetaTurno(entrega.turnoEnvio);
    const cobro = entrega.cobro;
    const debeCobrar = Number(entrega.aCobrar) > 0;

    return (
        <article data-testid={`entrega-${entrega.comprobanteId}`} data-situacion={entrega.situacion}
                 className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-gray-400">{entrega.referencia}</span>
                <span className="flex items-center gap-1.5">
                    {turno && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600 dark:bg-slate-700 dark:text-gray-300">{turno}</span>}
                    <span data-testid="entrega-situacion" className={`rounded-full px-3 py-1 text-xs font-bold ${situacion?.clase ?? 'bg-gray-100 text-gray-700'}`}>
                        {etiquetaSituacion(entrega.situacion)}
                    </span>
                </span>
            </div>

            <p className="mt-2 text-lg font-bold leading-tight text-gray-900 dark:text-white">{entrega.destinatario || 'Cliente'}</p>

            {/* Lo que cobra, grande: es el dato que más caro sale si se lee mal. */}
            {debeCobrar ? (
                <div className="mt-3 rounded-2xl bg-gray-900 p-4 text-white dark:bg-black/40" data-testid="entrega-a-cobrar">
                    <p className="text-[11px] uppercase tracking-wide text-gray-400">
                        Cobrar al entregar{entrega.formaPagoCobro && entrega.formaPagoCobro !== 'NO_COBRAR' ? ` · ${etiquetaMedio(entrega.formaPagoCobro)}` : ''}
                    </p>
                    <p className="text-4xl font-black">{soles(entrega.aCobrar)}</p>
                </div>
            ) : (
                <p className="mt-3 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">
                    <Icon icon="solar:check-circle-bold" width={20} />
                    Ya está pagado, no cobrar
                </p>
            )}

            {cobro?.declaradoEn && (
                <p className="mt-2 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:bg-blue-900/20 dark:text-blue-200" data-testid="entrega-cobro-declarado">
                    <b>Cobraste {soles(cobro.monto)}</b> · {etiquetaMedio(cobro.medio)}{cobro.referencia ? ` · Op. ${cobro.referencia}` : ''}
                    {cobro.confirmadoEn ? ' · Recibido por la tienda' : ' · Falta entregarlo a la tienda'}
                </p>
            )}

            {entrega.noEntregado && entrega.situacion === 'NO_ENTREGADO' && (
                <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 dark:bg-red-900/20 dark:text-red-300" data-testid="entrega-no-entregado">
                    No entregado: {etiquetaMotivo(entrega.noEntregado.motivo, entrega.noEntregado.motivoTexto)}
                    {entrega.noEntregado.intentos > 1 ? ` · ${entrega.noEntregado.intentos} intentos` : ''}
                </p>
            )}

            <div className="mt-3 space-y-2">
                {(entrega.direccion || zona) && (
                    <p className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-200">
                        <Icon icon="solar:map-point-bold" width={18} className="mt-0.5 shrink-0 text-gray-400" />
                        <span>{[entrega.direccion, zona].filter(Boolean).join(', ')}</span>
                    </p>
                )}
                {entrega.referencia_direccion && (
                    <p className="break-words pl-[26px] text-sm text-gray-500 dark:text-gray-400"><b>Ref.:</b> {entrega.referencia_direccion}</p>
                )}
                {entrega.observaciones && (
                    <p className="break-words rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">{entrega.observaciones}</p>
                )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
                {mapa ? (
                    <a href={mapa} target="_blank" rel="noreferrer" data-testid="link-como-llegar"
                       className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-blue-50 py-3 text-xs font-bold text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
                        <Icon icon="solar:map-arrow-right-bold" width={22} />
                        Cómo llegar
                    </a>
                ) : <span />}
                {entrega.telefono ? (
                    <a href={`tel:${entrega.telefono}`} data-testid="link-llamar"
                       className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-gray-100 py-3 text-xs font-bold text-gray-800 dark:bg-slate-700 dark:text-gray-100">
                        <Icon icon="solar:phone-bold" width={22} />
                        Llamar
                    </a>
                ) : <span />}
                {wsp ? (
                    <a href={`https://wa.me/${wsp}`} target="_blank" rel="noreferrer" data-testid="link-whatsapp"
                       className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-emerald-50 py-3 text-xs font-bold text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
                        <Icon icon="ic:baseline-whatsapp" width={22} />
                        WhatsApp
                    </a>
                ) : <span />}
            </div>

            {entrega.items?.length > 0 && (
                <div className="mt-3 rounded-2xl bg-gray-50 p-3 dark:bg-slate-900/50" data-testid="entrega-items">
                    <p className="mb-1 text-[11px] uppercase tracking-wide text-gray-400">
                        {Number(entrega.paquetes) > 1 ? `${entrega.paquetes} paquetes` : 'Lleva'}
                    </p>
                    {entrega.items.map((i, k) => (
                        <p key={k} className="text-sm text-gray-700 dark:text-gray-200">
                            <span className="font-bold">{i.cantidad}×</span> {i.descripcion}
                        </p>
                    ))}
                </div>
            )}

            {/* Los botones al final: es donde llega el pulgar. */}
            <div className="mt-4 space-y-2">
                {puede.salir && (
                    <button type="button" disabled={ocupada} onClick={() => onAccion('salir', entrega)} data-testid="btn-en-camino"
                            className={`${botonGrande} bg-amber-500`}>
                        <Icon icon="solar:scooter-bold" width={22} />
                        {entrega.situacion === 'NO_ENTREGADO' ? 'Volver a salir' : 'Salir a entregar'}
                    </button>
                )}
                {puede.entregar && (
                    <button type="button" disabled={ocupada} onClick={() => onAccion('entregar', entrega)} data-testid="btn-entregado"
                            className={`${botonGrande} bg-emerald-600`}>
                        <Icon icon="solar:check-circle-bold" width={22} />
                        Entregado
                    </button>
                )}
                {puede.cobrar && (
                    <button type="button" disabled={ocupada} onClick={() => onAccion('cobro', entrega)} data-testid="btn-cobro"
                            className={`${botonGrande} bg-blue-600`}>
                        <Icon icon="solar:wallet-money-bold" width={22} />
                        {cobro?.declaradoEn ? 'Corregir cobro' : 'Registrar cobro'}
                    </button>
                )}
                {puede.noEntregar && (
                    <button type="button" disabled={ocupada} onClick={() => onAccion('noEntregado', entrega)} data-testid="btn-no-entregado"
                            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-red-200 py-3.5 text-base font-bold text-red-600 disabled:opacity-60 dark:border-red-900/50">
                        <Icon icon="solar:close-circle-bold" width={22} />
                        No se pudo entregar
                    </button>
                )}
                {entrega.estado !== 'DEVUELTO' && (
                    <label className={`flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed py-3.5 text-sm font-bold ${
                        subiendoFoto ? 'border-gray-200 text-gray-400' : 'border-gray-300 text-gray-600 dark:border-slate-600 dark:text-gray-300'
                    }`}>
                        <Icon icon={subiendoFoto ? 'svg-spinners:180-ring-with-bg' : 'solar:camera-bold'} width={20} />
                        {subiendoFoto ? 'Subiendo…' : fotos > 0 ? `${fotos} foto${fotos === 1 ? '' : 's'} · agregar otra` : 'Tomar foto de la entrega'}
                        <input type="file" accept="image/*" capture="environment" multiple hidden disabled={subiendoFoto}
                               data-testid="input-foto"
                               onChange={(e) => { const a = Array.from(e.target.files ?? []); e.target.value = ''; if (a.length) onFotos(entrega, a); }} />
                    </label>
                )}
            </div>
        </article>
    );
}
