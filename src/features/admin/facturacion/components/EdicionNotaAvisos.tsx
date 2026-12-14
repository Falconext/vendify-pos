import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@iconify/react';
import { cambiosDeLaNota, fechaCorta, lineasDelCarrito, type LineaResumen } from '../utils/notaEnEdicion';

/**
 * Editar una nota ya emitida no es vender: la venta original se reemplaza, lo
 * que tenía vuelve al stock y lo cobrado se descuenta del cobro nuevo. En
 * DEMENVER NV01-13043 la cajera vendió una pijama sobre la nota de una pistola
 * sin darse cuenta y dio S/ 2.90 de más de vuelto. Estos dos avisos hacen que
 * eso no pase en silencio.
 */

const numeroDe = (vm: any) => vm.notaEnEdicion?.numero || 'la nota de venta';

/** Franja fija arriba del carrito mientras se edita una nota. */
export const AvisoEditandoNota = ({ vm }: { vm: any }) => {
    if (!vm.notaEnEdicion) return null;
    const emitida = fechaCorta(vm.notaEnEdicion.fechaEmision);
    return (
        <div
            data-testid="aviso-editando-nota"
            className="sticky top-0 z-20 -mx-1 mb-1 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3.5 py-3 shadow-sm dark:border-amber-500/70 dark:bg-amber-950/60"
        >
            <div className="flex items-start gap-2.5">
                <Icon icon="solar:pen-new-square-bold" className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" width={22} />
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold uppercase tracking-wide text-amber-800 dark:text-amber-200">
                        Editando {numeroDe(vm)}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-amber-800/90 dark:text-amber-100/80">
                        {emitida ? `Venta del ${emitida}. ` : ''}No es una venta nueva: si actualizas, esa venta se reemplaza.
                    </p>
                </div>
            </div>
            <button
                type="button"
                data-testid="salir-de-edicion"
                data-enter-nativo
                onClick={() => vm.salirDeEdicion()}
                className="mt-2.5 w-full rounded-xl bg-white px-3 py-2 text-xs font-bold text-amber-800 ring-1 ring-amber-300 transition-colors hover:bg-amber-100 dark:bg-amber-900/40 dark:text-amber-100 dark:ring-amber-600 dark:hover:bg-amber-900/70"
            >
                Salir y hacer una venta nueva
            </button>
        </div>
    );
};

const Lineas = ({ titulo, lineas, marcadas, tono, simbolo }: {
    titulo: string;
    lineas: LineaResumen[];
    marcadas: LineaResumen[];
    tono: 'rojo' | 'verde';
    simbolo: string;
}) => {
    const resto = [...marcadas];
    return (
        <div className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50/70 p-3 dark:border-white/10 dark:bg-white/5">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">{titulo}</p>
            <ul className="space-y-1.5">
                {lineas.length === 0 && <li className="text-xs text-gray-400">Sin productos</li>}
                {lineas.map((l, i) => {
                    const k = resto.findIndex((m) => m.descripcion === l.descripcion && m.cantidad === l.cantidad && m.total === l.total);
                    const cambia = k >= 0;
                    if (cambia) resto.splice(k, 1);
                    const color = !cambia
                        ? 'text-gray-700 dark:text-gray-200'
                        : tono === 'rojo'
                            ? 'text-red-600 line-through decoration-2 dark:text-red-400'
                            : 'text-emerald-700 font-bold dark:text-emerald-400';
                    return (
                        <li key={i} className={`flex justify-between gap-2 text-xs ${color}`}>
                            <span className="min-w-0 truncate">{l.cantidad} × {l.descripcion}</span>
                            <span className="shrink-0 tabular-nums">{simbolo} {l.total.toFixed(2)}</span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

/** Confirmación antes de ACTUALIZAR una nota: qué venta es y qué cambia. */
export const ModalConfirmarEdicion = ({ vm }: { vm: any }) => {
    const botonNo = useRef<HTMLButtonElement>(null);
    const abierto = Boolean(vm.confirmarEdicionAbierto && vm.notaEnEdicion);
    // El foco arranca en "No": un Enter de más hace una venta nueva, no edita.
    useEffect(() => {
        if (abierto) setTimeout(() => botonNo.current?.focus(), 0);
    }, [abierto]);
    if (!abierto) return null;

    const nota = vm.notaEnEdicion;
    const simbolo = vm.monedaSimbolo || 'S/';
    const ahora = lineasDelCarrito(vm.productsInvoice);
    const { quitados, agregados } = cambiosDeLaNota(nota.lineas, ahora);
    const pagado = Number(vm.pagoPrevio || 0);
    const aCobrar = Number(vm.montoACobrar || 0);
    const aDevolver = Number(vm.montoADevolver || 0);
    const emitida = fechaCorta(nota.fechaEmision);

    // Va por encima del modal de cobro (portal en body, z-[100000]): desde ahí se
    // pulsa ACTUALIZAR, y una confirmación debajo no la vería nadie.
    return createPortal(
        <div className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/50 p-4" data-testid="modal-confirmar-edicion">
            <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#111c44]">
                <div className="border-b border-amber-200 bg-amber-50 px-5 py-4 dark:border-amber-500/30 dark:bg-amber-950/50">
                    <p className="flex items-center gap-2 text-base font-extrabold text-amber-900 dark:text-amber-100">
                        <Icon icon="solar:danger-triangle-bold" width={22} className="text-amber-600" />
                        ¿Modificar la {nota.numero || 'nota de venta'}?
                    </p>
                    <p className="mt-1 text-xs leading-snug text-amber-900/80 dark:text-amber-100/80">
                        {emitida ? `Es la venta del ${emitida}. ` : ''}Si continúas, esa venta se reemplaza por lo que está en el carrito.
                    </p>
                </div>

                <div className="space-y-3 px-5 py-4">
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Lineas titulo="Tenía" lineas={nota.lineas} marcadas={quitados} tono="rojo" simbolo={simbolo} />
                        <Lineas titulo="Queda" lineas={ahora} marcadas={agregados} tono="verde" simbolo={simbolo} />
                    </div>

                    {quitados.length > 0 && (
                        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300" data-testid="aviso-vuelven-stock">
                            Lo tachado vuelve al stock y deja de contar como vendido.
                        </p>
                    )}

                    {pagado > 0 && (
                        <div className="grid grid-cols-2 gap-2 text-xs" data-testid="resumen-cobro-edicion">
                            <div className="rounded-lg bg-gray-50 px-3 py-2 dark:bg-white/5">
                                <p className="text-gray-500 dark:text-gray-400">Ya pagado en esa venta</p>
                                <p className="text-sm font-bold tabular-nums text-gray-800 dark:text-gray-100">{simbolo} {pagado.toFixed(2)}</p>
                            </div>
                            <div className="rounded-lg bg-gray-50 px-3 py-2 dark:bg-white/5">
                                <p className="text-gray-500 dark:text-gray-400">{aDevolver > 0 ? 'Se le devuelve' : 'Cobras ahora'}</p>
                                <p className="text-sm font-bold tabular-nums text-gray-800 dark:text-gray-100">{simbolo} {(aDevolver > 0 ? aDevolver : aCobrar).toFixed(2)}</p>
                            </div>
                        </div>
                    )}

                    <p className="text-xs leading-snug text-gray-500 dark:text-gray-400">
                        ¿Es otro cliente? Elige <b>“No, es otra venta”</b>: el carrito se emite como venta nueva y la {nota.numero || 'nota'} queda como estaba.
                    </p>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-gray-100 px-5 py-3.5 sm:flex-row sm:justify-end dark:border-white/10">
                    <button
                        type="button"
                        data-testid="confirmar-edicion-si"
                        data-enter-nativo
                        onClick={() => vm.confirmarEdicion()}
                        className="rounded-xl px-4 py-2.5 text-sm font-bold text-amber-800 ring-1 ring-amber-300 transition-colors hover:bg-amber-50 dark:text-amber-200 dark:ring-amber-600 dark:hover:bg-amber-900/40"
                    >
                        Sí, modificar {nota.numero || 'la nota'}
                    </button>
                    <button
                        ref={botonNo}
                        type="button"
                        data-testid="confirmar-edicion-no"
                        data-enter-nativo
                        onClick={() => vm.convertirEnVentaNueva()}
                        className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 transition-colors hover:bg-violet-700"
                    >
                        No, es otra venta
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
};

/**
 * Lo mismo para cotizaciones: editar una la reemplaza con el mismo número.
 * SITEMIM COT2-165 (11-12): la de Mexichem quedó convertida en la de Textil
 * Santa Clara sin que nadie lo notara.
 */
export const AvisoEditandoCotizacion = ({ vm }: { vm: any }) => {
    const cot = vm.cotizacionEnEdicion;
    if (!cot) return null;
    return (
        <div
            data-testid="aviso-editando-cotizacion"
            className="sticky top-0 z-20 -mx-1 mb-1 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3.5 py-3 shadow-sm dark:border-amber-500/70 dark:bg-amber-950/60"
        >
            <div className="flex items-start gap-2.5">
                <Icon icon="solar:pen-new-square-bold" className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" width={22} />
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold uppercase tracking-wide text-amber-800 dark:text-amber-200">
                        Editando {cot.numero || 'la cotización'}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-amber-800/90 dark:text-amber-100/80">
                        {cot.clienteNombre ? `De ${cot.clienteNombre}. ` : ''}No es una cotización nueva: si guardas, esta se reemplaza.
                    </p>
                </div>
            </div>
            <button
                type="button"
                data-testid="salir-de-edicion-cotizacion"
                data-enter-nativo
                onClick={() => vm.salirDeEdicion()}
                className="mt-2.5 w-full rounded-xl bg-white px-3 py-2 text-xs font-bold text-amber-800 ring-1 ring-amber-300 transition-colors hover:bg-amber-100 dark:bg-amber-900/40 dark:text-amber-100 dark:ring-amber-600 dark:hover:bg-amber-900/70"
            >
                Salir y hacer una cotización nueva
            </button>
        </div>
    );
};

/** Antes de guardar una cotización en edición con otro cliente. */
export const ModalClienteCotizacion = ({ vm }: { vm: any }) => {
    const botonNo = useRef<HTMLButtonElement>(null);
    const abierto = Boolean(vm.confirmarClienteCotAbierto && vm.cotizacionEnEdicion);
    // El foco arranca en "No": un Enter de más crea una nueva, no pisa la anterior.
    useEffect(() => {
        if (abierto) setTimeout(() => botonNo.current?.focus(), 0);
    }, [abierto]);
    if (!abierto) return null;

    const cot = vm.cotizacionEnEdicion;
    const numero = cot.numero || 'la cotización';
    const nuevoCliente = String(vm.selectedClient?.nombre || '').trim() || 'otro cliente';

    return createPortal(
        <div className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/50 p-4" data-testid="modal-cliente-cotizacion">
            <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#111c44]">
                <div className="border-b border-amber-200 bg-amber-50 px-5 py-4 dark:border-amber-500/30 dark:bg-amber-950/50">
                    <p className="flex items-center gap-2 text-base font-extrabold text-amber-900 dark:text-amber-100">
                        <Icon icon="solar:danger-triangle-bold" width={22} className="text-amber-600" />
                        ¿Reemplazar la {numero}?
                    </p>
                    <p className="mt-1 text-xs leading-snug text-amber-900/80 dark:text-amber-100/80">
                        Estás editando la {numero}{cot.clienteNombre ? ` de ${cot.clienteNombre}` : ''} y cambiaste el cliente a {nuevoCliente}.
                    </p>
                </div>
                <div className="px-5 py-4">
                    <p className="text-xs leading-snug text-gray-600 dark:text-gray-300">
                        Si es una cotización distinta, elige <b>“No, es otra cotización”</b>: se guarda con un número nuevo y la {numero} queda como estaba.
                        Si la reemplazas, la {numero}{cot.clienteNombre ? ` de ${cot.clienteNombre}` : ''} deja de existir.
                    </p>
                </div>
                <div className="flex flex-col-reverse gap-2 border-t border-gray-100 px-5 py-3.5 sm:flex-row sm:justify-end dark:border-white/10">
                    <button
                        type="button"
                        data-testid="cliente-cotizacion-reemplazar"
                        data-enter-nativo
                        onClick={() => vm.confirmarClienteCot()}
                        className="rounded-xl px-4 py-2.5 text-sm font-bold text-amber-800 ring-1 ring-amber-300 transition-colors hover:bg-amber-50 dark:text-amber-200 dark:ring-amber-600 dark:hover:bg-amber-900/40"
                    >
                        Sí, reemplazar {numero}
                    </button>
                    <button
                        ref={botonNo}
                        type="button"
                        data-testid="cliente-cotizacion-nueva"
                        data-enter-nativo
                        onClick={() => vm.cotizacionNuevaDesdeEdicion()}
                        className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 transition-colors hover:bg-violet-700"
                    >
                        No, es otra cotización
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
};
