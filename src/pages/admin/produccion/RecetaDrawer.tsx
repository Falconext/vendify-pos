import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import Select from '@/components/Select';
import DrawerHearth, {
  DRAWER_BTN,
  DRAWER_H3,
  DRAWER_INPUT,
  DRAWER_MONTO_STYLE,
  DRAWER_WELL,
  DrawerCargando,
  DrawerEstado,
  DrawerHeader,
} from '@/components/DrawerHearth';
import {
  costearInsumos,
  formatSoles,
  tonoMargen,
  unidadCorta,
  type InsumoForm,
  type ProductoBuscado,
} from './produccionModel';

type Props = {
  isOpen: boolean;
  /** null = receta nueva. */
  recetaId: number | null;
  codigoSugerido: string;
  onClose: () => void;
  onGuardada: () => void;
};

let filaSeq = 0;
const nuevaFila = (): InsumoForm => ({
  key: `f${++filaSeq}`,
  productoInsumoId: '',
  etiqueta: '',
  cantidadBase: '',
  unidadBase: 'UN',
  costoUnitario: 0,
});

const etiquetaProducto = (p: ProductoBuscado) =>
  [p.codigo, p.descripcion || 'Sin descripción'].filter(Boolean).join(' · ');

const LABEL = 'mb-1.5 block text-[13px] font-semibold text-[#6b645c] dark:text-slate-400';

export default function RecetaDrawer({ isOpen, recetaId, codigoSugerido, onClose, onGuardada }: Props) {
  const alert = useAlertStore((s) => s.alert);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [opciones, setOpciones] = useState<ProductoBuscado[]>([]);

  const [productoFinal, setProductoFinal] = useState<{ id: number; etiqueta: string; precio: number } | null>(null);
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [rinde, setRinde] = useState<number | ''>(1);
  const [unidadRinde, setUnidadRinde] = useState('UN');
  const [mermaObjetivo, setMermaObjetivo] = useState<number | ''>('');
  const [insumos, setInsumos] = useState<InsumoForm[]>([nuevaFila()]);

  const buscar = async (search = '', callback?: () => void) => {
    try {
      const resp: any = await apiClient.get('/productos', {
        params: { search, page: 1, limit: 20, incluirVariantes: true },
      });
      if (resp?.data?.code === 1) setOpciones(resp.data.data?.productos || []);
    } catch {
      // la búsqueda vacía basta como aviso
    } finally {
      callback?.();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void buscar();
    if (!recetaId) {
      setProductoFinal(null);
      setNombre('');
      setCodigo(codigoSugerido);
      setRinde(1);
      setUnidadRinde('UN');
      setMermaObjetivo('');
      setInsumos([nuevaFila()]);
      return;
    }
    (async () => {
      try {
        setCargando(true);
        const resp: any = await apiClient.get(`/produccion/recetas/${recetaId}`);
        const r = resp?.data?.data;
        if (resp?.data?.code !== 1 || !r) throw new Error(resp?.data?.message);
        setProductoFinal({
          id: r.productoFinal?.id ?? r.productoFinalId,
          etiqueta: etiquetaProducto(r.productoFinal || {}),
          precio: Number(r.productoFinal?.precioUnitario || 0),
        });
        setNombre(r.nombre || '');
        setCodigo(r.codigo || '');
        setRinde(Number(r.rendimientoObjetivo) || 1);
        setUnidadRinde(r.unidadRendimiento || 'UN');
        setMermaObjetivo(Number(r.mermaObjetivoPorcentaje) || '');
        setInsumos(
          (r.componentes || []).map((c: any) => ({
            key: `f${++filaSeq}`,
            productoInsumoId: c.productoInsumoId,
            etiqueta: etiquetaProducto(c.productoInsumo || {}),
            cantidadBase: Number(c.cantidadBase),
            unidadBase: c.unidadBase || 'UN',
            costoUnitario: Number(c.productoInsumo?.costoPromedio || 0),
          })),
        );
      } catch (error: any) {
        alert(error?.response?.data?.message || error?.message || 'No se pudo abrir la receta', 'error');
        onClose();
      } finally {
        setCargando(false);
      }
    })();
  }, [isOpen, recetaId]);

  const opcionesSelect = useMemo(
    () => opciones.map((p) => ({ id: p.id, value: etiquetaProducto(p), imagenUrl: p.imagenUrl })),
    [opciones],
  );

  const elegirProductoFinal = (id: any) => {
    const p = opciones.find((o) => o.id === Number(id));
    if (!p) return;
    setProductoFinal({ id: p.id, etiqueta: etiquetaProducto(p), precio: Number(p.precioUnitario || 0) });
    setUnidadRinde(unidadCorta(p.unidadMedida?.codigo));
    if (!nombre.trim()) setNombre(p.descripcion || '');
  };

  const elegirInsumo = (key: string) => (id: any) => {
    const p = opciones.find((o) => o.id === Number(id));
    if (!p) return;
    setInsumos((prev) =>
      prev.map((f) =>
        f.key === key
          ? {
              ...f,
              productoInsumoId: p.id,
              etiqueta: etiquetaProducto(p),
              unidadBase: unidadCorta(p.unidadMedida?.codigo),
              costoUnitario: Number(p.costoPromedio || 0),
            }
          : f,
      ),
    );
  };

  const editarFila = (key: string, cambios: Partial<InsumoForm>) =>
    setInsumos((prev) => prev.map((f) => (f.key === key ? { ...f, ...cambios } : f)));

  const costeo = useMemo(
    () => costearInsumos(insumos, rinde, productoFinal?.precio),
    [insumos, rinde, productoFinal],
  );

  const repetidos = useMemo(() => {
    const vistos = new Map<number, number>();
    insumos.forEach((f) => f.productoInsumoId && vistos.set(Number(f.productoInsumoId), (vistos.get(Number(f.productoInsumoId)) || 0) + 1));
    return new Set([...vistos].filter(([, n]) => n > 1).map(([id]) => id));
  }, [insumos]);

  const errorFila = (f: InsumoForm) => {
    if (!f.productoInsumoId) return null;
    if (productoFinal && Number(f.productoInsumoId) === productoFinal.id) return 'Es el mismo producto final';
    if (repetidos.has(Number(f.productoInsumoId))) return 'Insumo repetido';
    return null;
  };

  const guardar = async () => {
    const filas = insumos.filter((f) => f.productoInsumoId);
    if (!productoFinal) return alert('Elige qué producto vas a fabricar', 'warning');
    if (!nombre.trim() || !codigo.trim()) return alert('Completa el nombre y el código', 'warning');
    if (!rinde || Number(rinde) <= 0) return alert('Indica cuánto rinde la receta', 'warning');
    if (!filas.length) return alert('Agrega al menos un insumo', 'warning');
    if (filas.some((f) => !f.cantidadBase || Number(f.cantidadBase) <= 0)) return alert('Cada insumo necesita una cantidad mayor a 0', 'warning');
    if (filas.some(errorFila)) return alert('Revisa los insumos marcados en rojo', 'warning');

    const payload = {
      productoFinalId: productoFinal.id,
      codigo: codigo.trim(),
      nombre: nombre.trim(),
      rendimientoObjetivo: Number(rinde),
      unidadRendimiento: unidadRinde.trim().toUpperCase() || 'UN',
      mermaObjetivoPorcentaje: Number(mermaObjetivo || 0),
      componentes: filas.map((f, idx) => ({
        productoInsumoId: Number(f.productoInsumoId),
        cantidadBase: Number(f.cantidadBase),
        unidadBase: f.unidadBase.trim().toUpperCase() || 'UN',
        orden: idx + 1,
      })),
    };
    try {
      setGuardando(true);
      const resp: any = recetaId
        ? await apiClient.patch(`/produccion/recetas/${recetaId}`, payload)
        : await apiClient.post('/produccion/recetas', payload);
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      alert(recetaId ? 'Receta actualizada' : 'Receta creada', 'success');
      onGuardada();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo guardar la receta', 'error');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <DrawerHearth isOpen={isOpen} onClose={onClose} label={recetaId ? 'Editar receta' : 'Nueva receta'} width={720} contentKey={cargando ? 'cargando' : recetaId ?? 'nueva'}>
      {cargando ? (
        <DrawerCargando texto="Abriendo receta…" />
      ) : (
        <div data-drawer-stagger className="space-y-6">
          <DrawerHeader
            icon="solar:document-add-linear"
            tone="saffron"
            title={recetaId ? 'Editar receta' : 'Nueva receta'}
            subtitle="Qué insumos lleva y cuánto rinde. El costo se calcula solo."
          />

          <section className="space-y-4">
            <div>
              <Select
                label="¿Qué producto vas a fabricar?"
                name="productoFinal"
                options={opcionesSelect}
                onChange={elegirProductoFinal}
                isSearch
                handleGetData={(q, cb) => void buscar(q, cb)}
                value={productoFinal?.etiqueta || ''}
                placeholder="Busca por nombre o código"
                withLabel
                error={null}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
              <label className="block">
                <span className={LABEL}>Nombre de la receta</span>
                <input className={`${DRAWER_INPUT} w-full`} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Escalera de 6 pasos" />
              </label>
              <label className="block">
                <span className={LABEL}>Código</span>
                <input className={`${DRAWER_INPUT} w-full uppercase`} value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className={LABEL}>Con esto se hacen</span>
                <input type="number" min={0} className={`${DRAWER_INPUT} w-full`} value={rinde} onChange={(e) => setRinde(e.target.value === '' ? '' : Number(e.target.value))} />
              </label>
              <label className="block">
                <span className={LABEL}>Unidad</span>
                <input className={`${DRAWER_INPUT} w-full uppercase`} value={unidadRinde} onChange={(e) => setUnidadRinde(e.target.value.toUpperCase())} />
              </label>
              <label className="block">
                <span className={LABEL}>Merma esperada %</span>
                <input type="number" min={0} className={`${DRAWER_INPUT} w-full`} value={mermaObjetivo} placeholder="0" onChange={(e) => setMermaObjetivo(e.target.value === '' ? '' : Number(e.target.value))} />
              </label>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className={`${DRAWER_H3} !mb-0`}>Insumos</h3>
              <button type="button" className={DRAWER_BTN} onClick={() => setInsumos((p) => [...p, nuevaFila()])}>
                <Icon icon="lucide:plus" width={16} /> Agregar insumo
              </button>
            </div>
            <div className="space-y-3">
              {insumos.map((f, idx) => {
                const error = errorFila(f);
                const subtotal = Number(f.cantidadBase || 0) * f.costoUnitario;
                return (
                  <div
                    key={f.key}
                    className={`rounded-2xl border p-3 ${error ? 'border-rose-300 bg-rose-50/60 dark:border-rose-500/40 dark:bg-rose-500/5' : 'border-[rgba(40,30,20,0.09)] dark:border-white/10'}`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-3 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#f3eee6] text-[12px] font-bold text-[#6b645c] dark:bg-slate-800 dark:text-slate-300">{idx + 1}</span>
                      <div className="min-w-0 flex-1">
                        <Select
                          label=""
                          name={`insumo-${f.key}`}
                          options={opcionesSelect}
                          onChange={elegirInsumo(f.key)}
                          isSearch
                          handleGetData={(q, cb) => void buscar(q, cb)}
                          value={f.etiqueta}
                          placeholder="Busca el insumo"
                          error={null}
                        />
                      </div>
                      {insumos.length > 1 && (
                        <button
                          type="button"
                          aria-label="Quitar insumo"
                          onClick={() => setInsumos((p) => p.filter((x) => x.key !== f.key))}
                          className="mt-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#978f86] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                        >
                          <Icon icon="solar:trash-bin-minimalistic-linear" width={18} />
                        </button>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 pl-8">
                      <input
                        type="number"
                        min={0}
                        aria-label="Cantidad"
                        placeholder="Cantidad"
                        className={`${DRAWER_INPUT} !h-10 w-28 !flex-none`}
                        value={f.cantidadBase}
                        onChange={(e) => editarFila(f.key, { cantidadBase: e.target.value === '' ? '' : Number(e.target.value) })}
                      />
                      <input
                        aria-label="Unidad"
                        className={`${DRAWER_INPUT} !h-10 w-20 !flex-none uppercase`}
                        value={f.unidadBase}
                        onChange={(e) => editarFila(f.key, { unidadBase: e.target.value.toUpperCase() })}
                      />
                      <span className="text-[13px] text-[#6b645c] dark:text-slate-400">
                        {f.productoInsumoId
                          ? f.costoUnitario > 0
                            ? `× ${formatSoles(f.costoUnitario)} = `
                            : 'sin costo registrado'
                          : ''}
                      </span>
                      {f.productoInsumoId && f.costoUnitario > 0 ? (
                        <span className="text-[14px] font-bold text-[#1d1915] dark:text-slate-100">{formatSoles(subtotal)}</span>
                      ) : null}
                      {error && <span className="ml-auto text-[12px] font-semibold text-rose-600">{error}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <div className={DRAWER_WELL}>
              <div>
                <p className="text-[13px] font-semibold text-[#6b645c] dark:text-slate-400">Te cuesta hacer 1 {unidadRinde || 'UN'}</p>
                <p className="text-[28px] font-bold leading-tight text-[#1d1915] dark:text-slate-100" style={DRAWER_MONTO_STYLE}>
                  {formatSoles(costeo.costoPorUnidad)}
                </p>
                <p className="text-[12px] text-[#978f86]">Insumos de la receta completa: {formatSoles(costeo.costoTotal)}</p>
              </div>
              <div className="text-right">
                <p className="text-[13px] font-semibold text-[#6b645c] dark:text-slate-400">Lo vendes a</p>
                <p className="text-[18px] font-bold text-[#1d1915] dark:text-slate-100">{productoFinal ? formatSoles(costeo.precioVenta) : '—'}</p>
                <p className="mt-1 text-[13px] font-bold">
                  {costeo.margenPorcentaje === null ? (
                    <DrawerEstado label="Sin precio de venta" tone="plain" />
                  ) : (
                    <DrawerEstado label={`Margen ${costeo.margenPorcentaje.toFixed(1)}%`} tone={tonoMargen(costeo.margenPorcentaje)} />
                  )}
                </p>
              </div>
            </div>
            {costeo.insumosSinCosto > 0 && (
              <p className="flex items-start gap-2 rounded-xl bg-[#f8ecd2] px-3 py-2 text-[13px] text-[#8f600a] dark:bg-amber-500/10 dark:text-amber-300">
                <Icon icon="solar:danger-triangle-linear" width={18} className="mt-0.5 shrink-0" />
                {costeo.insumosSinCosto === 1 ? '1 insumo no tiene' : `${costeo.insumosSinCosto} insumos no tienen`} costo registrado: el costo real será mayor. Regístralo con una compra o en su ficha.
              </p>
            )}
          </section>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className={DRAWER_BTN} onClick={onClose} disabled={guardando}>Cancelar</button>
            <button
              type="button"
              onClick={() => void guardar()}
              disabled={guardando}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1d1915] px-5 text-[14px] font-bold text-white transition-colors hover:bg-black disabled:opacity-60 dark:bg-white dark:text-slate-900"
            >
              <Icon icon={guardando ? 'line-md:loading-twotone-loop' : 'lucide:check'} width={16} />
              {guardando ? 'Guardando…' : recetaId ? 'Guardar cambios' : 'Crear receta'}
            </button>
          </div>
        </div>
      )}
    </DrawerHearth>
  );
}
