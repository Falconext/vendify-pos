import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { get, put } from '@/utils/fetch';
import { useAuthStore } from '@/zustand/auth';
import useAlertStore from '@/zustand/alert';
import {
  armarEtiquetas,
  configDesdeEmpresa,
  etiquetaUnidad,
  etiquetasPorHoja,
  guardarConfigEtiquetas,
  htmlHojaEtiquetas,
  leerConfigEtiquetas,
  MAX_PARTES,
  normalizarPartes,
  imagenADataUrl,
  repartirCantidad,
  textoCantidad,
  type ConfigEtiquetas,
} from './etiquetasPedido';

interface Props {
  /** Id del comprobante (cotización, nota de venta, boleta…). */
  comprobanteId: number | null;
  onClose: () => void;
}

interface Fila {
  descripcion: string;
  cantidad: number;
  unidad?: string;
  partes: number;
  /** Lo que está escrito en "Dividir en"; se normaliza al salir del campo. */
  partesTexto: string;
  incluir: boolean;
}

const logoDeEmpresa = (raw?: string): string | undefined => {
  const t = String(raw || '').trim();
  if (!t) return undefined;
  if (t.startsWith('data:') || /^https?:\/\//i.test(t) || t.startsWith('/')) return t;
  return `data:${t.startsWith('/9j/') ? 'image/jpeg' : 'image/png'};base64,${t}`;
};

const A4_PX = 794;
const A4_ALTO_PX = 1123;

const inputCls =
  'w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40';

export default function ModalEtiquetasPedido({ comprobanteId, onClose }: Props) {
  const auth = useAuthStore((s) => s.auth) as any;
  const empresa = auth?.empresa || {};
  const nombreMarca = String(empresa.nombreComercial || empresa.razonSocial || '').trim();
  const telefono = String(empresa?.contactoPrincipal?.celular || empresa.celular || empresa.telefono || '').trim();

  const [filas, setFilas] = useState<Fila[]>([]);
  const [cliente, setCliente] = useState('');
  const [documento, setDocumento] = useState('');
  const [cargando, setCargando] = useState(false);
  const [cfg, setCfg] = useState<ConfigEtiquetas>(() =>
    leerConfigEtiquetas(empresa.id, [nombreMarca, telefono].filter(Boolean).join(' · ')),
  );
  const [verAjustes, setVerAjustes] = useState(false);
  // La hoja guardada en la empresa manda en todos los equipos; sin ella, la
  // de este navegador.
  const [sinGuardar, setSinGuardar] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!comprobanteId) return;
    let vigente = true;
    get('empresa/mia')
      .then((resp: any) => {
        const guardada = configDesdeEmpresa(resp?.data?.etiquetasConfig);
        if (vigente && guardada) setCfg(guardada);
      })
      .catch(() => { /* sin la de la empresa sigue la de este equipo */ });
    return () => {
      vigente = false;
    };
  }, [comprobanteId]);
  const iframeImpresion = useRef<HTMLIFrameElement>(null);
  const contenedorPrevia = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);

  useEffect(() => {
    const el = contenedorPrevia.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const medir = () => setEscala(Math.min(1, Math.max(0.2, (el.clientWidth - 32) / A4_PX)));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [comprobanteId]);

  useEffect(() => {
    if (!comprobanteId) return;
    let vigente = true;
    setCargando(true);
    get(`comprobante/${comprobanteId}`)
      .then((resp: any) => {
        if (!vigente) return;
        const data = resp?.data || {};
        setCliente(String(data?.cliente?.nombre || ''));
        setDocumento(data?.serie ? `${data.serie}-${data.correlativo}` : '');
        setFilas(
          (data?.detalles || [])
            .filter((d: any) => Number(d?.cantidad) > 0)
            .map((d: any) => ({
              descripcion: String(d?.descripcion || d?.producto?.descripcion || ''),
              cantidad: Number(d.cantidad),
              unidad: d?.unidad,
              partes: 1,
              partesTexto: '1',
              incluir: true,
            })),
        );
      })
      .catch(() => useAlertStore.getState().alert('No se pudo cargar el detalle', 'error'))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [comprobanteId]);

  const cambiarCfg = (cambio: Partial<ConfigEtiquetas>) => {
    setCfg((prev) => {
      const next = { ...prev, ...cambio };
      guardarConfigEtiquetas(empresa.id, next);
      return next;
    });
    setSinGuardar(true);
  };

  const guardarParaEmpresa = async () => {
    setGuardando(true);
    try {
      await put('empresa/mia', { etiquetasConfig: cfg });
      setSinGuardar(false);
      useAlertStore.getState().alert('Diseño de etiquetas guardado para todos los equipos', 'success');
    } catch (e: any) {
      useAlertStore.getState().alert(e?.message || 'No se pudo guardar el diseño', 'error');
    } finally {
      setGuardando(false);
    }
  };

  const subirFondo = async (archivo?: File) => {
    if (!archivo) return;
    try {
      cambiarCfg({ fondo: await imagenADataUrl(archivo), modo: 'diseno' });
    } catch (e: any) {
      useAlertStore.getState().alert(e?.message || 'No se pudo usar la imagen', 'error');
    }
  };

  const etiquetas = useMemo(
    () => armarEtiquetas(filas.filter((f) => f.incluir), cfg),
    [filas, cfg.pesoEnGramos, cfg.unidadesComoKg],
  );
  const html = useMemo(
    () => htmlHojaEtiquetas(etiquetas, cfg, { nombre: nombreMarca, logo: logoDeEmpresa(empresa.logo), cliente }),
    [etiquetas, cfg, nombreMarca, empresa.logo, cliente],
  );
  const hojas = Math.max(1, Math.ceil(etiquetas.length / etiquetasPorHoja(cfg)));

  const imprimir = () => {
    const frame = iframeImpresion.current;
    const doc = frame?.contentDocument;
    if (!frame || !doc) return;
    doc.open();
    doc.write(html);
    doc.close();
    // Espera a que carguen el logo y las fuentes antes de abrir el diálogo.
    setTimeout(() => frame.contentWindow?.print(), 400);
  };

  if (!comprobanteId) return null;

  const numero = (campo: keyof ConfigEtiquetas, label: string, min: number, max: number, step = 1) => (
    <label className="block">
      <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={cfg[campo] as number}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) cambiarCfg({ [campo]: Math.min(Math.max(v, min), max) } as Partial<ConfigEtiquetas>);
        }}
        className={inputCls}
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/60 p-2 md:p-4">
      <div className="bg-white dark:bg-[#111827] rounded-2xl shadow-2xl w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Icon icon="solar:tag-bold-duotone" width={22} />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Imprimir etiquetas{documento ? ` · ${documento}` : ''}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Una etiqueta por producto en hoja A4 autoadhesiva. Usa "Dividir en" para repartir la cantidad en varias bolsas.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200" aria-label="Cerrar">
            <Icon icon="solar:close-circle-bold" width={26} />
          </button>
        </div>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          <div className="w-full md:w-[420px] shrink-0 overflow-y-auto p-4 border-b md:border-b-0 md:border-r border-gray-100 dark:border-slate-800">
            {cargando && <p className="text-sm text-gray-500">Cargando productos…</p>}
            {!cargando && filas.length === 0 && <p className="text-sm text-gray-500">Este documento no tiene productos.</p>}

            <div className="space-y-2">
              {filas.map((f, i) => {
                const partes = repartirCantidad(f.cantidad, f.partes);
                const unidad = etiquetaUnidad(cfg.unidadesComoKg && ['', 'NIU', 'ZZ'].includes(String(f.unidad || '').toUpperCase()) ? 'KGM' : f.unidad);
                return (
                  <div key={i} className={`rounded-xl border p-3 ${f.incluir ? 'border-gray-200 dark:border-slate-700' : 'border-dashed border-gray-200 dark:border-slate-800 opacity-60'}`}>
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={f.incluir}
                        onChange={(e) => setFilas((prev) => prev.map((x, j) => (j === i ? { ...x, incluir: e.target.checked } : x)))}
                        className="mt-1 w-4 h-4 rounded border-gray-300 text-blue-600"
                        aria-label={`Incluir ${f.descripcion}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white truncate" title={f.descripcion}>{f.descripcion}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {f.cantidad} {unidad}
                          {f.partes > 1 && ` → ${partes.length} etiquetas de ${textoCantidad(partes[0], f.unidad, cfg)}${partes.some((p) => p !== partes[0]) ? '…' : ''}`}
                        </p>
                      </div>
                      <label className="w-24 shrink-0">
                        <span className="block text-[11px] font-medium text-gray-500 dark:text-gray-400">Dividir en</span>
                        <input
                          type="number"
                          min={1}
                          max={MAX_PARTES}
                          value={f.partesTexto}
                          disabled={!f.incluir}
                          onChange={(e) => {
                            const texto = e.target.value;
                            setFilas((prev) => prev.map((x, j) => (j === i ? { ...x, partesTexto: texto, partes: normalizarPartes(texto) } : x)));
                          }}
                          onBlur={() => setFilas((prev) => prev.map((x, j) => (j === i ? { ...x, partesTexto: String(x.partes) } : x)))}
                          className={inputCls}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setVerAjustes((v) => !v)}
              className="mt-4 w-full flex items-center justify-between rounded-xl bg-gray-50 dark:bg-slate-800/60 px-3 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200"
            >
              <span className="flex items-center gap-2"><Icon icon="solar:tuning-2-bold-duotone" width={18} /> Diseño de la hoja</span>
              <Icon icon={verAjustes ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} width={16} />
            </button>

            {verAjustes && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(['completo', 'diseno', 'soloTexto'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => cambiarCfg({ modo: m })}
                      className={`rounded-xl border px-3 py-2 text-left text-xs ${cfg.modo === m ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300' : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300'}`}
                    >
                      <span className="block font-semibold">{m === 'completo' ? 'Diseño Krezka' : m === 'diseno' ? 'Mi diseño' : 'Solo texto'}</span>
                      {m === 'completo' ? 'Logo, bordes de corte y pie a color.' : m === 'diseno' ? 'Tu imagen de fondo, a color.' : 'Para hojas que ya traen tu diseño impreso.'}
                    </button>
                  ))}
                </div>
                {cfg.modo === 'diseno' && (
                  <div className="rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-3 space-y-2">
                    {cfg.fondo ? (
                      <img src={cfg.fondo} alt="Diseño de la etiqueta" className="w-full max-h-32 object-contain rounded-lg bg-white" />
                    ) : (
                      <p className="text-xs text-gray-500 dark:text-gray-400">Sube la imagen de UNA etiqueta (logo, pie, colores). Se repite en cada etiqueta de la hoja.</p>
                    )}
                    <div className="flex gap-2">
                      <label className="flex-1 cursor-pointer rounded-lg bg-blue-50 dark:bg-blue-900/20 px-3 py-1.5 text-center text-xs font-semibold text-blue-700 dark:text-blue-300">
                        {cfg.fondo ? 'Cambiar imagen' : 'Subir imagen'}
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { void subirFondo(e.target.files?.[0]); e.target.value = ''; }} />
                      </label>
                      {cfg.fondo && (
                        <button type="button" onClick={() => cambiarCfg({ fondo: '' })} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  {numero('columnas', 'Columnas', 1, 6)}
                  {numero('altoMm', 'Alto (mm)', 15, 140, 0.1)}
                  {numero('separacionMm', 'Separación (mm)', 0, 10, 0.1)}
                  {numero('margenSupMm', 'Margen sup. (mm)', 0, 30, 0.1)}
                  {numero('margenLatMm', 'Margen lat. (mm)', 0, 30, 0.1)}
                  <label className="block">
                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Color</span>
                    <input type="color" value={cfg.color} onChange={(e) => cambiarCfg({ color: e.target.value })} className="h-[34px] w-full rounded-lg border border-gray-200 dark:border-slate-700" />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {numero('tamanoTexto', 'Letra (pt)', 6, 28, 0.5)}
                  {cfg.modo !== 'completo' && numero('textoDesdePct', 'Texto desde (%)', 0, 90)}
                  {cfg.modo !== 'completo' && numero('textoHastaPct', 'Texto hasta (%)', 10, 100)}
                </div>
                {cfg.modo === 'completo' && (
                  <label className="block">
                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Pie de la etiqueta (teléfono, redes, web)</span>
                    <input value={cfg.pie} onChange={(e) => cambiarCfg({ pie: e.target.value })} className={inputCls} placeholder="999 999 999 · @tumarca" />
                  </label>
                )}
                <div className="flex flex-col gap-1.5 text-sm text-gray-700 dark:text-gray-300">
                  {cfg.modo === 'completo' && (
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={cfg.mostrarLogo} onChange={(e) => cambiarCfg({ mostrarLogo: e.target.checked })} className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                      Mostrar logo
                    </label>
                  )}
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.pesoEnGramos} onChange={(e) => cambiarCfg({ pesoEnGramos: e.target.checked })} className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                    Menos de 1 kg en gramos (50 G)
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.unidadesComoKg} onChange={(e) => cambiarCfg({ unidadesComoKg: e.target.checked })} className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                    Mis productos en UND se venden por kilo
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.mostrarCliente} onChange={(e) => cambiarCfg({ mostrarCliente: e.target.checked })} className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                    Mostrar nombre del cliente
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => void guardarParaEmpresa()}
                  disabled={guardando || !sinGuardar}
                  className="w-full rounded-xl border border-blue-200 dark:border-blue-900 px-3 py-2 text-sm font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 disabled:opacity-50"
                >
                  {guardando ? 'Guardando…' : sinGuardar ? 'Guardar para todos los equipos' : 'Diseño guardado'}
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col overflow-hidden bg-gray-100 dark:bg-slate-900">
            <div ref={contenedorPrevia} className="flex-1 overflow-auto p-4">
              {/* La hoja A4 mide 794px: se escala para que entre completa en el panel. */}
              <div className="mx-auto" style={{ width: A4_PX * escala, height: A4_ALTO_PX * hojas * escala }}>
                <iframe
                  title="Vista previa de etiquetas"
                  srcDoc={html}
                  className="bg-white shadow-lg origin-top-left"
                  style={{ width: A4_PX, height: A4_ALTO_PX * hojas, border: 0, transform: `scale(${escala})` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-gray-100 dark:border-slate-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            <strong>{etiquetas.length}</strong> etiqueta{etiquetas.length === 1 ? '' : 's'} · {hojas} hoja{hojas === 1 ? '' : 's'} A4
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800">
              Cerrar
            </button>
            <button
              type="button"
              onClick={imprimir}
              disabled={etiquetas.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Icon icon="mingcute:print-line" width={18} /> Imprimir
            </button>
          </div>
        </div>
      </div>
      {/* Fuera de pantalla y no display:none: algunos navegadores no imprimen un iframe oculto. */}
      <iframe ref={iframeImpresion} title="Impresión de etiquetas" aria-hidden style={{ position: 'fixed', width: 0, height: 0, border: 0, left: -9999 }} />
    </div>
  );
}
