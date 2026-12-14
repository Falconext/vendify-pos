/**
 * Etiquetas por pedido: cada ítem de una cotización o venta se imprime como
 * una o varias etiquetas en hoja A4 autoadhesiva, para rotular lo que se
 * fracciona (insumos a granel, esencias, abarrotes…).
 *
 * "Dividir en" reparte la cantidad en partes iguales: 2 kg en 2 → dos
 * etiquetas de 1 kg. Pedido de GONBAQUI (insumos de perfumería, 11-11).
 */

export interface ItemEtiqueta {
  descripcion: string;
  cantidad: number;
  /** Código SUNAT de la unidad (KGM, GRM, LTR, NIU…). */
  unidad?: string;
  /** En cuántas etiquetas se reparte la cantidad. */
  partes: number;
}

export interface Etiqueta {
  descripcion: string;
  cantidad: string;
}

export interface ConfigEtiquetas {
  columnas: number;
  altoMm: number;
  margenSupMm: number;
  margenLatMm: number;
  separacionMm: number;
  /**
   * completo: logo + bordes + pie armados por Krezka.
   * diseno: la imagen del negocio (`fondo`) de fondo en cada etiqueta, a color.
   * soloTexto: para hojas con el diseño ya impreso.
   */
  modo: 'completo' | 'diseno' | 'soloTexto';
  mostrarLogo: boolean;
  mostrarCliente: boolean;
  pie: string;
  color: string;
  /** Imagen del diseño (data URL o https) para el modo `diseno`. */
  fondo?: string;
  /**
   * Franja de la etiqueta donde va el texto, en % del alto. En `diseno` y
   * `soloTexto` el logo y el pie del negocio ocupan arriba y abajo.
   */
  textoDesdePct: number;
  textoHastaPct: number;
  /** Tamaño del nombre en pt; la cantidad va un punto más grande. */
  tamanoTexto: number;
  /** Debajo de 1 kg se imprime en gramos: 0.05 KG → 50 G. */
  pesoEnGramos: boolean;
  /** Los productos se registran en UND pero se venden por peso: UND se lee como KG. */
  unidadesComoKg: boolean;
}

export interface MarcaEtiqueta {
  nombre: string;
  logo?: string;
  cliente?: string;
}

export const MAX_PARTES = 50;

export const CONFIG_ETIQUETAS_DEFAULT: ConfigEtiquetas = {
  columnas: 3,
  altoMm: 40,
  margenSupMm: 10,
  margenLatMm: 8,
  separacionMm: 2,
  modo: 'completo',
  mostrarLogo: true,
  mostrarCliente: false,
  pie: '',
  color: '#1d4ed8',
  fondo: '',
  textoDesdePct: 30,
  textoHastaPct: 85,
  tamanoTexto: 9.5,
  pesoEnGramos: false,
  unidadesComoKg: false,
};

export type OpcionesCantidad = Pick<ConfigEtiquetas, 'pesoEnGramos' | 'unidadesComoKg'>;

const UNIDADES: Record<string, string> = {
  KGM: 'KG',
  GRM: 'G',
  LTR: 'L',
  MLT: 'ML',
  NIU: 'UND',
  ZZ: '',
  GLL: 'GAL',
  MTR: 'M',
};

export const etiquetaUnidad = (unidad?: string): string => {
  const u = String(unidad || '').trim().toUpperCase();
  return u in UNIDADES ? UNIDADES[u] : u;
};

const formatoCantidad = (n: number): string =>
  n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');

const SIN_UNIDAD_DE_PESO = new Set(['', 'NIU', 'ZZ']);

/** Texto de la cantidad de una etiqueta: "1.5 KG", "50 G", "3 UND". */
export const textoCantidad = (cantidad: number, unidadSunat: string | undefined, op?: Partial<OpcionesCantidad>): string => {
  let u = String(unidadSunat || '').trim().toUpperCase();
  if (op?.unidadesComoKg && SIN_UNIDAD_DE_PESO.has(u)) u = 'KGM';
  if (op?.pesoEnGramos && u === 'KGM' && cantidad > 0 && cantidad < 1) {
    return `${Math.round(cantidad * 1000)} G`;
  }
  const unidad = etiquetaUnidad(u);
  return `${formatoCantidad(cantidad)}${unidad ? ` ${unidad}` : ''}`;
};

export const normalizarPartes = (partes: unknown): number => {
  const n = Math.floor(Number(partes));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, MAX_PARTES);
};

/**
 * Reparte en milésimas para que las partes sumen exactamente la cantidad
 * pedida: 1 kg en 3 → 0.333 + 0.333 + 0.334.
 */
export const repartirCantidad = (cantidad: number, partes: number): number[] => {
  const n = normalizarPartes(partes);
  const total = Math.round(Math.max(0, Number(cantidad) || 0) * 1000);
  const base = Math.floor(total / n);
  const resto = total - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i >= n - resto ? 1 : 0)) / 1000);
};

export const armarEtiquetas = (items: ItemEtiqueta[], op?: Partial<OpcionesCantidad>): Etiqueta[] =>
  items.flatMap((item) =>
    repartirCantidad(item.cantidad, item.partes).map((c) => ({
      descripcion: item.descripcion.trim(),
      cantidad: textoCantidad(c, item.unidad, op),
    })),
  );

const A4_ANCHO = 210;
const A4_ALTO = 297;

export const filasPorHoja = (cfg: ConfigEtiquetas): number =>
  Math.max(1, Math.floor((A4_ALTO - 2 * cfg.margenSupMm + cfg.separacionMm) / (cfg.altoMm + cfg.separacionMm)));

export const etiquetasPorHoja = (cfg: ConfigEtiquetas): number => filasPorHoja(cfg) * cfg.columnas;

const escapar = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** Hoja(s) A4 listas para imprimir. Se usa igual en la vista previa y al imprimir. */
export const htmlHojaEtiquetas = (etiquetas: Etiqueta[], cfg: ConfigEtiquetas, marca: MarcaEtiqueta): string => {
  const columnas = Math.min(Math.max(Math.floor(cfg.columnas) || 1, 1), 6);
  const ancho = (A4_ANCHO - 2 * cfg.margenLatMm - (columnas - 1) * cfg.separacionMm) / columnas;
  const porHoja = etiquetasPorHoja({ ...cfg, columnas });
  const completo = cfg.modo === 'completo';
  const fondo = cfg.modo === 'diseno' && cfg.fondo && /^(data:image\/|https:\/\/)/.test(cfg.fondo) ? cfg.fondo : '';
  // Con diseño propio (de fondo o preimpreso) el texto va en la franja libre
  // entre el logo y el pie del negocio.
  const enFranja = !completo;
  const desde = Math.min(Math.max(Number(cfg.textoDesdePct) || 0, 0), 90);
  const hasta = Math.min(Math.max(Number(cfg.textoHastaPct) || 100, desde + 5), 100);
  const tam = Math.min(Math.max(Number(cfg.tamanoTexto) || CONFIG_ETIQUETAS_DEFAULT.tamanoTexto, 6), 28);
  const color = /^#[0-9a-f]{3,8}$/i.test(cfg.color) ? cfg.color : CONFIG_ETIQUETAS_DEFAULT.color;

  const celda = (e: Etiqueta) => `
    <div class="et">
      ${fondo ? `<img class="fondo" src="${escapar(fondo)}" alt="" />` : ''}
      ${completo && cfg.mostrarLogo && marca.logo ? `<img class="logo" src="${escapar(marca.logo)}" alt="" />` : ''}
      ${completo && cfg.mostrarLogo && !marca.logo ? `<div class="marca">${escapar(marca.nombre)}</div>` : ''}
      <div class="centro">
        <div class="nombre">${escapar(e.descripcion)}</div>
        <div class="cant">${escapar(e.cantidad)}</div>
        ${cfg.mostrarCliente && marca.cliente ? `<div class="cliente">${escapar(marca.cliente)}</div>` : ''}
      </div>
      ${completo && cfg.pie.trim() ? `<div class="pie">${escapar(cfg.pie.trim())}</div>` : ''}
    </div>`;

  const hojas: string[] = [];
  for (let i = 0; i < Math.max(etiquetas.length, 1); i += porHoja) {
    hojas.push(`<section class="hoja">${etiquetas.slice(i, i + porHoja).map(celda).join('')}</section>`);
  }

  return `<!doctype html><html><head><meta charset="utf-8" /><style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    .hoja { width: ${A4_ANCHO}mm; height: ${A4_ALTO}mm; padding: ${cfg.margenSupMm}mm ${cfg.margenLatMm}mm;
      display: grid; grid-template-columns: repeat(${columnas}, ${ancho}mm); grid-auto-rows: ${cfg.altoMm}mm;
      gap: ${cfg.separacionMm}mm; align-content: start; page-break-after: always; break-after: page; overflow: hidden; }
    .hoja:last-child { page-break-after: auto; break-after: auto; }
    .et { position: relative; display: flex; flex-direction: column; align-items: center; overflow: hidden;
      ${completo ? 'border: 0.3mm dashed #c4c4c4; border-radius: 1.5mm;' : ''} }
    .fondo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: fill;
      -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .logo { max-height: 28%; max-width: 70%; object-fit: contain; margin-top: 1.5mm; }
    .marca { margin-top: 1.5mm; font-weight: 800; font-size: 11pt; color: ${color}; letter-spacing: .5px; }
    .centro { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 0 2mm; gap: .8mm;
      ${enFranja ? `position: absolute; left: 0; right: 0; top: ${desde}%; bottom: ${100 - hasta}%;` : ''} }
    .nombre { font-weight: 700; font-size: ${tam}pt; text-transform: uppercase; line-height: 1.15; color: #333; }
    .cant { font-weight: 800; font-size: ${tam + 1}pt; color: #333; }
    .cliente { font-size: 7pt; color: #555; }
    .pie { width: 100%; background: ${color}; color: #fff; font-size: 6.5pt; text-align: center;
      padding: .8mm 1mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  </style></head><body>${hojas.join('')}</body></html>`;
};

const claveConfig = (empresaId?: number | string) => `ETIQUETAS_CONFIG_${empresaId ?? 'x'}`;

export const leerConfigEtiquetas = (empresaId?: number | string, pieDefault = ''): ConfigEtiquetas => {
  try {
    const raw = localStorage.getItem(claveConfig(empresaId));
    if (raw) return { ...CONFIG_ETIQUETAS_DEFAULT, ...JSON.parse(raw) };
  } catch { /* sin almacenamiento: usa los valores por defecto */ }
  return { ...CONFIG_ETIQUETAS_DEFAULT, pie: pieDefault };
};

export const guardarConfigEtiquetas = (empresaId: number | string | undefined, cfg: ConfigEtiquetas) => {
  try {
    localStorage.setItem(claveConfig(empresaId), JSON.stringify(cfg));
  } catch { /* sin almacenamiento: la configuración dura solo esta sesión */ }
};

/** Config guardada en la empresa (GET /empresa/mia) sobre los valores por defecto. */
export const configDesdeEmpresa = (raw: unknown): ConfigEtiquetas | null =>
  raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...CONFIG_ETIQUETAS_DEFAULT, ...(raw as Partial<ConfigEtiquetas>) } : null;

/**
 * Achica la imagen del diseño antes de guardarla: va dentro de la
 * configuración de la empresa y una foto del celular pesa varios MB.
 */
export const imagenADataUrl = (archivo: File, anchoMax = 1200): Promise<string> =>
  new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new Error('No se pudo leer la imagen'));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen'));
      img.onload = () => {
        const escala = Math.min(1, anchoMax / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('No se pudo procesar la imagen'));
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = String(lector.result);
    };
    lector.readAsDataURL(archivo);
  });
