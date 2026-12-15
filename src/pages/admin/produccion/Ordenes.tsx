import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import { useAuthStore } from '@/zustand/auth';
import { tieneModuloProduccion } from '@/utils/moduloProduccion';
import { etiquetaVariante, varianteQueFalta } from '@/features/admin/kardex/entradasSalidas/EntradasSalidasModel';
import Select from '@/components/Select';
import Modal from '@/components/Modal';
import TableActionMenu from '@/components/TableActionMenu';
import ModalConfirm from '@/components/ModalConfirm';
import DrawerHearth, {
  DRAWER_BTN,
  DRAWER_H3,
  DRAWER_INPUT,
  DRAWER_MONTO_STYLE,
  DRAWER_WELL,
  DrawerEstado,
  DrawerHeader,
} from '@/components/DrawerHearth';
import {
  COLUMNAS_TABLERO,
  ESTADOS_ORDEN,
  accionesOrden,
  alertaMerma,
  formatCantidad,
  formatSoles,
  materialesParaOrden,
  sugerirLote,
  type EstadoOrden,
  type RecetaListada,
} from './produccionModel';

type Orden = {
  id: number;
  loteProduccion: string;
  estado: EstadoOrden;
  cantidadObjetivo: number | string;
  cantidadProducida: number | string;
  mermaTotal: number | string;
  mermaValorizada?: number | string;
  creadoEn: string;
  fechaProgramada?: string | null;
  fechaFin?: string | null;
  receta?: { id: number; codigo?: string; nombre?: string; mermaObjetivoPorcentaje?: number | string } | null;
  productoFinal?: { id: number; codigo?: string; descripcion?: string; valoresAtributos?: unknown };
};

type OrdenDetalle = {
  id: number;
  loteProduccion: string;
  cantidadObjetivo: number | string;
  componentes: Array<{
    productoInsumoId: number;
    cantidadTeorica: number | string;
    mermaCantidad: number | string;
    unidad: string;
    productoInsumo?: { codigo?: string; descripcion?: string };
  }>;
};

type ResumenMaterial = {
  componenteId: number;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidadTeorica: number;
  cantidadConsumida: number;
  cantidadSobrante: number;
  mermaCantidad: number;
  costoUnitario?: number;
  mermaValorizada?: number;
};

type ComponenteEjecucion = {
  productoInsumoId: number;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidadTeorica: number;
  cantidadConsumida: number | '';
  mermaCantidad: number | '';
  observacion: string;
};

type MetodoSalidaLotes = 'LIFO' | 'FIFO' | 'FEFO';

const CARD = 'rounded-[20px] border border-[rgba(40,30,20,0.09)] bg-[#fffdfa] dark:border-white/10 dark:bg-slate-900';
const BTN_PRIMARIO = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#1d1915] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-black disabled:opacity-60 dark:bg-white dark:text-slate-900 sm:py-2.5';
const LABEL = 'mb-1.5 block text-[13px] font-semibold text-[#6b645c] dark:text-slate-400';

const METODOS: Array<{ id: MetodoSalidaLotes; titulo: string; texto: string }> = [
  { id: 'FIFO', titulo: 'Primero el más antiguo', texto: 'FIFO: sale primero el lote que entró antes.' },
  { id: 'FEFO', titulo: 'Primero el que vence antes', texto: 'FEFO: para insumos con fecha de vencimiento.' },
  { id: 'LIFO', titulo: 'Primero el más reciente', texto: 'LIFO: sale primero el último lote que entró.' },
];

const fechaCorta = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : '';

const hoyInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function ProduccionOrdenesPage() {
  const { auth } = useAuthStore();
  const alert = useAlertStore((state) => state.alert);
  const [searchParams, setSearchParams] = useSearchParams();
  const habilitado = useMemo(() => tieneModuloProduccion(auth), [auth]);

  const [loading, setLoading] = useState(true);
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [recetas, setRecetas] = useState<RecetaListada[]>([]);
  const [verAnuladas, setVerAnuladas] = useState(false);
  const [menu, setMenu] = useState<{ orden: Orden; anchor: HTMLElement } | null>(null);
  const [aAnular, setAAnular] = useState<Orden | null>(null);

  // Nueva orden
  const [nuevaOpen, setNuevaOpen] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [recetaId, setRecetaId] = useState<number | ''>('');
  const [varianteId, setVarianteId] = useState<number | ''>('');
  const [cantidad, setCantidad] = useState<number | ''>('');
  const [lote, setLote] = useState('');
  const [fechaProgramada, setFechaProgramada] = useState('');

  // Ajustes
  const [ajustesOpen, setAjustesOpen] = useState(false);
  const [metodo, setMetodo] = useState<MetodoSalidaLotes>('LIFO');
  const [guardandoMetodo, setGuardandoMetodo] = useState(false);
  const [historial, setHistorial] = useState<Array<{ id: number; detalle?: string; autorNombre: string; creadoEn: string }>>([]);

  // Finalizar
  const [finalizar, setFinalizar] = useState<OrdenDetalle | null>(null);
  const [guardandoFinalizar, setGuardandoFinalizar] = useState(false);
  const [producida, setProducida] = useState<number | ''>('');
  const [observaciones, setObservaciones] = useState('');
  const [fechaEjecucion, setFechaEjecucion] = useState('');
  const [componentesEjec, setComponentesEjec] = useState<ComponenteEjecucion[]>([]);

  // Resumen
  const [resumen, setResumen] = useState<{ orden: Orden; materiales: ResumenMaterial[]; mermaValorizada: number } | null>(null);

  const cargarOrdenes = async () => {
    try {
      const resp: any = await apiClient.get('/produccion/ordenes', { params: { limit: 200 } });
      if (resp?.data?.code === 1) setOrdenes(resp.data.data?.data || []);
      else alert(resp?.data?.message || 'No se pudo cargar las órdenes', 'error');
    } catch (error: any) {
      alert(error?.response?.data?.message || 'No se pudo cargar las órdenes', 'error');
    } finally {
      setLoading(false);
    }
  };

  const cargarRecetas = async () => {
    try {
      const resp: any = await apiClient.get('/produccion/recetas', { params: { activo: true } });
      if (resp?.data?.code === 1) setRecetas(resp.data.data || []);
    } catch {
      // sin recetas, el panel de nueva orden lo dice
    }
  };

  const cargarAjustes = async () => {
    try {
      const [conf, hist]: any[] = await Promise.all([
        apiClient.get('/produccion/config'),
        apiClient.get('/produccion/config/historial', { params: { limit: 6 } }),
      ]);
      const m = String(conf?.data?.data?.metodoSalidaLotes || 'LIFO').toUpperCase();
      setMetodo(m === 'FIFO' || m === 'FEFO' ? m : 'LIFO');
      if (hist?.data?.code === 1) setHistorial(hist.data.data || []);
    } catch {
      // se queda LIFO, igual que el backend
    }
  };

  useEffect(() => {
    if (!habilitado) return;
    void cargarOrdenes();
    void cargarRecetas();
  }, [habilitado]);

  const abrirNueva = (idReceta?: number) => {
    setRecetaId(idReceta ?? '');
    setVarianteId('');
    setCantidad('');
    setFechaProgramada('');
    setLote(sugerirLote(ordenes.map((o) => o.loteProduccion)));
    setNuevaOpen(true);
  };

  // "Producir con esta receta" desde Recetas llega con ?recetaId=
  useEffect(() => {
    const id = Number(searchParams.get('recetaId'));
    if (!id || loading || !recetas.length) return;
    abrirNueva(id);
    searchParams.delete('recetaId');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, loading, recetas.length]);

  const recetaElegida = recetas.find((r) => r.id === Number(recetaId));
  const variantes = recetaElegida?.productoFinal?.variantes ?? [];
  const materiales = useMemo(() => materialesParaOrden(recetaElegida, cantidad), [recetaElegida, cantidad]);
  const costoEstimado = materiales.reduce((acc, m) => acc + m.costo, 0);

  const crearOrden = async () => {
    if (!recetaElegida) return alert('Elige la receta a producir', 'warning');
    if (variantes.length > 0 && !varianteId) return alert('Elige la talla o el color que vas a producir', 'warning');
    if (!cantidad || Number(cantidad) <= 0) return alert('Indica cuánto vas a producir', 'warning');
    if (!lote.trim()) return alert('Ponle un número de lote', 'warning');
    try {
      setGuardando(true);
      const payload: Record<string, unknown> = {
        recetaId: recetaElegida.id,
        loteProduccion: lote.trim(),
        cantidadObjetivo: Number(cantidad),
      };
      if (varianteId) payload.productoFinalId = Number(varianteId);
      if (fechaProgramada) payload.fechaProgramada = `${fechaProgramada}T12:00:00`;
      const resp: any = await apiClient.post('/produccion/ordenes', payload);
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      alert('Orden creada', 'success');
      setNuevaOpen(false);
      await cargarOrdenes();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo crear la orden', 'error');
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (orden: Orden, estado: EstadoOrden) => {
    try {
      const resp: any = await apiClient.patch(`/produccion/ordenes/${orden.id}/estado`, { estado });
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      alert(`Orden ${orden.loteProduccion}: ${ESTADOS_ORDEN[estado].label.toLowerCase()}`, 'success');
      await cargarOrdenes();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo cambiar el estado', 'error');
    }
  };

  const abrirFinalizar = async (orden: Orden) => {
    try {
      const resp: any = await apiClient.get(`/produccion/ordenes/${orden.id}`);
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      const d = resp.data.data as OrdenDetalle;
      setProducida(Number(d.cantidadObjetivo) || '');
      setObservaciones('');
      setFechaEjecucion(hoyInput());
      setComponentesEjec(
        (d.componentes || []).map((c) => ({
          productoInsumoId: Number(c.productoInsumoId),
          codigo: c.productoInsumo?.codigo || `ID ${c.productoInsumoId}`,
          descripcion: c.productoInsumo?.descripcion || 'Sin descripción',
          unidad: c.unidad || 'UN',
          cantidadTeorica: Number(c.cantidadTeorica || 0),
          cantidadConsumida: Number(c.cantidadTeorica || 0),
          mermaCantidad: Number(c.mermaCantidad || 0),
          observacion: '',
        })),
      );
      setFinalizar(d);
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo abrir la orden', 'error');
    }
  };

  const mermaTotal = componentesEjec.reduce((acc, c) => acc + Number(c.mermaCantidad || 0), 0);

  const confirmarFinalizar = async () => {
    if (!finalizar) return;
    if (!producida || Number(producida) <= 0) return alert('Indica cuánto se produjo', 'warning');
    if (componentesEjec.some((c) => c.cantidadConsumida === '' || Number(c.cantidadConsumida) < 0 || Number(c.mermaCantidad || 0) < 0)) {
      return alert('Revisa lo usado y la merma: no pueden quedar vacíos ni ser negativos', 'warning');
    }
    try {
      setGuardandoFinalizar(true);
      // Hoy = ahora; otro día = mediodía de ese día (sin saltar de fecha por zona horaria).
      const ahora = !fechaEjecucion || fechaEjecucion === hoyInput()
        ? new Date().toISOString()
        : new Date(`${fechaEjecucion}T12:00:00`).toISOString();
      const resp: any = await apiClient.post(`/produccion/ordenes/${finalizar.id}/ejecutar`, {
        fechaInicio: ahora,
        fechaFin: ahora,
        cantidadProducida: Number(producida),
        mermaTotal,
        observaciones: observaciones || undefined,
        componentes: componentesEjec.map((c) => ({
          productoInsumoId: c.productoInsumoId,
          cantidadConsumida: Number(c.cantidadConsumida || 0),
          mermaCantidad: Number(c.mermaCantidad || 0),
          observacion: c.observacion || undefined,
        })),
      });
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      alert('Orden finalizada: insumos descontados y producto ingresado al stock', 'success');
      setFinalizar(null);
      await cargarOrdenes();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo finalizar la orden', 'error');
    } finally {
      setGuardandoFinalizar(false);
    }
  };

  const verResumen = async (orden: Orden) => {
    try {
      const resp: any = await apiClient.get(`/produccion/ordenes/${orden.id}/resumen-materiales`);
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      setResumen({
        orden,
        materiales: resp.data.data?.componentes || [],
        mermaValorizada: Number(resp.data.data?.totales?.mermaValorizada || 0),
      });
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo cargar el resumen', 'error');
    }
  };

  const guardarMetodo = async (nuevo: MetodoSalidaLotes) => {
    if (nuevo === metodo) return;
    try {
      setGuardandoMetodo(true);
      const resp: any = await apiClient.patch('/produccion/config', { metodoSalidaLotes: nuevo });
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      setMetodo(nuevo);
      alert('Ajuste guardado', 'success');
      await cargarAjustes();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo guardar el ajuste', 'error');
    } finally {
      setGuardandoMetodo(false);
    }
  };

  const nombreProducto = (p?: Orden['productoFinal']) => {
    const d = p?.descripcion || '-';
    const falta = varianteQueFalta(d, p?.valoresAtributos);
    return falta ? `${d} · ${falta}` : d;
  };

  const anuladas = ordenes.filter((o) => o.estado === 'ANULADA');

  if (!habilitado) {
    return (
      <div className="p-4 md:p-6">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
          Tu plan no incluye el módulo de Producción.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold text-[#1d1915] dark:text-white">Órdenes de producción</h1>
          <p className="text-sm text-[#6b645c] dark:text-slate-400">
            Planifica qué vas a fabricar. Al finalizar, se descuentan los insumos y entra el producto al stock.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { void cargarAjustes(); setAjustesOpen(true); }}
            className="inline-flex items-center gap-2 rounded-xl border border-[rgba(40,30,20,0.12)] px-4 py-3 text-sm font-bold text-[#1d1915] hover:bg-[#f7f3ed] dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-800 sm:py-2.5"
          >
            <Icon icon="solar:settings-linear" width={16} /> Ajustes
          </button>
          <button type="button" className={BTN_PRIMARIO} onClick={() => abrirNueva()}>
            <Icon icon="lucide:plus" width={16} /> Nueva orden
          </button>
        </div>
      </div>

      {loading ? (
        <div className={`${CARD} flex items-center justify-center gap-2 py-20 text-sm text-[#978f86]`}>
          <Icon icon="line-md:loading-twotone-loop" width={22} /> Cargando órdenes…
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            {COLUMNAS_TABLERO.map((col) => {
              const items = ordenes.filter((o) => col.estados.includes(o.estado));
              return (
                <section key={col.id} className="flex min-h-[200px] flex-col rounded-[20px] bg-[#f3eee6]/70 p-3 dark:bg-slate-800/40">
                  <header className="mb-3 px-1">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[15px] font-bold text-[#1d1915] dark:text-slate-100">{col.titulo}</h2>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[12px] font-bold text-[#6b645c] dark:bg-slate-900 dark:text-slate-300">{items.length}</span>
                    </div>
                    <p className="text-[12px] text-[#978f86]">{col.ayuda}</p>
                  </header>
                  <div className="flex flex-1 flex-col gap-2.5">
                    {items.length === 0 ? (
                      <div className="grid flex-1 place-items-center rounded-2xl border border-dashed border-[rgba(40,30,20,0.15)] p-6 text-center text-[13px] text-[#978f86] dark:border-white/10">
                        {col.id === 'planificadas' ? (
                          <button type="button" onClick={() => abrirNueva()} className="font-semibold text-[#1d1915] underline-offset-2 hover:underline dark:text-slate-200">
                            + Planificar una orden
                          </button>
                        ) : (
                          'Nada por aquí'
                        )}
                      </div>
                    ) : (
                      items.map((o) => (
                        <TarjetaOrden
                          key={o.id}
                          orden={o}
                          producto={nombreProducto(o.productoFinal)}
                          onIniciar={() => void cambiarEstado(o, 'EN_PROCESO')}
                          onFinalizar={() => void abrirFinalizar(o)}
                          onResumen={() => void verResumen(o)}
                          onMenu={(anchor) => setMenu({ orden: o, anchor })}
                        />
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {anuladas.length > 0 && (
            <div>
              <button type="button" onClick={() => setVerAnuladas((v) => !v)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#6b645c] hover:text-[#1d1915] dark:text-slate-400">
                <Icon icon={verAnuladas ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} width={14} />
                {verAnuladas ? 'Ocultar' : 'Ver'} anuladas ({anuladas.length})
              </button>
              {verAnuladas && (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {anuladas.map((o) => (
                    <TarjetaOrden
                      key={o.id}
                      orden={o}
                      producto={nombreProducto(o.productoFinal)}
                      onIniciar={() => undefined}
                      onFinalizar={() => undefined}
                      onResumen={() => void verResumen(o)}
                      onMenu={(anchor) => setMenu({ orden: o, anchor })}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <TableActionMenu isOpen={!!menu} anchorEl={menu?.anchor ?? null} onClose={() => setMenu(null)} className="min-w-[220px]">
        {menu && (() => {
          const a = accionesOrden(menu.orden.estado);
          const cerrar = () => setMenu(null);
          return (
            <>
              <MenuItem icon="solar:document-text-linear" label="Ver materiales" onClick={() => { void verResumen(menu.orden); cerrar(); }} />
              {a.volverAPlanificar && (
                <MenuItem
                  icon="solar:undo-left-linear"
                  label={menu.orden.estado === 'ANULADA' ? 'Reactivar' : 'Volver a por iniciar'}
                  onClick={() => { void cambiarEstado(menu.orden, 'PLANIFICADA'); cerrar(); }}
                />
              )}
              {a.anular && <MenuItem icon="solar:close-circle-linear" label="Anular" danger onClick={() => { setAAnular(menu.orden); cerrar(); }} />}
            </>
          );
        })()}
      </TableActionMenu>

      <ModalConfirm
        isOpenModal={!!aAnular}
        setIsOpenModal={(v) => { if (!v) setAAnular(null); }}
        confirmSubmit={() => { if (aAnular) void cambiarEstado(aAnular, 'ANULADA'); setAAnular(null); }}
        confirmText="Anular"
        title="Anular orden"
        information={`¿Anular la orden ${aAnular?.loteProduccion}? No se mueve stock; puedes reactivarla después.`}
      />

      {/* Nueva orden */}
      <DrawerHearth isOpen={nuevaOpen} onClose={() => setNuevaOpen(false)} label="Nueva orden" width={620} contentKey={nuevaOpen ? 'abierta' : null}>
        <div data-drawer-stagger className="space-y-6">
          <DrawerHeader icon="solar:play-circle-linear" tone="iris" title="Nueva orden" subtitle="Qué vas a fabricar y cuánto." />
          {recetas.length === 0 ? (
            <div className="rounded-2xl bg-[#f7f3ed] p-5 text-sm text-[#6b645c] dark:bg-slate-800/60 dark:text-slate-300">
              Para producir primero necesitas una receta: qué insumos lleva el producto.{' '}
              <Link to="/administrador/produccion/recetas" className="font-bold text-[#1d1915] underline dark:text-white">Crear una receta</Link>
            </div>
          ) : (
            <>
              <section className="space-y-4">
                <Select
                  label="Receta"
                  name="recetaId"
                  options={recetas.map((r) => ({ id: r.id, value: `${r.nombre} · ${r.productoFinal?.descripcion || ''} (${r.codigo})` }))}
                  onChange={(id: any) => { setRecetaId(id ? Number(id) : ''); setVarianteId(''); }}
                  value={recetaElegida ? `${recetaElegida.nombre} · ${recetaElegida.productoFinal?.descripcion || ''} (${recetaElegida.codigo})` : ''}
                  isSearch
                  withLabel
                  error={null}
                />
                {variantes.length > 0 && (
                  <Select
                    key={`var-${recetaId}`}
                    label="Talla / color a producir"
                    name="varianteId"
                    options={variantes.map((v) => ({ id: v.id, value: etiquetaVariante(v.valoresAtributos) || v.descripcion || `#${v.id}` }))}
                    onChange={(id: any) => setVarianteId(id ? Number(id) : '')}
                    withLabel
                    error={null}
                  />
                )}
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={LABEL}>Cantidad a producir{recetaElegida ? ` (${recetaElegida.unidadRendimiento})` : ''}</span>
                    <input type="number" min={0} className={`${DRAWER_INPUT} w-full`} value={cantidad} onChange={(e) => setCantidad(e.target.value === '' ? '' : Number(e.target.value))} />
                  </label>
                  <label className="block">
                    <span className={LABEL}>Para el día (opcional)</span>
                    <input type="date" min={hoyInput()} className={`${DRAWER_INPUT} w-full`} value={fechaProgramada} onChange={(e) => setFechaProgramada(e.target.value)} />
                  </label>
                </div>
                <label className="block">
                  <span className={LABEL}>N° de lote</span>
                  <input className={`${DRAWER_INPUT} w-full uppercase`} value={lote} onChange={(e) => setLote(e.target.value.toUpperCase())} />
                </label>
              </section>

              {recetaElegida && (
                <section>
                  <h3 className={DRAWER_H3}>Insumos que vas a usar</h3>
                  <ul className="divide-y divide-[rgba(40,30,20,0.07)] rounded-2xl border border-[rgba(40,30,20,0.09)] dark:divide-white/5 dark:border-white/10">
                    {materiales.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span className="min-w-0 truncate text-[#1d1915] dark:text-slate-100">{m.descripcion}</span>
                        <span className="shrink-0 font-bold text-[#1d1915] dark:text-slate-100">
                          {cantidad ? `${formatCantidad(m.necesario)} ${m.unidad}` : '—'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {!!cantidad && (
                    <div className={`${DRAWER_WELL} mt-3`}>
                      <span className="text-[13px] font-semibold text-[#6b645c] dark:text-slate-400">Costo estimado de insumos</span>
                      <span className="text-[22px] font-bold text-[#1d1915] dark:text-slate-100" style={DRAWER_MONTO_STYLE}>{formatSoles(costoEstimado)}</span>
                    </div>
                  )}
                </section>
              )}

              <div className="flex justify-end gap-2">
                <button type="button" className={DRAWER_BTN} onClick={() => setNuevaOpen(false)} disabled={guardando}>Cancelar</button>
                <button type="button" className={BTN_PRIMARIO} onClick={() => void crearOrden()} disabled={guardando}>
                  <Icon icon={guardando ? 'line-md:loading-twotone-loop' : 'lucide:check'} width={16} />
                  {guardando ? 'Creando…' : 'Crear orden'}
                </button>
              </div>
            </>
          )}
        </div>
      </DrawerHearth>

      {/* Finalizar */}
      <DrawerHearth isOpen={!!finalizar} onClose={() => { if (!guardandoFinalizar) setFinalizar(null); }} label="Finalizar orden" width={760} contentKey={finalizar?.id ?? null}>
        {finalizar && (
          <div data-drawer-stagger className="space-y-6">
            <DrawerHeader icon="solar:check-circle-linear" tone="spruce" title={`Finalizar ${finalizar.loteProduccion}`} subtitle="Anota cuánto salió y cuánto insumo se usó de verdad." />
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className={LABEL}>Fecha de producción</span>
                <input type="date" max={hoyInput()} className={`${DRAWER_INPUT} w-full`} value={fechaEjecucion} onChange={(e) => setFechaEjecucion(e.target.value)} />
              </label>
              <label className="block">
                <span className={LABEL}>Cantidad producida</span>
                <input type="number" min={0} className={`${DRAWER_INPUT} w-full`} value={producida} onChange={(e) => setProducida(e.target.value === '' ? '' : Number(e.target.value))} />
                <span className="mt-1 block text-[12px] text-[#978f86]">Planificado: {formatCantidad(finalizar.cantidadObjetivo)}</span>
              </label>
              <div className={`${DRAWER_WELL} col-span-2 sm:col-span-1`}>
                <span className="text-[13px] font-semibold text-[#6b645c] dark:text-slate-400">Merma total</span>
                <span className="text-[20px] font-bold text-[#1d1915] dark:text-slate-100">{formatCantidad(mermaTotal)}</span>
              </div>
            </section>
            <section>
              <h3 className={DRAWER_H3}>Insumos usados</h3>
              <div className="space-y-2">
                {componentesEjec.map((c, idx) => (
                  <div key={`${c.productoInsumoId}-${idx}`} className="rounded-2xl border border-[rgba(40,30,20,0.09)] p-3 dark:border-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-bold text-[#1d1915] dark:text-slate-100">{c.descripcion}</p>
                      <p className="shrink-0 text-[12px] text-[#978f86]">Receta: {formatCantidad(c.cantidadTeorica)} {c.unidad}</p>
                    </div>
                    <div className="mt-2 grid grid-cols-[1fr_1fr_2fr] gap-2">
                      <label className="block">
                        <span className="text-[11.5px] font-semibold text-[#978f86]">Usado ({c.unidad})</span>
                        <input type="number" min={0} className={`${DRAWER_INPUT} !h-10 w-full`} value={c.cantidadConsumida}
                          onChange={(e) => setComponentesEjec((p) => p.map((x, i) => (i === idx ? { ...x, cantidadConsumida: e.target.value === '' ? '' : Number(e.target.value) } : x)))} />
                      </label>
                      <label className="block">
                        <span className="text-[11.5px] font-semibold text-[#978f86]">Merma</span>
                        <input type="number" min={0} className={`${DRAWER_INPUT} !h-10 w-full`} value={c.mermaCantidad}
                          onChange={(e) => setComponentesEjec((p) => p.map((x, i) => (i === idx ? { ...x, mermaCantidad: e.target.value === '' ? '' : Number(e.target.value) } : x)))} />
                      </label>
                      <label className="block">
                        <span className="text-[11.5px] font-semibold text-[#978f86]">Nota</span>
                        <input className={`${DRAWER_INPUT} !h-10 w-full`} placeholder="Opcional" value={c.observacion}
                          onChange={(e) => setComponentesEjec((p) => p.map((x, i) => (i === idx ? { ...x, observacion: e.target.value } : x)))} />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <label className="block">
              <span className={LABEL}>Observaciones</span>
              <input className={`${DRAWER_INPUT} w-full`} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Opcional" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className={DRAWER_BTN} onClick={() => setFinalizar(null)} disabled={guardandoFinalizar}>Cancelar</button>
              <button type="button" className={BTN_PRIMARIO} onClick={() => void confirmarFinalizar()} disabled={guardandoFinalizar}>
                <Icon icon={guardandoFinalizar ? 'line-md:loading-twotone-loop' : 'lucide:check'} width={16} />
                {guardandoFinalizar ? 'Finalizando…' : 'Finalizar y mover stock'}
              </button>
            </div>
          </div>
        )}
      </DrawerHearth>

      {/* Materiales de una orden */}
      <DrawerHearth isOpen={!!resumen} onClose={() => setResumen(null)} label="Materiales de la orden" width={720} contentKey={resumen?.orden.id ?? null}>
        {resumen && (
          <div data-drawer-stagger className="space-y-6">
            <DrawerHeader
              icon="solar:document-text-linear"
              tone="iris"
              title={resumen.orden.loteProduccion}
              subtitle={<><DrawerEstado label={ESTADOS_ORDEN[resumen.orden.estado]?.label || resumen.orden.estado} tone={ESTADOS_ORDEN[resumen.orden.estado]?.tone || 'plain'} /> · {nombreProducto(resumen.orden.productoFinal)}</>}
            />
            {resumen.materiales.length === 0 ? (
              <p className="text-sm text-[#978f86]">Esta orden no tiene insumos registrados.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[rgba(40,30,20,0.09)] dark:border-white/10">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[12px] text-[#978f86]">
                      <th className="px-4 py-2 font-semibold">Insumo</th>
                      <th className="px-3 py-2 text-right font-semibold">Receta</th>
                      <th className="px-3 py-2 text-right font-semibold">Usado</th>
                      <th className="px-3 py-2 text-right font-semibold">Merma</th>
                      <th className="px-4 py-2 text-right font-semibold">Merma S/</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(40,30,20,0.07)] dark:divide-white/5">
                    {resumen.materiales.map((m) => (
                      <tr key={m.componenteId} className="text-[#1d1915] dark:text-slate-100">
                        <td className="px-4 py-2.5">{m.descripcion}</td>
                        <td className="px-3 py-2.5 text-right">{formatCantidad(m.cantidadTeorica)} {m.unidad}</td>
                        <td className="px-3 py-2.5 text-right">{formatCantidad(m.cantidadConsumida)} {m.unidad}</td>
                        <td className="px-3 py-2.5 text-right">{formatCantidad(m.mermaCantidad)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-rose-700 dark:text-rose-300">{formatSoles(m.mermaValorizada)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className={DRAWER_WELL}>
              <span className="text-[13px] font-semibold text-[#6b645c] dark:text-slate-400">Merma valorizada</span>
              <span className="text-[22px] font-bold text-rose-700 dark:text-rose-300" style={DRAWER_MONTO_STYLE}>{formatSoles(resumen.mermaValorizada)}</span>
            </div>
          </div>
        )}
      </DrawerHearth>

      {/* Ajustes */}
      <Modal isOpenModal={ajustesOpen} closeModal={() => setAjustesOpen(false)} title="Ajustes de producción" width="560px" height="auto">
        <div className="space-y-4 p-5">
          <div>
            <p className="text-sm font-bold text-[#1d1915] dark:text-slate-100">Si un insumo tiene lotes, ¿de cuál se descuenta?</p>
            <p className="text-[13px] text-[#6b645c] dark:text-slate-400">Se aplica al finalizar cada orden.</p>
          </div>
          <div className="space-y-2">
            {METODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={guardandoMetodo}
                onClick={() => void guardarMetodo(m.id)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors ${metodo === m.id ? 'border-[#1d1915] bg-[#f7f3ed] dark:border-white dark:bg-slate-800' : 'border-[rgba(40,30,20,0.12)] hover:bg-[#f7f3ed] dark:border-white/10 dark:hover:bg-slate-800'}`}
              >
                <Icon icon={metodo === m.id ? 'solar:check-circle-bold' : 'solar:record-linear'} width={20} className="mt-0.5 shrink-0 text-[#1d1915] dark:text-white" />
                <span>
                  <span className="block text-sm font-bold text-[#1d1915] dark:text-slate-100">{m.titulo}</span>
                  <span className="block text-[12.5px] text-[#6b645c] dark:text-slate-400">{m.texto}</span>
                </span>
              </button>
            ))}
          </div>
          {historial.length > 0 && (
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-[#6b645c] dark:text-slate-400">Últimos cambios</p>
              <ul className="space-y-1 text-[12.5px] text-[#6b645c] dark:text-slate-400">
                {historial.map((h) => (
                  <li key={h.id}>
                    {h.detalle || 'Cambio de ajuste'} — {h.autorNombre}, {new Date(h.creadoEn).toLocaleString('es-PE')}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

function TarjetaOrden({
  orden: o,
  producto,
  onIniciar,
  onFinalizar,
  onResumen,
  onMenu,
}: {
  orden: Orden;
  producto: string;
  onIniciar: () => void;
  onFinalizar: () => void;
  onResumen: () => void;
  onMenu: (anchor: HTMLElement) => void;
}) {
  const a = accionesOrden(o.estado);
  const estado = ESTADOS_ORDEN[o.estado] || { label: o.estado, tone: 'plain' as const };
  const merma = alertaMerma(o);
  const objetivo = Number(o.cantidadObjetivo || 0);
  const hecho = Number(o.cantidadProducida || 0);
  const fecha = o.estado === 'FINALIZADA' ? o.fechaFin : o.fechaProgramada;
  return (
    <article className={`${CARD} p-3.5 shadow-[0_1px_2px_rgba(40,30,20,0.04)]`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-bold text-[#1d1915] dark:text-slate-100">{producto}</p>
          <p className="truncate text-[12px] text-[#978f86]">
            {o.loteProduccion}
            {o.receta?.codigo ? ` · ${o.receta.codigo}` : ''}
            {fecha ? ` · ${fechaCorta(fecha)}` : ''}
          </p>
        </div>
        <button
          type="button"
          aria-label="Más acciones"
          onClick={(e) => onMenu(e.currentTarget)}
          className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#978f86] hover:bg-[#efe9df] hover:text-[#1d1915] dark:hover:bg-slate-700"
        >
          <Icon icon="solar:menu-dots-bold" width={16} />
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[13px]">
        <span className="font-bold">
          {o.estado === 'BORRADOR' || o.estado === 'ANULADA' ? <DrawerEstado label={estado.label} tone={estado.tone} /> : merma ? <DrawerEstado label={merma.label} tone={merma.tone} /> : null}
        </span>
        <span className="text-[#6b645c] dark:text-slate-400">
          {o.estado === 'FINALIZADA'
            ? <><b className="text-[#1d1915] dark:text-slate-100">{formatCantidad(hecho)}</b> de {formatCantidad(objetivo)}</>
            : <>Producir <b className="text-[#1d1915] dark:text-slate-100">{formatCantidad(objetivo)}</b></>}
        </span>
      </div>

      {(a.iniciar || a.finalizar || o.estado === 'FINALIZADA') && (
        <div className="mt-3 flex gap-2">
          {a.iniciar && (
            <button type="button" onClick={onIniciar} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#e8e6fb] text-[13px] font-bold text-[#4a41c4] hover:bg-[#dcd9f8] dark:bg-[#7a72e6]/20 dark:text-[#aaa4f5]">
              <Icon icon="solar:play-linear" width={15} /> Iniciar
            </button>
          )}
          {a.finalizar && (
            <button type="button" onClick={onFinalizar} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#dcf2ec] text-[13px] font-bold text-[#0a7a63] hover:bg-[#cdeee5] dark:bg-emerald-500/15 dark:text-emerald-300">
              <Icon icon="solar:check-circle-linear" width={15} /> Finalizar
            </button>
          )}
          {o.estado === 'FINALIZADA' && (
            <button type="button" onClick={onResumen} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[rgba(40,30,20,0.12)] text-[13px] font-bold text-[#1d1915] hover:bg-[#f7f3ed] dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-800">
              <Icon icon="solar:document-text-linear" width={15} /> Ver materiales
              {Number(o.mermaValorizada || 0) > 0 && <span className="font-semibold text-rose-600">· {formatSoles(o.mermaValorizada)}</span>}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium ${danger ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20' : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-700'}`}
    >
      <Icon icon={icon} width={18} /> {label}
    </button>
  );
}
