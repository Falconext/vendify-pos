// ─── Reporte de Rentabilidad (P&L) ────────────────────────────────────────────
// Cálculos y textos que comparten la pantalla de Rentabilidad y su PDF. Viven
// acá —y no dentro de cada componente— para que el PDF imprima exactamente los
// mismos números que se ven: mismo dato (el `pnl` ya cargado), mismo redondeo y
// mismo formato de soles. Si se cambia un texto de una tarjeta, cambia en los dos.

import {
    PnlResponse,
    DiaUtilidad,
    TotalUtilidad,
    GastoOperativo,
    IngresoManual,
    EvolucionPoint,
    CATEGORIA_COMPRAS,
    TIPOS_INGRESO,
    esGastoDeCaja,
    esFinanciamiento,
    formatCurrency,
    formatPercent,
    getCategoriaLabel,
    getMesFullLabel,
} from './RentabilidadModel';

export type PeriodoReporte = 'dia' | 'mes' | 'rango';

// ─── Formato ──────────────────────────────────────────────────────────────────

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** "lun 03/11" — el día de la semana ayuda a ver qué días se vende más. */
export function etiquetaDia(fecha: string): { dia: string; semana: string } {
    const [y, m, d] = fecha.slice(0, 10).split('-').map(Number);
    const semana = DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    return { dia: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`, semana };
}

/** Porcentaje con signo (la tabla diaria sí muestra márgenes negativos). */
export const pct = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
/** Soles con signo: una pérdida se lee "−S/ 10.00", no "S/ -10.00". */
export const monto = (v: number) => (v < 0 ? `−${formatCurrency(Math.abs(v))}` : formatCurrency(v));

// ─── Utilidad por día ─────────────────────────────────────────────────────────

/** Si el backend todavía no manda la lista completa, se arma con resumenDiario. */
export function diasDe(pnl: PnlResponse): { dias: DiaUtilidad[]; total: TotalUtilidad } {
    const dias: DiaUtilidad[] = pnl.utilidadDiaria
        ?? pnl.resumenDiario.map((d) => ({
            fecha: String(d.fecha).slice(0, 10),
            ventasNetas: d.ventasNetas,
            costoMercaderia: d.costoMercaderia,
            gananciaBruta: d.gananciaBruta,
            margenBruto: d.margenBruto,
            publicidad: d.publicidad,
            otrosGastos: d.otrosGastos,
            gastosOperativos: d.gastosOperativos,
            gananciaNeta: d.gananciaNeta,
            margenNeto: d.margenNeto,
            pedidos: d.pedidos,
        }));
    if (pnl.utilidadDiariaTotal) return { dias, total: pnl.utilidadDiariaTotal };
    const suma = (k: keyof DiaUtilidad) => dias.reduce((a, d) => a + Number(d[k] || 0), 0);
    const ventas = suma('ventasNetas');
    const bruta = suma('gananciaBruta');
    const neta = suma('gananciaNeta');
    const conVenta = dias.filter((d) => d.pedidos > 0).length;
    return {
        dias,
        total: {
            ventasNetas: ventas,
            costoMercaderia: suma('costoMercaderia'),
            gananciaBruta: bruta,
            margenBruto: ventas > 0 ? (bruta / ventas) * 100 : 0,
            gastosOperativos: suma('gastosOperativos'),
            gananciaNeta: neta,
            margenNeto: ventas > 0 ? (neta / ventas) * 100 : 0,
            pedidos: suma('pedidos'),
            diasConVenta: conVenta,
            diasSinVenta: dias.length - conVenta,
            ajustesSinDia: pnl.gananciaNeta - neta,
            gananciaNetaPeriodo: pnl.gananciaNeta,
        },
    };
}

/** Día con más ganancia neta entre los que tuvieron venta (null si ninguno). */
export function mejorDia(dias: DiaUtilidad[]): DiaUtilidad | null {
    return dias.reduce<DiaUtilidad | null>((m, d) => (d.pedidos > 0 && (!m || d.gananciaNeta > m.gananciaNeta) ? d : m), null);
}

/** Un par de céntimos es redondeo de sumar los días, no un ingreso o gasto. */
export const hayAjusteSinDia = (total: TotalUtilidad) => Math.abs(total.ajustesSinDia) >= 0.05;

// ─── Tarjetas KPI ─────────────────────────────────────────────────────────────

export interface KpiReporte {
    clave: 'ventas' | 'ingresos' | 'bruta' | 'gastos' | 'neta';
    titulo: string;
    valor: string;
    sub?: string;
}

/** Desglose del total "Gastos + compras": gastos registrados y compras sin producto. */
export function partesGastos(pnl: PnlResponse | null) {
    const comprasGasto = pnl?.comprasConsumo ?? 0;
    // Envíos (flete y motorizados): con Gastos de envío también suman al total.
    const enviosGasto = pnl?.gastosEnvioDespacho ?? 0;
    return { comprasGasto, enviosGasto, gastosRegistrados: (pnl?.gastosTotales ?? 0) - comprasGasto - enviosGasto };
}

export function etiquetaVariacion(periodo: PeriodoReporte): string {
    return periodo === 'mes' ? 'vs mes ant.' : periodo === 'dia' ? 'vs día ant.' : 'vs período ant.';
}

/** Las cinco tarjetas de arriba de la pantalla, con su valor y su subtítulo. */
export function kpisRentabilidad(pnl: PnlResponse | null, cantidadIngresos: number): KpiReporte[] {
    const { comprasGasto, enviosGasto, gastosRegistrados } = partesGastos(pnl);
    return [
        {
            clave: 'ventas',
            titulo: 'Ventas Netas',
            valor: formatCurrency(pnl?.ventasNetas ?? 0),
            sub: (pnl?.igvVentas ?? 0) > 0
                ? `Sin IGV · ${formatCurrency(pnl!.ventasConIgv ?? 0)} con IGV`
                : pnl?.criterioIgv === 'NINGUNO'
                    ? 'Ventas brutas (sin descontar IGV)'
                    : undefined,
        },
        {
            clave: 'ingresos',
            titulo: 'Ingresos Manuales',
            valor: formatCurrency(pnl?.otrosIngresos ?? 0),
            sub: (pnl?.otrosIngresos ?? 0) > 0
                ? `Suma a la ganancia · ${cantidadIngresos} registro${cantidadIngresos === 1 ? '' : 's'}`
                : 'Sin ingresos manuales este mes',
        },
        {
            clave: 'bruta',
            titulo: 'Ganancia Bruta',
            valor: formatCurrency(pnl?.gananciaBruta ?? 0),
            sub: pnl ? `Margen ${formatPercent(pnl.margenBruto)} · Costo real ${formatCurrency(pnl.costoMercaderia)}` : undefined,
        },
        {
            clave: 'gastos',
            titulo: 'Gastos + compras',
            valor: formatCurrency(pnl?.gastosTotales ?? 0),
            sub: pnl
                ? [
                    // Lo que suma el total, por separado: los gastos registrados
                    // (los del panel) y las compras sin producto (gasolina, comida…).
                    `Gastos op. ${formatCurrency(gastosRegistrados)}`,
                    comprasGasto > 0 ? `Compras ${formatCurrency(comprasGasto)}` : null,
                    enviosGasto > 0 ? `Envíos ${formatCurrency(enviosGasto)}` : null,
                    // Las facturas que la empresa no pagó: se dicen, pero no suman.
                    (pnl.comprasSoloIgv?.cantidad ?? 0) > 0
                        ? `Fuera: ${formatCurrency(pnl.comprasSoloIgv!.neto)} solo IGV`
                        : null,
                    // Viendo una sede: los gastos compartidos no se le cargan,
                    // pero hay que decir cuánto quedó fuera o el número engaña.
                    pnl.gastosEmpresa ? `${formatCurrency(pnl.gastosEmpresa)} de empresa no incluidos` : null,
                ].filter(Boolean).join(' · ')
                : 'Sin gastos registrados',
        },
        {
            clave: 'neta',
            titulo: 'Ganancia Neta Real',
            valor: formatCurrency(pnl?.gananciaNeta ?? 0),
            sub: (() => {
                if (!pnl) return undefined;
                const margen = `Margen ${formatPercent(pnl.margenNeto)}`;
                // La ganancia se calcula en NETO —las ventas entran sin IGV y
                // los gastos también—, así que el empresario no ve por ningún
                // lado el monto que sí entró a su cuenta. Se muestra igual que
                // en Ventas Netas: el mismo número con el IGV sumado, para que
                // los dos indicadores se lean con el mismo criterio.
                const igv = pnl.igvVentas ?? 0;
                if (igv <= 0) return margen;
                return `${margen} · ${formatCurrency(pnl.gananciaNeta + igv)} con IGV`;
            })(),
        },
    ];
}

// ─── Estado de resultados ─────────────────────────────────────────────────────

export interface FilaPnl {
    /** fila = concepto; seccion = subtítulo; resultado = total resaltado. */
    tipo: 'fila' | 'seccion' | 'resultado';
    label: string;
    valor?: number;
    margen?: number;
    /** Concepto que se resta o desglosa (va sangrado). */
    sangria?: boolean;
    /** Para el color del resultado: positivo (verde/azul) o pérdida (rojo). */
    tono?: 'ingresos' | 'bruta' | 'neta-positiva' | 'neta-negativa';
}

function tipoIngresoLabel(tipo: string): string {
    return TIPOS_INGRESO.find(t => t.key === tipo)?.label ?? tipo;
}

/** Mismas filas y en el mismo orden que la tabla "Estado de Resultados" (PnlTable). */
export function filasPnl(pnl: PnlResponse): FilaPnl[] {
    const filas: FilaPnl[] = [];
    const otrosIngresos = pnl.otrosIngresos ?? 0;
    const igvVentas = pnl.igvVentas ?? 0;
    const comprasConsumo = pnl.gastosPorCategoria.filter((g) => g.categoria === CATEGORIA_COMPRAS);
    const gastosOperativos = pnl.gastosPorCategoria.filter((g) => g.categoria !== CATEGORIA_COMPRAS);

    if (igvVentas > 0) {
        filas.push({ tipo: 'fila', label: 'Ventas totales (con IGV)', valor: pnl.ventasConIgv ?? pnl.ventasNetas + igvVentas });
        filas.push({
            tipo: 'fila',
            sangria: true,
            label: pnl.criterioIgv === 'TODOS'
                ? '− IGV incluido en las ventas (todos los documentos)'
                : '− IGV de facturas, boletas y notas de crédito/débito',
            valor: igvVentas,
        });
    }
    filas.push({ tipo: 'fila', label: igvVentas > 0 ? 'Ventas Netas (sin IGV)' : 'Ventas Netas', valor: pnl.ventasNetas });

    if (otrosIngresos > 0) {
        filas.push({ tipo: 'seccion', label: 'Otros Ingresos' });
        for (const i of pnl.otrosIngresosDetalle ?? []) {
            filas.push({ tipo: 'fila', sangria: true, label: `${tipoIngresoLabel(i.tipo)} — ${i.concepto}`, valor: i.monto });
        }
        filas.push({ tipo: 'resultado', tono: 'ingresos', label: 'Total Ingresos', valor: pnl.ventasNetas + otrosIngresos });
    }

    filas.push({ tipo: 'fila', sangria: true, label: 'Costo Real de Productos', valor: pnl.costoMercaderia });
    filas.push({ tipo: 'fila', sangria: true, label: 'Costo base vendido', valor: pnl.costoBaseProductos ?? 0 });
    filas.push({ tipo: 'fila', sangria: true, label: 'Costos fijos (envío/empaque)', valor: pnl.costosFijosProducto ?? 0 });
    filas.push({ tipo: 'resultado', tono: 'bruta', label: 'Ganancia Bruta', valor: pnl.gananciaBruta, margen: pnl.margenBruto });

    if (gastosOperativos.length > 0) {
        filas.push({ tipo: 'seccion', label: 'Gastos Operativos' });
        for (const g of gastosOperativos) {
            filas.push({
                tipo: 'fila',
                sangria: true,
                label: g.etiqueta ? `${getCategoriaLabel(g.categoria)} — ${g.etiqueta}` : getCategoriaLabel(g.categoria),
                valor: g.monto,
            });
        }
    }
    if (comprasConsumo.length > 0) {
        filas.push({ tipo: 'seccion', label: 'Compras de consumo (sin IGV)' });
        for (const g of comprasConsumo) {
            filas.push({ tipo: 'fila', sangria: true, label: g.etiqueta ? `Compra — ${g.etiqueta}` : 'Compra', valor: g.monto });
        }
    }

    filas.push({
        tipo: 'resultado',
        tono: pnl.gananciaNeta >= 0 ? 'neta-positiva' : 'neta-negativa',
        label: 'Ganancia Neta',
        valor: pnl.gananciaNeta,
        margen: pnl.margenNeto,
    });
    return filas;
}

/** Referencia de las barras de distribución: el monto más grande de la tabla. */
export function referenciaPnl(pnl: PnlResponse): number {
    return Math.max(pnl.ventasNetas + (pnl.otrosIngresos ?? 0), pnl.ventasConIgv ?? 0) || 1;
}

// ─── Gastos e ingresos registrados ────────────────────────────────────────────

/** Convierte un gasto a soles: si es USD usa su tipo de cambio; si no, el monto tal cual. */
export function gastoEnSoles(gasto: GastoOperativo): number {
    if (gasto.moneda === 'USD' && gasto.tipoCambio) {
        return Number(gasto.monto) * Number(gasto.tipoCambio);
    }
    return Number(gasto.monto);
}

/** Totales del panel de gastos: operativos, de caja chica y compras sin producto. */
export function resumenGastos(gastos: GastoOperativo[], comprasConsumo = 0) {
    const operativos = gastos.filter(g => !esGastoDeCaja(g));
    const deCaja = gastos.filter(esGastoDeCaja);
    const totalOperativos = operativos.reduce((sum, g) => sum + gastoEnSoles(g), 0);
    const totalCaja = deCaja.reduce((sum, g) => sum + gastoEnSoles(g), 0);
    return {
        operativos,
        deCaja,
        totalOperativos,
        totalCaja,
        comprasConsumo,
        total: totalOperativos + totalCaja + comprasConsumo,
    };
}

/** Totales del panel de ingresos: operacionales (suman a la ganancia) y de financiamiento. */
export function resumenIngresos(ingresos: IngresoManual[]) {
    const operacional = ingresos.filter(i => !esFinanciamiento(i.tipo)).reduce((s, i) => s + Number(i.monto), 0);
    const financiamiento = ingresos.filter(i => esFinanciamiento(i.tipo)).reduce((s, i) => s + Number(i.monto), 0);
    return { operacional, financiamiento, total: operacional + financiamiento };
}

// ─── Evolución ────────────────────────────────────────────────────────────────

/** Altura relativa (0–1) de cada barra del gráfico de evolución, contra el mayor valor. */
export function escalaEvolucion(evolucion: EvolucionPoint[]): number {
    const max = evolucion.reduce(
        (m, p) => Math.max(m, Math.abs(p.ventasNetas), Math.abs(p.gananciaBruta), Math.abs(p.gananciaNeta)),
        0,
    );
    return max || 1;
}

// ─── Encabezado y archivo ─────────────────────────────────────────────────────

/** "01/11/2026 al 30/11/2026" (o una sola fecha si el período es un día). */
export function rangoLegible(fi: string, ff: string): string {
    const f = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
    return fi === ff ? f(fi) : `${f(fi)} al ${f(ff)}`;
}

/** Período como lo lee el selector: "Noviembre 2026", "03/11/2026" o un rango. */
export function tituloPeriodo(periodo: PeriodoReporte, mes: number, anio: number, fi: string, ff: string): string {
    if (periodo === 'mes') return `${getMesFullLabel(mes)} ${anio}`;
    return rangoLegible(fi, ff);
}

/** Nombre del PDF: período y, si se filtró, la sede (sin tildes ni espacios). */
export function nombreArchivoReporte(fi: string, ff: string, sedeNombre?: string | null): string {
    const slug = (s: string) => s
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const sede = sedeNombre && sedeNombre !== 'Todas las sedes' ? `-${slug(sedeNombre)}` : '';
    const periodo = fi === ff ? fi : `${fi}_a_${ff}`;
    return `analisis-financiero-${periodo}${sede}.pdf`;
}

/**
 * Logo de la empresa como data URL, que es lo que @react-pdf dibuja sin
 * depender de CORS. Acepta base64 suelto, data URL o URL (firmada de S3).
 * Si no se puede leer, el reporte sale sin logo: nunca debe frenar la descarga.
 */
export async function logoComoDataUrl(raw?: string | null, fetcher: typeof fetch = fetch): Promise<string | undefined> {
    const t = String(raw ?? '').trim();
    if (!t) return undefined;
    if (t.startsWith('data:')) return t;
    if (!/^https?:\/\//i.test(t)) {
        return `data:${t.startsWith('/9j/') ? 'image/jpeg' : 'image/png'};base64,${t}`;
    }
    try {
        const resp = await fetcher(t);
        if (!resp.ok) return undefined;
        const blob = await resp.blob();
        // @react-pdf solo dibuja PNG y JPG: un SVG o WebP rompería el documento.
        if (!/^image\/(png|jpe?g)$/i.test(blob.type)) return undefined;
        return await new Promise<string | undefined>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
            reader.onerror = () => resolve(undefined);
            reader.readAsDataURL(blob);
        });
    } catch {
        return undefined;
    }
}
