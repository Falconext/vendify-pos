import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import { useAuthStore } from '@/zustand/auth';
import { tieneModuloProduccion } from '@/utils/moduloProduccion';
import HeaderMoreMenu from '@/components/HeaderMoreMenu';
import TableActionMenu from '@/components/TableActionMenu';
import ModalConfirm from '@/components/ModalConfirm';
import { DrawerEstado } from '@/components/DrawerHearth';
import RecetaDrawer from './RecetaDrawer';
import {
  formatCantidad,
  formatSoles,
  siguienteCodigoReceta,
  tonoMargen,
  type RecetaListada,
} from './produccionModel';

const CARD = 'rounded-[20px] border border-[rgba(40,30,20,0.09)] bg-[#fffdfa] dark:border-white/10 dark:bg-slate-900';
const BTN_PRIMARIO = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#1d1915] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-black disabled:opacity-60 dark:bg-white dark:text-slate-900 sm:py-2.5';

export default function ProduccionRecetasPage() {
  const { auth } = useAuthStore();
  const navigate = useNavigate();
  const alert = useAlertStore((state) => state.alert);
  const [loading, setLoading] = useState(true);
  const [recetas, setRecetas] = useState<RecetaListada[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [verInactivas, setVerInactivas] = useState(false);
  const [drawer, setDrawer] = useState<{ open: boolean; recetaId: number | null }>({ open: false, recetaId: null });
  const [menu, setMenu] = useState<{ receta: RecetaListada; anchor: HTMLElement } | null>(null);
  const [aEliminar, setAEliminar] = useState<RecetaListada | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [importando, setImportando] = useState(false);
  const inputPlantillaRef = useRef<HTMLInputElement | null>(null);

  const habilitado = useMemo(() => tieneModuloProduccion(auth), [auth]);

  const cargarRecetas = async () => {
    try {
      setLoading(true);
      const resp: any = await apiClient.get('/produccion/recetas');
      if (resp?.data?.code === 1) setRecetas(resp.data.data || []);
      else alert(resp?.data?.message || 'No se pudo cargar las recetas', 'error');
    } catch (error: any) {
      alert(error?.response?.data?.message || 'No se pudo cargar las recetas', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (habilitado) void cargarRecetas();
  }, [habilitado]);

  const activas = recetas.filter((r) => r.activo);
  const inactivas = recetas.length - activas.length;
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return recetas
      .filter((r) => verInactivas || r.activo)
      .filter((r) =>
        !q ||
        [r.nombre, r.codigo, r.productoFinal?.descripcion, r.productoFinal?.codigo]
          .some((t) => (t || '').toLowerCase().includes(q)),
      );
  }, [recetas, busqueda, verInactivas]);

  const resumen = useMemo(() => {
    const conMargen = activas.filter((r) => r.costeo?.margenPorcentaje != null);
    const promedio = conMargen.length
      ? conMargen.reduce((acc, r) => acc + Number(r.costeo?.margenPorcentaje), 0) / conMargen.length
      : null;
    const bajo = conMargen.filter((r) => Number(r.costeo?.margenPorcentaje) < 20).length;
    const sinCosto = activas.filter((r) => (r.costeo?.insumosSinCosto || 0) > 0).length;
    return { promedio, bajo, sinCosto };
  }, [activas]);

  const codigoSugerido = useMemo(() => siguienteCodigoReceta(recetas.map((r) => r.codigo)), [recetas]);

  const abrirNueva = () => setDrawer({ open: true, recetaId: null });
  const abrirEditar = (id: number) => setDrawer({ open: true, recetaId: id });

  const descargarPlantilla = async () => {
    try {
      const resp = await apiClient.get('/produccion/plantilla-carga', { responseType: 'blob' });
      const url = window.URL.createObjectURL(
        new Blob([resp.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantilla_produccion.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      alert(error?.response?.data?.message || 'No se pudo descargar la plantilla', 'error');
    }
  };

  const importarPlantilla = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.xls')) {
      alert('Selecciona un archivo Excel (.xlsx)', 'warning');
      event.target.value = '';
      return;
    }
    try {
      setImportando(true);
      const formData = new FormData();
      formData.append('file', file);
      const resp: any = await apiClient.post('/produccion/importar-plantilla', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      const d = resp.data.data || {};
      alert(
        `Importado: ${d?.productos?.creados || 0} productos nuevos, ${d?.productos?.actualizados || 0} actualizados, ${d?.recetas?.creadas || 0} recetas y ${d?.ordenes?.creadas || 0} órdenes.`,
        'success',
      );
      await cargarRecetas();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo importar el archivo', 'error');
    } finally {
      setImportando(false);
      event.target.value = '';
    }
  };

  const duplicar = async (r: RecetaListada) => {
    try {
      const resp: any = await apiClient.post(`/produccion/recetas/${r.id}/duplicar`, {});
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      alert(`Copia creada: ${resp.data.data?.codigo}`, 'success');
      await cargarRecetas();
      if (resp.data.data?.id) abrirEditar(resp.data.data.id);
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo duplicar la receta', 'error');
    }
  };

  const cambiarActivo = async (r: RecetaListada) => {
    try {
      const resp: any = await apiClient.patch(`/produccion/recetas/${r.id}`, { activo: !r.activo });
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      alert(r.activo ? 'Receta desactivada' : 'Receta activada', 'success');
      await cargarRecetas();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo cambiar el estado', 'error');
    }
  };

  const eliminar = async () => {
    if (!aEliminar) return;
    try {
      setEliminando(true);
      const resp: any = await apiClient.delete(`/produccion/recetas/${aEliminar.id}`);
      if (resp?.data?.code !== 1) throw new Error(resp?.data?.message);
      alert(
        resp.data.data?.accion === 'desactivada'
          ? 'La receta ya se usó en órdenes: quedó desactivada para no perder ese historial'
          : 'Receta eliminada',
        'success',
      );
      setAEliminar(null);
      await cargarRecetas();
    } catch (error: any) {
      alert(error?.response?.data?.message || error?.message || 'No se pudo eliminar la receta', 'error');
    } finally {
      setEliminando(false);
    }
  };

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
          <h1 className="text-[26px] font-bold text-[#1d1915] dark:text-white">Recetas</h1>
          <p className="text-sm text-[#6b645c] dark:text-slate-400">
            Qué insumos lleva cada producto que fabricas, cuánto te cuesta hacerlo y cuánto ganas.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input ref={inputPlantillaRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => void importarPlantilla(e)} />
          <HeaderMoreMenu
            label={importando ? 'Importando…' : 'Excel'}
            items={[
              { key: 'plantilla', label: 'Descargar plantilla', icon: 'solar:download-minimalistic-linear', onClick: () => void descargarPlantilla() },
              { key: 'importar', label: 'Importar recetas desde Excel', icon: 'solar:upload-minimalistic-linear', onClick: () => inputPlantillaRef.current?.click(), disabled: importando },
            ]}
          />
          <button type="button" className={BTN_PRIMARIO} onClick={abrirNueva}>
            <Icon icon="lucide:plus" width={16} /> Nueva receta
          </button>
        </div>
      </div>

      {recetas.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Indicador titulo="Recetas activas" valor={String(activas.length)} detalle={inactivas ? `${inactivas} inactivas` : undefined} />
          <Indicador
            titulo="Margen promedio"
            valor={resumen.promedio === null ? '—' : `${resumen.promedio.toFixed(1)}%`}
            tono={tonoMargen(resumen.promedio)}
          />
          <Indicador titulo="Con margen bajo" valor={String(resumen.bajo)} detalle="menos de 20%" tono={resumen.bajo ? 'saffron' : 'plain'} />
          <Indicador titulo="Con insumos sin costo" valor={String(resumen.sinCosto)} detalle="el costo real es mayor" tono={resumen.sinCosto ? 'saffron' : 'plain'} />
        </div>
      )}

      {loading ? (
        <div className={`${CARD} flex items-center justify-center gap-2 py-20 text-sm text-[#978f86]`}>
          <Icon icon="line-md:loading-twotone-loop" width={22} /> Cargando recetas…
        </div>
      ) : recetas.length === 0 ? (
        <EstadoVacio onNueva={abrirNueva} onImportar={() => inputPlantillaRef.current?.click()} onPlantilla={() => void descargarPlantilla()} />
      ) : (
        <div className={`${CARD} overflow-hidden`}>
          <div className="flex flex-col gap-3 border-b border-[rgba(40,30,20,0.09)] p-4 sm:flex-row sm:items-center dark:border-white/10">
            <div className="relative flex-1">
              <Icon icon="solar:magnifer-linear" width={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#978f86]" />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por receta, producto o código"
                className="h-11 w-full rounded-xl border border-[rgba(40,30,20,0.12)] bg-transparent pl-10 pr-3 text-sm outline-none focus:border-[rgba(40,30,20,0.32)] dark:border-white/10 dark:text-slate-100"
              />
            </div>
            {inactivas > 0 && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#6b645c] dark:text-slate-400">
                <input type="checkbox" checked={verInactivas} onChange={(e) => setVerInactivas(e.target.checked)} className="h-4 w-4 rounded" />
                Ver inactivas ({inactivas})
              </label>
            )}
          </div>

          {visibles.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#978f86]">Ninguna receta coincide con la búsqueda.</p>
          ) : (
            <ul className="divide-y divide-[rgba(40,30,20,0.07)] dark:divide-white/5">
              {visibles.map((r) => (
                <FilaReceta
                  key={r.id}
                  receta={r}
                  onAbrir={() => abrirEditar(r.id)}
                  onMenu={(anchor) => setMenu({ receta: r, anchor })}
                />
              ))}
            </ul>
          )}
        </div>
      )}

      <TableActionMenu isOpen={!!menu} anchorEl={menu?.anchor ?? null} onClose={() => setMenu(null)} className="min-w-[220px]">
        {menu && (
          <>
            <MenuItem icon="solar:pen-linear" label="Editar" onClick={() => { abrirEditar(menu.receta.id); setMenu(null); }} />
            {menu.receta.activo && (
              <MenuItem
                icon="solar:play-circle-linear"
                label="Producir con esta receta"
                onClick={() => { navigate(`/administrador/produccion/ordenes?recetaId=${menu.receta.id}`); setMenu(null); }}
              />
            )}
            <MenuItem icon="solar:copy-linear" label="Duplicar" onClick={() => { void duplicar(menu.receta); setMenu(null); }} />
            <MenuItem
              icon={menu.receta.activo ? 'solar:eye-closed-linear' : 'solar:eye-linear'}
              label={menu.receta.activo ? 'Desactivar' : 'Activar'}
              onClick={() => { void cambiarActivo(menu.receta); setMenu(null); }}
            />
            <MenuItem icon="solar:trash-bin-minimalistic-linear" label="Eliminar" danger onClick={() => { setAEliminar(menu.receta); setMenu(null); }} />
          </>
        )}
      </TableActionMenu>

      <ModalConfirm
        isOpenModal={!!aEliminar}
        setIsOpenModal={(v) => { if (!v) setAEliminar(null); }}
        confirmSubmit={() => void eliminar()}
        confirmLoading={eliminando}
        confirmText="Eliminar"
        title="Eliminar receta"
        information={
          aEliminar?._count?.ordenes
            ? `"${aEliminar.nombre}" ya se usó en ${aEliminar._count.ordenes} orden(es). No se borra: queda desactivada para conservar ese historial.`
            : `¿Eliminar "${aEliminar?.nombre}"? Esta acción no se puede deshacer.`
        }
      />

      <RecetaDrawer
        isOpen={drawer.open}
        recetaId={drawer.recetaId}
        codigoSugerido={codigoSugerido}
        onClose={() => setDrawer((d) => ({ ...d, open: false }))}
        onGuardada={() => { setDrawer((d) => ({ ...d, open: false })); void cargarRecetas(); }}
      />
    </div>
  );
}

function Indicador({ titulo, valor, detalle, tono = 'plain' }: { titulo: string; valor: string; detalle?: string; tono?: 'spruce' | 'saffron' | 'ember' | 'plain' }) {
  const color = { spruce: 'text-[#0a7a63] dark:text-emerald-300', saffron: 'text-[#8f600a] dark:text-amber-300', ember: 'text-[#b53f19] dark:text-orange-300', plain: 'text-[#1d1915] dark:text-slate-100' }[tono];
  return (
    <div className={`${CARD} px-4 py-3`}>
      <p className="text-[13px] font-semibold text-[#6b645c] dark:text-slate-400">{titulo}</p>
      <p className={`text-[24px] font-bold leading-tight ${color}`} style={{ fontFamily: "'Bricolage Grotesque', 'Manrope', sans-serif" }}>{valor}</p>
      {detalle && <p className="text-[12px] text-[#978f86]">{detalle}</p>}
    </div>
  );
}

function FilaReceta({ receta: r, onAbrir, onMenu }: { receta: RecetaListada; onAbrir: () => void; onMenu: (anchor: HTMLElement) => void }) {
  const insumos = r.componentes || [];
  const margen = r.costeo?.margenPorcentaje ?? null;
  const inicial = (r.productoFinal?.descripcion || r.nombre || '?').trim().charAt(0).toUpperCase();
  return (
    <li
      role="button"
      tabIndex={0}
      onClick={onAbrir}
      onKeyDown={(e) => { if (e.key === 'Enter') onAbrir(); }}
      className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-4 transition-colors hover:bg-[#f7f3ed] md:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] dark:hover:bg-slate-800/60 ${r.activo ? '' : 'opacity-60'}`}
    >
      {r.productoFinal?.imagenUrl ? (
        <img src={r.productoFinal.imagenUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
      ) : (
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#f8ecd2] text-lg font-bold text-[#8f600a] dark:bg-amber-500/15 dark:text-amber-300">{inicial}</span>
      )}

      <div className="min-w-0">
        <p className="truncate text-[15px] font-bold text-[#1d1915] dark:text-slate-100">
          {r.nombre}
          {!r.activo && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-500 dark:bg-slate-800">Inactiva</span>}
        </p>
        <p className="truncate text-[13px] text-[#6b645c] dark:text-slate-400">
          {r.codigo} · Rinde {formatCantidad(r.rendimientoObjetivo)} {r.unidadRendimiento}
          {r._count?.ordenes ? ` · ${r._count.ordenes} orden${r._count.ordenes === 1 ? '' : 'es'}` : ''}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {insumos.slice(0, 3).map((c) => (
            <span key={c.id} className="max-w-[180px] truncate rounded-full bg-[#f3eee6] px-2 py-0.5 text-[11.5px] font-medium text-[#6b645c] dark:bg-slate-800 dark:text-slate-300">
              {formatCantidad(c.cantidadBase)} {c.unidadBase} {c.productoInsumo?.descripcion}
            </span>
          ))}
          {insumos.length > 3 && (
            <span className="rounded-full bg-[#f3eee6] px-2 py-0.5 text-[11.5px] font-semibold text-[#6b645c] dark:bg-slate-800 dark:text-slate-300">+{insumos.length - 3}</span>
          )}
        </div>
      </div>

      <div className="hidden md:block">
        <p className="text-[12px] font-semibold text-[#978f86]">Costo por {r.unidadRendimiento || 'UN'}</p>
        <p className="text-[15px] font-bold text-[#1d1915] dark:text-slate-100">{formatSoles(r.costeo?.costoPorUnidad)}</p>
        {(r.costeo?.insumosSinCosto || 0) > 0 && <p className="text-[11.5px] font-semibold text-[#8f600a]">Faltan costos</p>}
      </div>

      <div className="hidden md:block">
        <p className="text-[12px] font-semibold text-[#978f86]">Precio · margen</p>
        <p className="text-[15px] font-bold text-[#1d1915] dark:text-slate-100">{formatSoles(r.costeo?.precioVenta)}</p>
        <p className="text-[12.5px] font-bold">
          <DrawerEstado label={margen === null ? 'Sin precio' : `${margen.toFixed(1)}%`} tone={tonoMargen(margen)} />
        </p>
      </div>

      <button
        type="button"
        aria-label="Acciones"
        onClick={(e) => { e.stopPropagation(); onMenu(e.currentTarget); }}
        className="grid h-10 w-10 place-items-center rounded-xl text-[#978f86] hover:bg-[#efe9df] hover:text-[#1d1915] dark:hover:bg-slate-700"
      >
        <Icon icon="solar:menu-dots-bold" width={18} />
      </button>
    </li>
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

function EstadoVacio({ onNueva, onImportar, onPlantilla }: { onNueva: () => void; onImportar: () => void; onPlantilla: () => void }) {
  const pasos = [
    { icon: 'solar:box-linear', titulo: 'Arma la receta', texto: 'Elige el producto que fabricas y los insumos que lleva, con sus cantidades.' },
    { icon: 'solar:wallet-money-linear', titulo: 'Mira tu costo', texto: 'El sistema suma el costo de los insumos y te dice cuánto ganas por unidad.' },
    { icon: 'solar:play-circle-linear', titulo: 'Produce', texto: 'Crea una orden: al terminarla se descuentan los insumos y entra el producto al stock.' },
  ];
  return (
    <div className={`${CARD} px-6 py-12 text-center`}>
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#f8ecd2] text-[#8f600a] dark:bg-amber-500/15 dark:text-amber-300">
        <Icon icon="solar:document-add-linear" width={30} />
      </span>
      <h2 className="mt-4 text-[20px] font-bold text-[#1d1915] dark:text-slate-100">Aún no tienes recetas</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-[#6b645c] dark:text-slate-400">
        Una receta dice qué insumos se usan para fabricar un producto. Es el primer paso para producir.
      </p>
      <div className="mx-auto mt-8 grid max-w-3xl gap-3 text-left sm:grid-cols-3">
        {pasos.map((p, i) => (
          <div key={p.titulo} className="rounded-2xl bg-[#f7f3ed] p-4 dark:bg-slate-800/60">
            <div className="flex items-center gap-2 text-[#1d1915] dark:text-slate-100">
              <Icon icon={p.icon} width={20} />
              <span className="text-sm font-bold">{i + 1}. {p.titulo}</span>
            </div>
            <p className="mt-1.5 text-[13px] text-[#6b645c] dark:text-slate-400">{p.texto}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
        <button type="button" className={BTN_PRIMARIO} onClick={onNueva}>
          <Icon icon="lucide:plus" width={16} /> Crear mi primera receta
        </button>
        <button type="button" onClick={onImportar} className="inline-flex items-center gap-2 rounded-xl border border-[rgba(40,30,20,0.12)] px-4 py-2.5 text-sm font-bold text-[#1d1915] hover:bg-[#f7f3ed] dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-800">
          <Icon icon="solar:upload-minimalistic-linear" width={16} /> Importar desde Excel
        </button>
      </div>
      <button type="button" onClick={onPlantilla} className="mt-3 text-[13px] font-semibold text-[#6b645c] underline-offset-2 hover:underline dark:text-slate-400">
        Descargar la plantilla de Excel
      </button>
    </div>
  );
}
