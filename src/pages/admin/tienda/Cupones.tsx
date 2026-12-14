import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import InputPro from '@/components/InputPro';
import { Calendar } from '@/components/Date';
import ModalConfirm from '@/components/ModalConfirm';
import { formatoSoles } from '@/utils/moneda';
import { aDiaMesAnio, aIso } from './combosFechas';
import {
  InventoryCard,
  InventoryEmptyState,
  InventoryHero,
  InventoryInfoPill,
  InventoryPage,
  InventorySearchBox,
  InventoryToolbar,
  InventoryToolbarButton,
} from '@/features/admin/kardex/shared/InventoryChrome';
import { useCuponesViewModel, type FiltroCupones } from '@/features/admin/tienda/useCuponesViewModel';
import {
  ETIQUETA_ESTADO,
  estadoCupon,
  resumenBeneficio,
  resumenCondiciones,
  type AlcanceCuponTienda,
  type EstadoCuponLista,
} from '@/features/admin/tienda/cuponesTienda';
import type { TipoCuponTienda } from '@/features/tiendaCupon/cuponTienda';

const FILTROS: Array<{ id: FiltroCupones; label: string }> = [
  { id: 'TODOS', label: 'Todos' },
  { id: 'ACTIVO', label: 'Activos' },
  { id: 'PROGRAMADO', label: 'Programados' },
  { id: 'VENCIDO', label: 'Vencidos' },
  { id: 'AGOTADO', label: 'Agotados' },
  { id: 'INACTIVO', label: 'Inactivos' },
];

const COLOR_ESTADO: Record<EstadoCuponLista, string> = {
  ACTIVO: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  PROGRAMADO: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400',
  VENCIDO: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  AGOTADO: 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  INACTIVO: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
};

const TIPOS: Array<{ id: TipoCuponTienda; label: string; icon: string }> = [
  { id: 'PORCENTAJE', label: 'Porcentaje', icon: 'solar:sale-linear' },
  { id: 'MONTO_FIJO', label: 'Monto fijo', icon: 'solar:wad-of-money-linear' },
  { id: 'ENVIO_GRATIS', label: 'Envío gratis', icon: 'solar:delivery-linear' },
];

const ALCANCES: Array<{ id: AlcanceCuponTienda; label: string }> = [
  { id: 'TODO', label: 'Toda la tienda' },
  { id: 'CATEGORIAS', label: 'Categorías' },
  { id: 'PRODUCTOS', label: 'Productos' },
];

const segmento = (activo: boolean) =>
  `inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all ${
    activo
      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
  }`;

function Error({ texto }: { texto?: string }) {
  return texto ? <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{texto}</p> : null;
}

function Interruptor({ id, activo, onChange, titulo, detalle, bg }: { id: string; activo: boolean; onChange: (v: boolean) => void; titulo: string; detalle: string; bg: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-100 px-4 py-3 dark:border-slate-800">
      <span>
        <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200">{titulo}</span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{detalle}</span>
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" id={id} checked={activo} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className={`h-6 w-11 rounded-full transition-colors ${activo ? bg : 'bg-slate-200 dark:bg-slate-700'}`} />
        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${activo ? 'translate-x-5' : ''}`} />
      </span>
    </label>
  );
}

export default function CuponesTienda() {
  const vm = useCuponesViewModel();
  const { t, form, errores } = vm;
  const [busquedaProducto, setBusquedaProducto] = useState('');

  // Búsqueda de productos del alcance, con una pausa para no consultar en cada tecla.
  const { buscarProductos } = vm;
  const alcanceProductos = vm.modalAbierto && form.alcance === 'PRODUCTOS';
  useEffect(() => {
    if (!alcanceProductos) return;
    const id = setTimeout(() => void buscarProductos(busquedaProducto), 300);
    return () => clearTimeout(id);
  }, [busquedaProducto, alcanceProductos, buscarProductos]);

  if (vm.cargando && !vm.cupones.length) {
    return <div className="flex h-64 items-center justify-center"><Icon icon="eos-icons:loading" className="h-12 w-12 text-gray-400" /></div>;
  }

  const activos = vm.cupones.filter((c) => estadoCupon(c) === 'ACTIVO').length;

  return (
    <InventoryPage>
      <InventoryHero
        icon="solar:ticket-sale-bold-duotone"
        title="Cupones"
        subtitle="Códigos de descuento que tus clientes canjean en el checkout de la tienda. El descuento se refleja en el pedido y en su comprobante."
        badge="Tienda"
        actions={
          <>
            <InventoryToolbarButton icon="solar:refresh-linear" label="Actualizar" onClick={() => void vm.recargar()} />
            <InventoryToolbarButton icon="solar:add-circle-bold" label="Nuevo cupón" onClick={vm.abrirNuevo} tone="primary" />
          </>
        }
      />

      <InventoryCard>
        <InventoryToolbar>
          <div className="flex flex-wrap items-center gap-3">
            <InventoryInfoPill icon="solar:ticket-linear" label={`${activos} activo${activos === 1 ? '' : 's'} de ${vm.cupones.length}`} />
            <div className="flex flex-wrap gap-2">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => vm.setFiltro(f.id)}
                  className={`inline-flex h-10 items-center rounded-2xl border px-3.5 text-sm font-black transition-all ${
                    vm.filtro === f.id
                      ? 'border-[#d5d0ff] bg-[#f3f1ff] text-[#6A5AF9] dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <InventorySearchBox value={vm.busqueda} onChange={vm.setBusqueda} placeholder="Buscar por código o descripción..." className="w-full sm:max-w-sm" />
        </InventoryToolbar>

        <div className="p-5">
          {vm.filtrados.length === 0 ? (
            <InventoryEmptyState
              icon="solar:ticket-sale-bold-duotone"
              title={vm.cupones.length === 0 ? 'Aún no tienes cupones' : 'No hay cupones con esos filtros'}
              subtitle={vm.cupones.length === 0 ? 'Crea un código como BIENVENIDA10 y compártelo con tus clientes: lo escriben al confirmar su pedido.' : 'Prueba con otro estado o término de búsqueda.'}
            />
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {vm.filtrados.map((c) => {
                const estado = estadoCupon(c);
                const condiciones = resumenCondiciones(c);
                return (
                  <div key={c.id} className="flex flex-col gap-4 bg-white p-4 transition-colors hover:bg-slate-50/60 dark:bg-slate-900/40 dark:hover:bg-slate-900 md:flex-row md:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${t.soft}`}>
                        <Icon icon={c.tipo === 'ENVIO_GRATIS' ? 'solar:delivery-bold-duotone' : 'solar:ticket-sale-bold-duotone'} width={22} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg border border-dashed border-slate-300 px-2 py-0.5 font-mono text-sm font-bold tracking-wider text-slate-900 dark:border-slate-600 dark:text-white">{c.codigo}</span>
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wide ${COLOR_ESTADO[estado]}`}>{ETIQUETA_ESTADO[estado]}</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-700 dark:text-slate-200">{resumenBeneficio(c)}</p>
                        {(c.descripcion || condiciones.length > 0) && (
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {[c.descripcion, ...condiciones].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid shrink-0 grid-cols-2 gap-4 text-sm md:w-64">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Usos</p>
                        <p className="font-bold tabular-nums text-slate-900 dark:text-white">
                          {c.usos}{c.usosMaximos != null ? <span className="font-medium text-slate-400"> / {c.usosMaximos}</span> : ''}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Descontado</p>
                        <p className="font-bold tabular-nums text-slate-900 dark:text-white">{formatoSoles(c.descuentoOtorgado)}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void vm.alternarActivo(c)}
                        className={`rounded-2xl px-3.5 py-2 text-sm font-bold transition-all ${c.activo ? 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300' : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/50 dark:bg-emerald-900/30 dark:text-emerald-400'}`}
                      >
                        {c.activo ? 'Desactivar' : 'Activar'}
                      </button>
                      <button type="button" onClick={() => vm.abrirEditar(c)} aria-label={`Editar ${c.codigo}`} className={`rounded-2xl p-2.5 transition-all hover:-translate-y-0.5 ${t.soft}`}>
                        <Icon icon="solar:pen-bold" width={18} />
                      </button>
                      <button type="button" onClick={() => vm.setPorEliminar(c)} aria-label={`Eliminar ${c.codigo}`} className="rounded-2xl border border-red-200 bg-red-50 p-2.5 text-red-600 transition-all hover:-translate-y-0.5 hover:bg-red-100 dark:border-red-800/50 dark:bg-red-900/30 dark:text-red-400">
                        <Icon icon="solar:trash-bin-trash-bold" width={18} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </InventoryCard>

      {vm.modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={vm.cerrarModal}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-cupon"
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-[0_32px_80px_-24px_rgba(15,23,42,0.45)] dark:border-slate-800 dark:bg-[#0f1523]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div className="flex min-w-0 items-center gap-3">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${t.bg} text-white shadow-lg`}>
                  <Icon icon="solar:ticket-sale-bold-duotone" width={22} />
                </div>
                <div className="min-w-0">
                  <h2 id="titulo-cupon" className="truncate text-lg font-bold text-slate-900 dark:text-white">{vm.editando ? `Editar ${vm.editando.codigo}` : 'Nuevo cupón'}</h2>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">Un cupón por pedido. El descuento lo calcula el sistema al confirmar.</p>
                </div>
              </div>
              <button onClick={vm.cerrarModal} className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Cerrar"><Icon icon="mdi:close" width={22} /></button>
            </div>

            <div className="grid flex-1 overflow-y-auto lg:grid-cols-2">
              {/* Qué descuenta */}
              <div className="space-y-5 border-slate-100 p-6 dark:border-slate-800 lg:border-r">
                <div>
                  <InputPro name="codigo" isLabel label="Código *" value={form.codigo} uppercase maxLength={30} onChange={(e) => vm.actualizar('codigo', e.target.value.toUpperCase().replace(/\s+/g, ''))} placeholder="Ej: BIENVENIDA10" />
                  <Error texto={errores.codigo} />
                </div>
                <InputPro name="descripcion" isLabel label="Descripción (solo para ti)" value={form.descripcion} maxLength={200} onChange={(e) => vm.actualizar('descripcion', e.target.value)} placeholder="Ej: Campaña de Instagram de diciembre" />

                <div>
                  <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Tipo de descuento</p>
                  <div className="flex gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/70">
                    {TIPOS.map((tipo) => (
                      <button key={tipo.id} type="button" onClick={() => vm.actualizar('tipo', tipo.id)} className={segmento(form.tipo === tipo.id)} aria-pressed={form.tipo === tipo.id}>
                        <Icon icon={tipo.icon} width={16} />{tipo.label}
                      </button>
                    ))}
                  </div>
                </div>

                {form.tipo !== 'ENVIO_GRATIS' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <InputPro name="valor" type="number" isLabel label={form.tipo === 'PORCENTAJE' ? 'Porcentaje (%) *' : 'Monto (S/) *'} value={form.valor} min={0} step="0.01" onChange={(e) => vm.actualizar('valor', e.target.value)} placeholder={form.tipo === 'PORCENTAJE' ? '10' : '15.00'} />
                      <Error texto={errores.valor} />
                    </div>
                    {form.tipo === 'PORCENTAJE' && (
                      <div>
                        <InputPro name="descuentoMaximo" type="number" isLabel label="Tope (S/, opcional)" value={form.descuentoMaximo} min={0} step="0.01" onChange={(e) => vm.actualizar('descuentoMaximo', e.target.value)} placeholder="Sin tope" />
                        <Error texto={errores.descuentoMaximo} />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="rounded-2xl bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:bg-sky-900/20 dark:text-sky-300">
                    El cliente no paga el delivery. No aplica a pedidos de recojo ni si coordinas el envío aparte.
                  </p>
                )}

                <div>
                  <InputPro name="montoMinimo" type="number" isLabel label="Compra mínima (S/, opcional)" value={form.montoMinimo} min={0} step="0.01" onChange={(e) => vm.actualizar('montoMinimo', e.target.value)} placeholder="Sin mínimo" />
                  <Error texto={errores.montoMinimo} />
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Aplica a</p>
                  <div className="flex gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/70">
                    {ALCANCES.map((a) => (
                      <button key={a.id} type="button" onClick={() => vm.actualizar('alcance', a.id)} className={segmento(form.alcance === a.id)} aria-pressed={form.alcance === a.id}>
                        {a.label}
                      </button>
                    ))}
                  </div>

                  {form.alcance === 'CATEGORIAS' && (
                    <div className="mt-3">
                      <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto rounded-2xl border border-slate-100 p-3 dark:border-slate-800">
                        {vm.categorias.length === 0 && <p className="text-xs text-slate-400">Cargando categorías…</p>}
                        {vm.categorias.map((c) => {
                          const elegida = form.categoriaIds.includes(c.id);
                          return (
                            <button key={c.id} type="button" onClick={() => vm.alternarId('categoriaIds', c.id)} aria-pressed={elegida} className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${elegida ? `${t.soft} border-transparent` : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'}`}>
                              {elegida && <Icon icon="mdi:check" className="-ml-0.5 mr-1 inline h-3.5 w-3.5" />}
                              {c.nombre}{c.detalle ? <span className="font-normal opacity-70"> {c.detalle}</span> : null}
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-1 text-xs text-slate-400">Incluye sus subcategorías. El descuento se calcula solo sobre esos productos.</p>
                      <Error texto={errores.categoriaIds} />
                    </div>
                  )}

                  {form.alcance === 'PRODUCTOS' && (
                    <div className="mt-3 space-y-2">
                      {form.productoIds.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {form.productoIds.map((id) => (
                            <span key={id} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${t.soft}`}>
                              {vm.nombreProducto(id)}
                              <button type="button" onClick={() => vm.alternarId('productoIds', id)} aria-label="Quitar producto"><Icon icon="mdi:close" width={14} /></button>
                            </span>
                          ))}
                        </div>
                      )}
                      <input
                        type="search"
                        value={busquedaProducto}
                        onChange={(e) => setBusquedaProducto(e.target.value)}
                        placeholder="Buscar producto por nombre o código..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <div className="max-h-44 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                        {vm.productos.map((p) => {
                          const elegido = form.productoIds.includes(p.id);
                          return (
                            <label key={p.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60">
                              <input type="checkbox" checked={elegido} onChange={() => vm.alternarId('productoIds', p.id)} className="rounded border-slate-300" />
                              <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">{p.nombre}</span>
                              {p.detalle && <span className="shrink-0 text-xs text-slate-400">{p.detalle}</span>}
                            </label>
                          );
                        })}
                        {vm.productos.length === 0 && <p className="px-3 py-3 text-xs text-slate-400">Sin resultados</p>}
                      </div>
                      <p className="text-xs text-slate-400">Las tallas y colores de un producto cuentan como el producto.</p>
                      <Error texto={errores.productoIds} />
                    </div>
                  )}
                </div>
              </div>

              {/* Cuándo y cuántas veces */}
              <div className="space-y-5 bg-slate-50/60 p-6 dark:bg-slate-900/30">
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative z-20">
                    <Calendar text="Desde (opcional)" value={aDiaMesAnio(form.fechaInicio)} onChange={(fecha: string) => vm.actualizar('fechaInicio', aIso(fecha))} />
                    <Error texto={errores.fechaInicio} />
                  </div>
                  <div className="relative z-20">
                    <Calendar text="Hasta (opcional)" value={aDiaMesAnio(form.fechaFin)} onChange={(fecha: string) => vm.actualizar('fechaFin', aIso(fecha))} right />
                    <Error texto={errores.fechaFin} />
                  </div>
                </div>
                <p className="-mt-3 text-xs text-slate-400">Hora de Lima: vale desde las 00:00 del primer día hasta las 23:59 del último.</p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <InputPro name="usosMaximos" type="number" isLabel label="Usos en total" value={form.usosMaximos} min={1} step="1" onChange={(e) => vm.actualizar('usosMaximos', e.target.value)} placeholder="Sin límite" />
                    <Error texto={errores.usosMaximos} />
                  </div>
                  <div>
                    <InputPro name="usosPorCliente" type="number" isLabel label="Usos por cliente" value={form.usosPorCliente} min={1} step="1" onChange={(e) => vm.actualizar('usosPorCliente', e.target.value)} placeholder="Sin límite" />
                    <Error texto={errores.usosPorCliente} />
                  </div>
                </div>
                <p className="-mt-3 text-xs text-slate-400">Al cliente se le reconoce por su celular (y su documento si lo dejó). Un pedido cancelado devuelve su uso.</p>

                <Interruptor id="primeraCompra" activo={form.soloPrimeraCompra} onChange={(v) => vm.actualizar('soloPrimeraCompra', v)} titulo="Solo primera compra" detalle="Para quien nunca te pidió por la tienda" bg={t.bg} />
                <Interruptor id="cuponActivo" activo={form.activo} onChange={(v) => vm.actualizar('activo', v)} titulo="Cupón activo" detalle="Apagado, nadie puede canjearlo" bg={t.bg} />

                {vm.editando && vm.editando.usos > 0 && (
                  <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                    <Icon icon="solar:info-circle-bold" width={16} className="mt-0.5 shrink-0" />
                    Ya se usó {vm.editando.usos} {vm.editando.usos === 1 ? 'vez' : 'veces'}. Los cambios valen para los próximos pedidos; los anteriores conservan su descuento.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4 dark:border-slate-800">
              <button type="button" onClick={vm.cerrarModal} disabled={vm.guardando} className="rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800">
                Cancelar
              </button>
              <button type="button" onClick={() => void vm.guardar()} disabled={vm.guardando} className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold text-white shadow-lg transition-all disabled:opacity-60 ${t.bg} ${t.hover}`}>
                {vm.guardando && <Icon icon="line-md:loading-loop" width={18} />}
                {vm.editando ? 'Guardar cambios' : 'Crear cupón'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalConfirm
        isOpenModal={!!vm.porEliminar}
        setIsOpenModal={(v) => { if (!v) vm.setPorEliminar(null); }}
        confirmSubmit={() => void vm.confirmarEliminar()}
        title="Eliminar cupón"
        information={vm.porEliminar ? `¿Eliminar el cupón ${vm.porEliminar.codigo}? Si ya se usó en pedidos no se puede borrar: desactívalo.` : ''}
        confirmText="Eliminar"
      />
    </InventoryPage>
  );
}
