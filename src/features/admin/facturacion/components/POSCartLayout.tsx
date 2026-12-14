import { esLineaPreventa, etiquetaPreventa, unidadesEnPreventa } from '../preventa';
import { AvisoEditandoCotizacion, AvisoEditandoNota } from './EdicionNotaAvisos';
import { Icon } from "@iconify/react";
import { useState } from "react";
import useAlertStore from "@/zustand/alert";
import { DetalleAdicionalLinea } from './DetalleAdicionalLinea';
import { seRepreciaPorMezcla, type AvisoMezcla as AvisoMezclaData } from '../mayoristaMezcla';

// Línea de PAQUETE (ej. six-pack escaneado): el vendedor piensa en packs, no en
// unidades — el carrito muestra/edita PACKS y por dentro la cantidad sigue en
// unidades (packs × unidadesPorPaquete) para que el stock descuente correcto.
const getPkgUnits = (item: any): number => {
    const u = Number(item?.unidadesPorPaquete) || 1;
    return item?.esPaquete && u > 1 ? u : 1;
};

const QtyInput = ({ item, index, vm }: { item: any; index: number; vm: any }) => {
    const factor = getPkgUnits(item);
    const displayQty = Number(item.cantidad) / factor;
    const [localValue, setLocalValue] = useState<string>(String(displayQty));
    const esServicio = String(item?.atributosTecnicos?.tipoProducto || '').toUpperCase() === 'SERVICIO';

    const commit = (raw: string) => {
        const parsed = parseFloat(raw);
        if (!Number.isFinite(parsed) || parsed <= 0) {
            setLocalValue(String(displayQty));
            return;
        }
        const unidades = Math.round(parsed * factor * 10000) / 10000;
        if (!esServicio && item.stock !== undefined && item.stock < unidades) {
            if (!vm.permitirVentaSinStock) {
                setLocalValue(String(displayQty));
                useAlertStore.getState().alert(`Solo hay ${item.stock} disponibles de ${String(item.descripcion || 'este producto').toUpperCase()}`, "warning");
                return;
            }
            // Sobreventa activa: se permite, pero con advertencia visible.
            if (vm.avisarSobreventa) useAlertStore.getState().alert(`Ojo: estás vendiendo por encima del stock (${item.stock} disponibles de ${String(item.descripcion || 'este producto').toUpperCase()})`, "warning");
        }
        setLocalValue(String(Math.round(parsed * 10000) / 10000));
        vm.updateProductInvoice(index, vm.calculateLineItem(item, unidades));
    };

    // Keep local value in sync when external updates happen (e.g. +/- buttons)
    if (String(Number(item.cantidad) / factor) !== localValue && document.activeElement?.getAttribute('data-qty-index') !== String(index)) {
        setLocalValue(String(Number(item.cantidad) / factor));
    }

    return (
        // Input de texto en modo decimal: sin flechas/spinner que puedan bajar
        // 0.5 -> 0.499 por accidente (stepping). Acepta solo dígitos y un punto.
        <input
            type="text"
            inputMode="decimal"
            data-qty-index={index}
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'))}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            className="w-14 md:w-12 text-center font-bold text-sm dark:text-white bg-transparent border-0 outline-none focus:bg-white dark:focus:bg-slate-600 focus:rounded focus:ring-1 focus:ring-violet-400 px-1 py-0.5 transition-all"
        />
    );
};

/**
 * Precio por mayor mezclando productos: cuántas unidades lleva la venta y
 * cuánto falta para la próxima escala, para que el cajero se lo diga al
 * cliente ("lleva 4, con 2 más le sale a precio por mayor").
 */
const AvisoMezcla = ({ aviso }: { aviso: AvisoMezclaData }) => (
    <div
        className={`flex items-start gap-2.5 rounded-2xl border px-3 py-2.5 text-xs ${aviso.aplicado
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-900/20 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200'}`}
        role="status"
    >
        <Icon icon={aviso.aplicado ? 'solar:tag-price-bold-duotone' : 'solar:cart-plus-bold-duotone'} className="mt-0.5 shrink-0 text-base" />
        <div className="min-w-0">
            <p className="font-bold">
                {aviso.aplicado
                    ? `Precio por mayor aplicado: ${aviso.total} unidades mezcladas`
                    : `Lleva ${aviso.total} ${aviso.total === 1 ? 'unidad' : 'unidades'} para el precio por mayor`}
            </p>
            {aviso.siguiente && (
                <p className="mt-0.5 opacity-80">
                    {aviso.aplicado
                        ? `Con ${aviso.siguiente.faltan} más baja a la escala de ${aviso.siguiente.cantidadMinima}.`
                        : `Faltan ${aviso.siguiente.faltan} (iguales o distintos) para llegar a ${aviso.siguiente.cantidadMinima}.`}
                </p>
            )}
        </div>
    </div>
);

export const POSCartLayout = ({ vm }: { vm: any }) => {
    const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
    const requiereSerie = (item: any) => {
        const attrs = item?.atributosTecnicos || {};
        const control = String(attrs.controlSeries ?? attrs.requiereSerie ?? '').toLowerCase();
        return attrs.controlSeries === true || attrs.requiereSerie === true || ['true', 'si', 'sí', '1'].includes(control);
    };
    const esServicio = (item: any) => String(item?.atributosTecnicos?.tipoProducto || '').toUpperCase() === 'SERVICIO';

    // Devuelve los atajos de fracción según la unidad de medida del producto.
    // `unidadMedida` puede venir como string ("KILOGRAMO") u objeto ({codigo,nombre}).
    // Retorna null para unidades que se venden en enteros (unidad, gramo, ml, etc.).
    const getUnidadAtajos = (item: any): { sufijo: string; opciones: { v: number; l: string }[] } | null => {
        const um = item?.unidadMedida;
        const raw = um && typeof um === 'object' ? (um.codigo ?? um.nombre) : um;
        const u = String(
            raw ?? item?.unidadMedidaNombre ?? item?.unidadMedidaCodigo ?? item?.unidad ?? ''
        ).toUpperCase();

        if (u.includes('KGM') || u.includes('KILO') || u === 'KG') {
            return { sufijo: 'kg', opciones: [{ v: 0.25, l: '¼' }, { v: 0.5, l: '½' }, { v: 0.75, l: '¾' }, { v: 1, l: '1' }] };
        }
        if (u.includes('MTR') || u.includes('METRO') || u === 'M') {
            return { sufijo: 'm', opciones: [{ v: 0.5, l: '0.5' }, { v: 1, l: '1' }, { v: 2, l: '2' }, { v: 5, l: '5' }] };
        }
        if (u.includes('LTR') || u.includes('LITRO') || u === 'L') {
            return { sufijo: 'L', opciones: [{ v: 0.25, l: '¼' }, { v: 0.5, l: '½' }, { v: 1, l: '1' }, { v: 2, l: '2' }] };
        }
        // Galón (GLL / GALON / GALÓN / GALONES): venta por fracción de galón.
        if (u.includes('GLL') || u.includes('GAL')) {
            return { sufijo: 'gal', opciones: [{ v: 0.0625, l: '1/16' }, { v: 0.125, l: '⅛' }, { v: 0.25, l: '¼' }, { v: 0.5, l: '½' }, { v: 1, l: '1' }] };
        }
        return null;
    };

    // Fija la cantidad exacta (venta fraccionada), validando stock.
    // 4 decimales para soportar fracciones de galón (1/16 = 0.0625).
    const setQty = (item: any, index: number, value: number) => {
        const v = Math.round(value * 10000) / 10000;
        if (v <= 0) return;
        if (!esServicio(item) && item.stock !== undefined && Number(item.stock) < v) {
            if (!vm.permitirVentaSinStock) {
                useAlertStore.getState().alert(`Solo hay ${item.stock} disponibles de ${String(item.descripcion || 'este producto').toUpperCase()}`, "warning");
                return;
            }
            if (vm.avisarSobreventa) useAlertStore.getState().alert(`Ojo: estás vendiendo por encima del stock (${item.stock} disponibles de ${String(item.descripcion || 'este producto').toUpperCase()})`, "warning");
        }
        vm.updateProductInvoice(index, vm.calculateLineItem(item, v));
    };

    return (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 scrollbar-thin">
            <AvisoEditandoNota vm={vm} />
            <AvisoEditandoCotizacion vm={vm} />
            {vm.productsInvoice.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-60">
                    <Icon icon="solar:cart-large-minimalistic-linear" className="text-6xl mb-4" />
                    <p className="font-medium">El carrito está vacío</p>
                    <p className="text-sm">Agrega productos del catálogo</p>
                </div>
            ) : (
                <>
                {vm.avisoMezclaCarrito && <AvisoMezcla aviso={vm.avisoMezclaCarrito} />}
                {vm.productsInvoice.map((item: any, index: number) => (
                    <div key={index} className="flex flex-col gap-2.5 bg-white dark:bg-[#111c44]/60 dark:backdrop-blur-sm p-3 rounded-2xl border border-gray-100 dark:border-white/10 shadow-sm hover:shadow-md hover:border-gray-200 dark:hover:border-white/20 transition-all group relative">
                        {/* Fila 1: imagen + descripción (ancho completo) + precio + acciones */}
                        <div className="flex items-start gap-3">
                            <div className="w-14 h-14 bg-gray-50 dark:bg-slate-800 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden">
                                {item.imagenUrl && !brokenImages[`${item.productoId}-${index}`] ? (
                                    <img
                                        src={item.imagenUrl}
                                        alt={item.descripcion || "Producto"}
                                        className="w-full h-full object-contain rounded-lg"
                                        loading="lazy"
                                        onError={() => setBrokenImages((prev) => ({ ...prev, [`${item.productoId}-${index}`]: true }))}
                                    />
                                ) : (
                                    <Icon icon="solar:box-linear" className="text-gray-400 dark:text-gray-500" />
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h5 className="font-bold text-gray-800 dark:text-gray-200 text-sm line-clamp-2 leading-tight mb-0.5">{item.descripcion}</h5>
                                <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                                    {Number(item.descuento) > 0 && (
                                        <span className="text-green-600 dark:text-green-400 font-bold">
                                            {item.descuentoTipo === 'MONTO'
                                                ? `-${vm.monedaSimbolo} ${(Number(item.precioUnitario) * Number(item.cantidad) * Number(item.descuento) / 100).toFixed(2)}`
                                                : `-${Number(Number(item.descuento).toFixed(2))}%`}
                                        </span>
                                    )}
                                    {/* Farmacia: lote asignado */}
                                    {item.loteNumero && (
                                        <span className="text-slate-500 dark:text-slate-400">Lote: {item.loteNumero}</span>
                                    )}
                                    {/* Farmacia: cadena de frío */}
                                    {vm.usaLotesFarmacia && item.refrigerado && (
                                        <span className="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px]">🧊 Frío</span>
                                    )}
                                    {/* Farmacia/droguería: receta pendiente */}
                                    {vm.habilitaRecetaMedica && item.pendienteReceta && (
                                        <button
                                            onClick={() => vm.handleAbrirRecetaModal(index)}
                                            className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px] hover:bg-red-200 transition-colors"
                                        >
                                            📋 Receta
                                        </button>
                                    )}
                                    {/* Farmacia/droguería: receta confirmada */}
                                    {vm.habilitaRecetaMedica && item.datosReceta && !item.pendienteReceta && (
                                        <span className="bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px]">✅ Receta OK</span>
                                    )}
                                    {requiereSerie(item) && (
                                        <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px]">Serie obligatoria</span>
                                    )}
                                    {esServicio(item) && (
                                        <span className="bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px]">Servicio</span>
                                    )}
                                    {/* Preventa (nota de pedido): la línea no alcanza con el stock. */}
                                    {esLineaPreventa(item, Boolean(vm.preventaActiva)) && (
                                        <span
                                            data-testid="etiqueta-preventa"
                                            className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-bold text-[10px] uppercase tracking-wide"
                                            title="Sin stock suficiente: se aparta cuando ingrese la mercadería"
                                        >
                                            Preventa{unidadesEnPreventa(item) > 0 ? ` · ${etiquetaPreventa(item)}` : ''}
                                        </span>
                                    )}
                                    {item.esItemLibre && (
                                        <span className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px]">Ítem libre</span>
                                    )}
                                    {vm.configMezcla?.activo && seRepreciaPorMezcla(item, vm.configMezcla) && Number(item.precioUnitario) < Number(item.precioBase ?? item.precioUnitario) - 0.000001 && (
                                        <span
                                            className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px]"
                                            title={`Precio de lista ${vm.monedaSimbolo} ${Number(item.precioBase).toFixed(2)}: baja por la cantidad mezclada con otros productos`}
                                        >
                                            Por mayor
                                        </span>
                                    )}
                                    {getUnidadAtajos(item) && (
                                        <span className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-semibold text-[10px]">⚖️ Por {getUnidadAtajos(item)!.sufijo}</span>
                                    )}
                                </div>
                                {/* Venta fraccionada: atajos según la unidad (kg / m / L) */}
                                {(() => {
                                    const cfg = getUnidadAtajos(item);
                                    if (!cfg) return null;
                                    return (
                                        <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                                            {cfg.opciones.map((op) => (
                                                <button
                                                    key={op.v}
                                                    onClick={() => setQty(item, index, op.v)}
                                                    className="px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-100 dark:hover:bg-amber-900/30 active:scale-95 transition-all"
                                                >
                                                    {op.l} {cfg.sufijo}
                                                </button>
                                            ))}
                                            <span className="text-[10px] text-gray-400 ml-0.5">o escribe la cantidad exacta →</span>
                                        </div>
                                    );
                                })()}
                                {/* Detalle multilínea bajo el título (cotización de servicios). */}
                                {(vm.isQuotationRoute || item.esItemLibre || item.detalleAdicional) && (
                                    <DetalleAdicionalLinea
                                        value={item.detalleAdicional}
                                        esFiscal={['01', '03'].includes(String(vm.formValues?.tipoDoc || ''))}
                                        onChange={(texto) => vm.updateProductInvoice(index, { detalleAdicional: texto })}
                                    />
                                )}
                                {requiereSerie(item) && (
                                    <textarea
                                        value={item.numerosSerie || ''}
                                        onChange={(e) => {
                                            const raw = e.target.value;
                                            // Cada serie = una unidad. Al escribir/pegar series (por línea o
                                            // separadas por coma) la cantidad se ajusta automáticamente al
                                            // número de series ingresadas. Si el campo queda vacío, se respeta
                                            // la cantidad actual.
                                            const count = raw.split(/[\n,]+/).map((s: string) => s.trim()).filter(Boolean).length;
                                            if (count > 0) {
                                                vm.updateProductInvoice(index, { ...vm.calculateLineItem(item, count), numerosSerie: raw });
                                            } else {
                                                vm.updateProductInvoice(index, { numerosSerie: raw });
                                            }
                                        }}
                                        placeholder={`Series (${Number(item.cantidad || 0)}): una por línea o separadas por coma`}
                                        className="mt-2 w-full min-h-[42px] rounded-lg border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/10 dark:border-emerald-900/50 px-3 py-2 text-xs font-semibold text-gray-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-emerald-300"
                                    />
                                )}
                                {/* Cantidad — justo debajo de la descripción.
                                    En líneas de paquete el stepper opera en PACKS
                                    (±unidadesPorPaquete por dentro). */}
                                <div className="mt-2 flex w-fit items-center gap-2">
                                    <div className="flex items-center bg-gray-100 dark:bg-slate-800 rounded-lg p-1">
                                        <button
                                            onClick={() => {
                                                const paso = getPkgUnits(item);
                                                const cur = Number(item.cantidad);
                                                const next = Math.round((cur - paso) * 10000) / 10000;
                                                if (next <= 0) {
                                                    vm.handleDeleteProductByIndex(index);
                                                } else {
                                                    vm.updateProductInvoice(index, vm.calculateLineItem(item, next));
                                                }
                                            }}
                                            className="w-7 h-7 flex items-center justify-center bg-white dark:bg-slate-700 rounded shadow-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white active:scale-95 transition-transform"
                                        >
                                            <Icon icon="solar:minus-circle-linear" width={18} />
                                        </button>
                                        <QtyInput item={item} index={index} vm={vm} />
                                        <button
                                            onClick={() => {
                                                const paso = getPkgUnits(item);
                                                const newQty = Math.round((Number(item.cantidad) + paso) * 10000) / 10000;
                                                if (!esServicio(item) && item.stock !== undefined && item.stock < newQty) {
                                                    if (!vm.permitirVentaSinStock) {
                                                        useAlertStore.getState().alert(`Solo hay ${item.stock} disponibles de ${String(item.descripcion || 'este producto').toUpperCase()}`, "warning");
                                                        return;
                                                    }
                                                    if (vm.avisarSobreventa) useAlertStore.getState().alert(`Ojo: estás vendiendo por encima del stock (${item.stock} disponibles de ${String(item.descripcion || 'este producto').toUpperCase()})`, "warning");
                                                }
                                                vm.updateProductInvoice(index, vm.calculateLineItem(item, newQty));
                                            }}
                                            className="w-7 h-7 flex items-center justify-center bg-white dark:bg-slate-700 rounded shadow-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white active:scale-95 transition-transform"
                                        >
                                            <Icon icon="solar:add-circle-linear" width={18} />
                                        </button>
                                    </div>
                                    {getPkgUnits(item) > 1 && (
                                        <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 px-2 py-0.5 rounded-md whitespace-nowrap">
                                            pack{Number(item.cantidad) / getPkgUnits(item) !== 1 ? 's' : ''} · = {Number(item.cantidad)} unid.
                                        </span>
                                    )}
                                </div>
                            </div>{/* /descripción */}

                            {/* Precio + acciones (derecha de la fila 1) */}
                            <div className="flex flex-col items-end gap-1 shrink-0">
                                <p className="font-extrabold text-gray-900 dark:text-white text-sm whitespace-nowrap">{vm.monedaSimbolo} {Number(item.total).toFixed(2)}</p>
                                {item.monedaOriginal === 'USD' && Number(item.tipoCambio) > 1 && (
                                    <p className="text-[10px] font-medium text-blue-500 dark:text-blue-400 leading-tight text-right">
                                        ${Number(item.precioOriginalUSD).toFixed(2)} × {Number(item.tipoCambio).toFixed(3)}
                                    </p>
                                )}
                                <div className="flex items-center -mr-1">
                                    <button onClick={() => vm.setEditingIndex(index)} title="Editar línea" aria-label="Editar línea" className="text-gray-500 dark:text-white/60 hover:text-violet-600 dark:hover:text-violet-400 p-1.5 transition-colors">
                                        <Icon icon="solar:pen-new-square-linear" width={18} />
                                    </button>
                                    <button onClick={() => vm.handleDeleteProductByIndex(index)} title="Eliminar línea" aria-label="Eliminar línea" className="text-red-400 dark:text-red-500 hover:text-red-600 p-1.5 transition-colors">
                                        <Icon icon="hugeicons:delete-02" width={18} />
                                    </button>
                                </div>
                            </div>
                        </div>{/* /Fila 1 */}
                    </div>
                ))}
                </>
            )}
        </div>
    );
};
