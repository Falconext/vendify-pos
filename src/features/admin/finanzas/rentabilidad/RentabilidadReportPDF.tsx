import { Document, Page, Text, View, StyleSheet, Font, Image } from '@react-pdf/renderer';
import { BRAND } from '@/lib/branding';
import {
    PnlResponse,
    GastoOperativo,
    IngresoManual,
    EvolucionPoint,
    MEDIOS_PAGO_GASTO,
    TIPOS_INGRESO,
    esFinanciamiento,
    formatCurrency,
    formatDate,
    formatMonto,
    formatPercent,
    getCategoriaLabel,
    getMesLabel,
} from './RentabilidadModel';
import {
    PeriodoReporte,
    diasDe,
    escalaEvolucion,
    etiquetaDia,
    etiquetaVariacion,
    filasPnl,
    gastoEnSoles,
    hayAjusteSinDia,
    kpisRentabilidad,
    mejorDia,
    monto,
    pct,
    referenciaPnl,
    resumenGastos,
    resumenIngresos,
} from './reporteRentabilidad';

// Misma fuente que los demás reportes de Finanzas (Flujo, Categorías, Conciliación).
Font.register({
    family: 'Roboto',
    fonts: [
        { src: 'https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Mu4mxP.ttf', fontWeight: 'normal' },
        { src: 'https://fonts.gstatic.com/s/roboto/v30/KFOlCnqEu92Fr1MmWUlfBBc9.ttf', fontWeight: 'bold' },
    ],
});
// Sin guiones de corte: un monto partido en dos líneas se lee mal.
Font.registerHyphenationCallback((word) => [word]);

const TINTA = '#111827';
const GRIS = '#6B7280';
const GRIS_CLARO = '#9CA3AF';
const BORDE = '#E5E7EB';
const ACENTO = '#4F46E5';
const VERDE = '#059669';
const ROJO = '#E11D48';

const styles = StyleSheet.create({
    page: { fontFamily: 'Roboto', fontSize: 8, color: TINTA, backgroundColor: '#FFFFFF', paddingTop: 32, paddingHorizontal: 32, paddingBottom: 48 },

    // ─── Encabezado ─────────────────────────────────────────────────────────────
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 12, marginBottom: 12, borderBottomWidth: 2, borderBottomColor: TINTA },
    empresaBox: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: '55%' },
    logo: { width: 46, height: 46, objectFit: 'contain' },
    empresaNombre: { fontSize: 11, fontWeight: 'bold' },
    empresaMeta: { fontSize: 7.5, color: GRIS, marginTop: 2 },
    tituloBox: { alignItems: 'flex-end', maxWidth: '45%' },
    titulo: { fontSize: 16, fontWeight: 'bold', textAlign: 'right' },
    subtitulo: { fontSize: 8, color: GRIS, marginTop: 2, textAlign: 'right' },
    periodo: { fontSize: 9.5, fontWeight: 'bold', marginTop: 6, textAlign: 'right' },
    meta: { fontSize: 7.5, color: GRIS, marginTop: 2, textAlign: 'right' },
    generado: { fontSize: 6.5, color: GRIS_CLARO, marginTop: 3, textAlign: 'right' },

    aviso: { flexDirection: 'row', borderWidth: 1, borderColor: '#FDE68A', backgroundColor: '#FFFBEB', borderRadius: 4, padding: 7, marginBottom: 10 },
    avisoTexto: { fontSize: 7.5, color: '#92400E', lineHeight: 1.35 },

    // ─── Tarjetas KPI ───────────────────────────────────────────────────────────
    kpiRow: { flexDirection: 'row', gap: 6 },
    kpi: { flex: 1, borderWidth: 1, borderColor: BORDE, borderRadius: 5, padding: 8 },
    kpiLabel: { fontSize: 6.5, color: GRIS, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 4 },
    kpiValor: { fontSize: 11.5, fontWeight: 'bold' },
    kpiSub: { fontSize: 6.3, color: GRIS, marginTop: 3, lineHeight: 1.3 },
    kpiDestacadoTexto: { color: '#FFFFFF' },
    kpiDestacadoSub: { color: '#FFFFFF', opacity: 0.85 },
    badge: { alignSelf: 'flex-start', marginTop: 4, paddingVertical: 1.5, paddingHorizontal: 4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
    badgeTexto: { fontSize: 6.3, color: '#FFFFFF', fontWeight: 'bold' },

    // ─── Secciones ──────────────────────────────────────────────────────────────
    section: { fontSize: 9, fontWeight: 'bold', color: '#374151', marginTop: 16, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: '#D1D5DB', textTransform: 'uppercase', letterSpacing: 0.5 },
    sectionNota: { fontSize: 7, color: GRIS, marginTop: -2, marginBottom: 6 },

    // ─── Estado de resultados ───────────────────────────────────────────────────
    pnlHead: { flexDirection: 'row', paddingVertical: 4, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: BORDE },
    pnlTh: { fontSize: 6.5, color: GRIS_CLARO, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.3 },
    pnlRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 3.5, paddingHorizontal: 6, borderBottomWidth: 0.5, borderBottomColor: '#F3F4F6' },
    pnlSeccion: { paddingTop: 7, paddingBottom: 2, paddingHorizontal: 6 },
    pnlSeccionTexto: { fontSize: 6.8, fontWeight: 'bold', color: GRIS_CLARO, textTransform: 'uppercase', letterSpacing: 0.4 },
    pnlResultado: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, paddingHorizontal: 6, borderRadius: 4, marginTop: 3, marginBottom: 2 },
    cConcepto: { flex: 1, paddingRight: 6 },
    cBarra: { width: 110, paddingRight: 10 },
    cPct: { width: 42, textAlign: 'right' },
    cMonto: { width: 82, textAlign: 'right' },
    barraFondo: { height: 4, borderRadius: 2, backgroundColor: '#F3F4F6' },
    barra: { height: 4, borderRadius: 2 },
    nota: { fontSize: 6.8, color: GRIS_CLARO, paddingHorizontal: 6, paddingTop: 3 },

    // ─── Cajas de detalle ───────────────────────────────────────────────────────
    caja: { borderWidth: 1, borderRadius: 5, padding: 8, marginTop: 8 },
    cajaTitulo: { fontSize: 7.5, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 5 },
    lineaKV: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 1.5 },
    kvLabel: { fontSize: 7.5, color: '#374151' },
    kvValor: { fontSize: 7.5, fontWeight: 'bold' },
    cajaTexto: { fontSize: 7, color: '#374151', lineHeight: 1.35, marginTop: 4 },

    // ─── Tablas ─────────────────────────────────────────────────────────────────
    tableHeader: { flexDirection: 'row', backgroundColor: TINTA, paddingVertical: 4.5, paddingHorizontal: 6, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
    th: { color: '#FFFFFF', fontSize: 6.5, fontWeight: 'bold' },
    row: { flexDirection: 'row', paddingVertical: 3.2, paddingHorizontal: 6, borderBottomWidth: 0.5, borderBottomColor: '#F3F4F6' },
    alt: { backgroundColor: '#F9FAFB' },
    td: { fontSize: 7, color: '#374151' },
    tdApagado: { color: '#C4C9D2' },
    tdSub: { fontSize: 6, color: GRIS_CLARO, marginTop: 1 },
    bold: { fontWeight: 'bold', color: TINTA },
    totalRow: { flexDirection: 'row', paddingVertical: 4, paddingHorizontal: 6, borderTopWidth: 1.2, borderTopColor: TINTA, backgroundColor: '#F3F4F6' },
    right: { textAlign: 'right' },
    vacio: { fontSize: 7, color: GRIS_CLARO, paddingVertical: 6, paddingHorizontal: 6 },

    // ─── Gráfico de evolución ───────────────────────────────────────────────────
    chart: { flexDirection: 'row', alignItems: 'flex-end', height: 120, borderBottomWidth: 1, borderBottomColor: '#D1D5DB', paddingHorizontal: 4, gap: 10 },
    chartGrupo: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, height: '100%' },
    chartBarra: { width: 13, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
    chartEjes: { flexDirection: 'row', paddingHorizontal: 4, gap: 10, marginTop: 3 },
    chartEje: { flex: 1, fontSize: 6.8, color: GRIS, textAlign: 'center' },
    leyenda: { flexDirection: 'row', gap: 12, marginBottom: 6 },
    leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    leyendaPunto: { width: 7, height: 7, borderRadius: 2 },
    leyendaTexto: { fontSize: 7, color: GRIS },

    // ─── Pie ────────────────────────────────────────────────────────────────────
    footer: { position: 'absolute', bottom: 20, left: 32, right: 32, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#D1D5DB', paddingTop: 5 },
    footerText: { fontSize: 6.8, color: GRIS_CLARO },
});

// Colores del gráfico de evolución: mismos tonos que la pantalla (violeta mono).
const SERIES_EVOLUCION = [
    { clave: 'ventasNetas' as const, label: 'Ventas Netas', color: '#7551FF' },
    { clave: 'gananciaBruta' as const, label: 'Ganancia Bruta', color: '#94A3B8' },
    { clave: 'gananciaNeta' as const, label: 'Ganancia Neta', color: '#9E8CFF' },
];

function colorResultado(tono?: string): string {
    if (tono === 'ingresos') return '#14B8A6';
    if (tono === 'bruta') return '#3B82F6';
    if (tono === 'neta-negativa') return ROJO;
    return '#10B981';
}

function medioPagoLabel(key?: string | null): string | null {
    if (!key) return null;
    return MEDIOS_PAGO_GASTO.find(m => m.key === key)?.label ?? key;
}

function fechaGasto(g: GastoOperativo): string {
    if (!g.fecha && !g.fechaInicio) return '—';
    if (g.recurrenteDiario) {
        const desde = formatDate(g.fechaInicio ?? g.fecha ?? '');
        return g.fechaFin ? `${desde} al ${formatDate(g.fechaFin)} · diario` : `Desde ${desde} · diario`;
    }
    return formatDate(g.fecha ?? '');
}

export interface RentabilidadReportPDFProps {
    pnl: PnlResponse;
    evolucion: EvolucionPoint[];
    gastos: GastoOperativo[];
    ingresos: IngresoManual[];
    valorInventario: number | null;
    periodo: PeriodoReporte;
    /** "Noviembre 2026", "03/11/2026" o "01/11/2026 al 15/11/2026". */
    periodoTitulo: string;
    /** Fechas exactas del período (siempre se imprimen). */
    rangoTexto: string;
    /** Mes de la lista de gastos, cuando el período no es un mes completo. */
    mesListaGastos?: string;
    sedeNombre?: string | null;
    sedeFiltrada: boolean;
    empresa: { nombre?: string; ruc?: string; direccion?: string } | null;
    logo?: string;
}

export function RentabilidadReportPDF(props: RentabilidadReportPDFProps) {
    const {
        pnl, evolucion, gastos, ingresos, valorInventario, periodo, periodoTitulo, rangoTexto,
        mesListaGastos, sedeNombre, sedeFiltrada, empresa, logo,
    } = props;
    const generado = new Date().toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
    const kpis = kpisRentabilidad(pnl, ingresos.length);
    const filas = filasPnl(pnl);
    const ref = referenciaPnl(pnl);
    const { dias, total } = diasDe(pnl);
    const mejor = mejorDia(dias);
    const hayAjuste = hayAjusteSinDia(total);
    const resGastos = resumenGastos(gastos, pnl.comprasConsumo ?? 0);
    const listaGastos = [...resGastos.operativos, ...resGastos.deCaja];
    const resIngresos = resumenIngresos(ingresos);
    const comprasSP = pnl.comprasSinProducto ?? [];
    const productosSinCosto = pnl.productosSinCosto ?? [];
    const igv = pnl.igvSunat;
    const escala = escalaEvolucion(evolucion);
    const neta = pnl.gananciaNeta >= 0;
    const variacion = pnl.comparacion?.variacionPorcentaje ?? null;

    return (
        <Document title={`Análisis Financiero — ${periodoTitulo}`} author={empresa?.nombre ?? BRAND.name}>
            <Page size="A4" style={styles.page}>
                {/* ── Encabezado ── */}
                <View style={styles.header}>
                    <View style={styles.empresaBox}>
                        {logo && <Image src={logo} style={styles.logo} />}
                        <View>
                            <Text style={styles.empresaNombre}>{empresa?.nombre ?? 'Empresa'}</Text>
                            {empresa?.ruc && <Text style={styles.empresaMeta}>RUC: {empresa.ruc}</Text>}
                            {empresa?.direccion && <Text style={styles.empresaMeta}>{empresa.direccion}</Text>}
                        </View>
                    </View>
                    <View style={styles.tituloBox}>
                        <Text style={styles.titulo}>Análisis Financiero</Text>
                        <Text style={styles.subtitulo}>Rentabilidad P&amp;L · Estado de resultados</Text>
                        <Text style={styles.periodo}>{periodoTitulo}</Text>
                        {periodoTitulo !== rangoTexto && <Text style={styles.meta}>{rangoTexto}</Text>}
                        <Text style={styles.meta}>Sede: {sedeNombre || 'Todas las sedes'}</Text>
                        <Text style={styles.generado}>Generado: {generado}</Text>
                    </View>
                </View>

                {sedeFiltrada && (
                    <View style={styles.aviso}>
                        <Text style={styles.avisoTexto}>
                            Mostrando {sedeNombre}. Los gastos marcados como "toda la empresa" (alquiler central, contador) no se le cargan a esta sede; se informan aparte en Gastos + compras.
                        </Text>
                    </View>
                )}

                {/* ── Resumen (las cinco tarjetas de la pantalla) ── */}
                <View style={styles.kpiRow}>
                    {kpis.map((k) => {
                        const destacado = k.clave === 'neta';
                        return (
                            <View
                                key={k.clave}
                                style={destacado ? [styles.kpi, { backgroundColor: neta ? '#10B981' : ROJO, borderColor: neta ? '#10B981' : ROJO }] : styles.kpi}
                            >
                                <Text style={destacado ? [styles.kpiLabel, styles.kpiDestacadoSub] : styles.kpiLabel}>{k.titulo}</Text>
                                <Text style={destacado ? [styles.kpiValor, styles.kpiDestacadoTexto] : styles.kpiValor}>{k.valor}</Text>
                                {k.sub && <Text style={destacado ? [styles.kpiSub, styles.kpiDestacadoSub] : styles.kpiSub}>{k.sub}</Text>}
                                {destacado && variacion !== null && (
                                    <View style={styles.badge}>
                                        <Text style={styles.badgeTexto}>
                                            {variacion >= 0 ? '+' : '−'}{formatPercent(variacion)} {etiquetaVariacion(periodo)}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        );
                    })}
                </View>

                {/* ── Estado de resultados ── */}
                <Text style={styles.section}>Estado de resultados</Text>
                <View style={styles.pnlHead}>
                    <Text style={[styles.pnlTh, styles.cConcepto]}>Concepto</Text>
                    <Text style={[styles.pnlTh, styles.cBarra]}>Distribución</Text>
                    <Text style={[styles.pnlTh, styles.cPct]}>%</Text>
                    <Text style={[styles.pnlTh, styles.cMonto]}>Monto</Text>
                </View>
                {filas.map((f, i) => {
                    if (f.tipo === 'seccion') {
                        return (
                            <View key={i} style={styles.pnlSeccion} wrap={false}>
                                <Text style={styles.pnlSeccionTexto}>{f.label}</Text>
                            </View>
                        );
                    }
                    const ancho = `${Math.min(100, (Math.abs(f.valor ?? 0) / ref) * 100)}%`;
                    if (f.tipo === 'resultado') {
                        return (
                            <View key={i} style={[styles.pnlResultado, { backgroundColor: colorResultado(f.tono) }]} wrap={false}>
                                <Text style={[styles.cConcepto, { fontSize: 8, fontWeight: 'bold', color: '#FFFFFF' }]}>{f.label}</Text>
                                <View style={styles.cBarra}>
                                    <View style={[styles.barraFondo, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
                                        <View style={[styles.barra, { width: ancho, backgroundColor: 'rgba(255,255,255,0.65)' }]} />
                                    </View>
                                </View>
                                <Text style={[styles.cPct, { fontSize: 7, color: '#FFFFFF' }]}>{f.margen !== undefined ? formatPercent(f.margen) : ''}</Text>
                                <Text style={[styles.cMonto, { fontSize: 8.5, fontWeight: 'bold', color: '#FFFFFF' }]}>{formatCurrency(f.valor ?? 0)}</Text>
                            </View>
                        );
                    }
                    return (
                        <View key={i} style={styles.pnlRow} wrap={false}>
                            <Text style={[styles.cConcepto, { fontSize: 7.8, color: '#374151', paddingLeft: f.sangria ? 10 : 0 }]}>{f.label}</Text>
                            <View style={styles.cBarra}>
                                <View style={styles.barraFondo}>
                                    <View style={[styles.barra, { width: ancho, backgroundColor: f.sangria ? '#A5B4FC' : ACENTO }]} />
                                </View>
                            </View>
                            <Text style={styles.cPct} />
                            <Text style={[styles.cMonto, { fontSize: 7.8, fontWeight: 'bold' }]}>{formatCurrency(f.valor ?? 0)}</Text>
                        </View>
                    );
                })}
                {pnl.criterioIgvLabel && (
                    <Text style={styles.nota}>Criterio de IGV: {pnl.criterioIgvLabel}.</Text>
                )}
                {(pnl.comprasConsumoIgv ?? 0) > 0 && (
                    <Text style={styles.nota}>
                        Compras de consumo: {pnl.comprasConsumoCantidad ?? 0} compra{(pnl.comprasConsumoCantidad ?? 0) === 1 ? '' : 's'} · IGV {formatCurrency(pnl.comprasConsumoIgv ?? 0)} es crédito fiscal, no se resta.
                    </Text>
                )}

                {productosSinCosto.length > 0 && (
                    <View style={[styles.caja, { borderColor: '#FDE68A', backgroundColor: '#FFFBEB' }]} wrap={false}>
                        <Text style={[styles.cajaTitulo, { color: '#92400E' }]}>
                            {productosSinCosto.length === 1
                                ? '1 producto vendido sin costo registrado'
                                : `${productosSinCosto.length} productos vendidos sin costo registrado`}
                        </Text>
                        {productosSinCosto.slice(0, 5).map((p) => (
                            <View key={p.productoId} style={styles.lineaKV}>
                                <Text style={[styles.kvLabel, { color: '#92400E' }]}>{p.nombre}</Text>
                                <Text style={[styles.kvLabel, { color: '#92400E' }]}>{p.unidades} und · {formatCurrency(p.ingreso)}</Text>
                            </View>
                        ))}
                        {productosSinCosto.length > 5 && (
                            <Text style={[styles.cajaTexto, { color: '#92400E' }]}>y {productosSinCosto.length - 5} más…</Text>
                        )}
                        <Text style={[styles.cajaTexto, { color: '#92400E' }]}>
                            Entran al cálculo con costo S/ 0, así que la ganancia real es menor.
                        </Text>
                    </View>
                )}

                {igv && (igv.cobrado > 0 || igv.creditoCompras > 0) && (
                    <View style={[styles.caja, { borderColor: '#BAE6FD', backgroundColor: '#F0F9FF' }]} wrap={false}>
                        <Text style={[styles.cajaTitulo, { color: '#0369A1' }]}>IGV del mes con SUNAT (no afecta la ganancia)</Text>
                        <View style={styles.lineaKV}>
                            <Text style={styles.kvLabel}>IGV cobrado en facturas y boletas</Text>
                            <Text style={styles.kvValor}>{formatCurrency(igv.cobrado)}</Text>
                        </View>
                        <View style={styles.lineaKV}>
                            <Text style={styles.kvLabel}>– Crédito fiscal de compras con factura ({igv.comprasConFactura} factura{igv.comprasConFactura === 1 ? '' : 's'})</Text>
                            <Text style={[styles.kvValor, { color: VERDE }]}>–{formatCurrency(igv.creditoCompras)}</Text>
                        </View>
                        <View style={[styles.lineaKV, { borderTopWidth: 0.8, borderTopColor: '#BAE6FD', marginTop: 2, paddingTop: 3 }]}>
                            <Text style={[styles.kvLabel, styles.bold]}>IGV a pagar este mes</Text>
                            <Text style={[styles.kvValor, { color: igv.aPagar > 0 ? ROJO : VERDE }]}>{formatCurrency(igv.aPagar)}</Text>
                        </View>
                        {igv.saldoAFavor > 0 && (
                            <View style={styles.lineaKV}>
                                <Text style={styles.kvLabel}>Crédito a favor para el siguiente mes</Text>
                                <Text style={styles.kvValor}>{formatCurrency(igv.saldoAFavor)}</Text>
                            </View>
                        )}
                        {igv.ahorro > 0 && (
                            <Text style={styles.cajaTexto}>
                                Sin las facturas de compra habrías pagado {formatCurrency(igv.cobrado)} de IGV; con ellas pagas {formatCurrency(igv.aPagar)}: te ahorraste {formatCurrency(igv.ahorro)}.
                            </Text>
                        )}
                    </View>
                )}

                {!!valorInventario && (
                    <View style={[styles.caja, { borderColor: '#BAE6FD' }]} wrap={false}>
                        <Text style={[styles.kvLabel, styles.bold]}>
                            Mercadería comprada y aún sin vender: {formatCurrency(valorInventario)}
                        </Text>
                        <Text style={styles.cajaTexto}>
                            No aparece como gasto: el costo de una compra recién se descuenta cuando el producto se vende ("Costo Real de Productos"). Es una foto del inventario actual.
                        </Text>
                    </View>
                )}

                {/* ── Gastos registrados ── */}
                <View wrap={false}>
                    <Text style={styles.section}>Gastos operativos</Text>
                    {mesListaGastos && <Text style={styles.sectionNota}>Lista del mes de {mesListaGastos}, igual que en pantalla.</Text>}
                    <View style={styles.tableHeader}>
                        <Text style={[styles.th, { width: '40%' }]}>Concepto</Text>
                        <Text style={[styles.th, { width: '22%' }]}>Fecha</Text>
                        <Text style={[styles.th, { width: '18%' }]}>Medio / origen</Text>
                        <Text style={[styles.th, styles.right, { width: '20%' }]}>Monto</Text>
                    </View>
                    {listaGastos.length === 0 && <Text style={styles.vacio}>Sin gastos registrados.</Text>}
                </View>
                {listaGastos.map((g, i) => {
                    const deCaja = resGastos.deCaja.includes(g);
                    return (
                        <View key={`${g.origen ?? 'OP'}-${g.id}`} style={[styles.row, i % 2 ? styles.alt : {}]} wrap={false}>
                            <View style={{ width: '40%', paddingRight: 4 }}>
                                <Text style={[styles.td, styles.bold]}>{g.etiqueta || getCategoriaLabel(g.categoria)}</Text>
                                <Text style={styles.tdSub}>
                                    {[g.etiqueta ? getCategoriaLabel(g.categoria) : null, g.proveedor, g.numeroDocumento].filter(Boolean).join(' · ') || ' '}
                                </Text>
                            </View>
                            <Text style={[styles.td, { width: '22%' }]}>{fechaGasto(g)}</Text>
                            <Text style={[styles.td, { width: '18%' }]}>{deCaja ? 'Caja chica' : (medioPagoLabel(g.medioPago) ?? '—')}</Text>
                            <View style={{ width: '20%' }}>
                                <Text style={[styles.td, styles.right, styles.bold]}>{formatMonto(Number(g.monto), g.moneda)}</Text>
                                {g.moneda === 'USD' && g.tipoCambio && (
                                    <Text style={[styles.tdSub, styles.right]}>≈ {formatCurrency(gastoEnSoles(g))}</Text>
                                )}
                            </View>
                        </View>
                    );
                })}
                {(listaGastos.length > 0 || resGastos.comprasConsumo > 0) && (
                    <View wrap={false} style={{ marginTop: 4 }}>
                        <View style={styles.lineaKV}>
                            <Text style={styles.kvLabel}>Gastos operativos</Text>
                            <Text style={styles.kvValor}>{formatCurrency(resGastos.totalOperativos)}</Text>
                        </View>
                        {resGastos.deCaja.length > 0 && (
                            <View style={styles.lineaKV}>
                                <Text style={styles.kvLabel}>Gastos de caja chica</Text>
                                <Text style={styles.kvValor}>{formatCurrency(resGastos.totalCaja)}</Text>
                            </View>
                        )}
                        {resGastos.comprasConsumo > 0 && (
                            <View style={styles.lineaKV}>
                                <Text style={styles.kvLabel}>Compras sin producto</Text>
                                <Text style={styles.kvValor}>{formatCurrency(resGastos.comprasConsumo)}</Text>
                            </View>
                        )}
                        <View style={[styles.lineaKV, { borderTopWidth: 1, borderTopColor: BORDE, marginTop: 2, paddingTop: 3 }]}>
                            <Text style={[styles.kvLabel, styles.bold]}>Total del periodo</Text>
                            <Text style={[styles.kvValor, { fontSize: 8.5 }]}>{formatCurrency(resGastos.total)}</Text>
                        </View>
                    </View>
                )}

                {/* ── Compras sin producto ── */}
                {comprasSP.length > 0 && (
                    <>
                        <View wrap={false}>
                            <Text style={styles.section}>Compras sin producto</Text>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.th, { width: '38%' }]}>Proveedor</Text>
                                <Text style={[styles.th, { width: '22%' }]}>Documento</Text>
                                <Text style={[styles.th, { width: '14%' }]}>Fecha</Text>
                                <Text style={[styles.th, { width: '12%' }]}>Tipo</Text>
                                <Text style={[styles.th, styles.right, { width: '14%' }]}>Neto</Text>
                            </View>
                        </View>
                        {comprasSP.map((c, i) => (
                            <View key={c.id} style={[styles.row, i % 2 ? styles.alt : {}]} wrap={false}>
                                <Text style={[styles.td, { width: '38%' }, c.soloCreditoIgv ? styles.tdApagado : styles.bold]}>{c.proveedor}</Text>
                                <Text style={[styles.td, { width: '22%' }]}>{c.documento}</Text>
                                <Text style={[styles.td, { width: '14%' }]}>{formatDate(c.fecha)}</Text>
                                <Text style={[styles.td, { width: '12%' }]}>{c.soloCreditoIgv ? 'Solo IGV' : 'Gasto'}</Text>
                                <Text style={[styles.td, styles.right, { width: '14%' }, c.soloCreditoIgv ? styles.tdApagado : styles.bold]}>{formatCurrency(c.neto)}</Text>
                            </View>
                        ))}
                        <Text style={styles.nota}>Las marcadas "Solo IGV" no suman a los gastos: solo se registran por su crédito fiscal.</Text>
                    </>
                )}

                {/* ── Ingresos manuales ── */}
                {ingresos.length > 0 && (
                    <>
                        <View wrap={false}>
                            <Text style={styles.section}>Ingresos manuales</Text>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.th, { width: '46%' }]}>Concepto</Text>
                                <Text style={[styles.th, { width: '20%' }]}>Tipo</Text>
                                <Text style={[styles.th, { width: '16%' }]}>Fecha</Text>
                                <Text style={[styles.th, styles.right, { width: '18%' }]}>Monto</Text>
                            </View>
                        </View>
                        {ingresos.map((ing, i) => (
                            <View key={ing.id} style={[styles.row, i % 2 ? styles.alt : {}]} wrap={false}>
                                <Text style={[styles.td, styles.bold, { width: '46%' }]}>{ing.concepto}</Text>
                                <Text style={[styles.td, { width: '20%' }]}>
                                    {TIPOS_INGRESO.find(t => t.key === ing.tipo)?.label ?? ing.tipo}
                                    {esFinanciamiento(ing.tipo) ? ' (financ.)' : ''}
                                </Text>
                                <Text style={[styles.td, { width: '16%' }]}>{ing.fecha ? formatDate(ing.fecha) : '—'}</Text>
                                <Text style={[styles.td, styles.right, styles.bold, { width: '18%' }]}>{formatCurrency(Number(ing.monto))}</Text>
                            </View>
                        ))}
                        <View wrap={false} style={{ marginTop: 4 }}>
                            {resIngresos.financiamiento > 0 && (
                                <View style={styles.lineaKV}>
                                    <Text style={styles.kvLabel}>Financiamiento (no suma a la ganancia)</Text>
                                    <Text style={styles.kvValor}>{formatCurrency(resIngresos.financiamiento)}</Text>
                                </View>
                            )}
                            <View style={styles.lineaKV}>
                                <Text style={styles.kvLabel}>Operacionales (suman a la ganancia)</Text>
                                <Text style={styles.kvValor}>{formatCurrency(resIngresos.operacional)}</Text>
                            </View>
                            <View style={[styles.lineaKV, { borderTopWidth: 1, borderTopColor: BORDE, marginTop: 2, paddingTop: 3 }]}>
                                <Text style={[styles.kvLabel, styles.bold]}>Total</Text>
                                <Text style={[styles.kvValor, { fontSize: 8.5 }]}>{formatCurrency(resIngresos.total)}</Text>
                            </View>
                        </View>
                    </>
                )}

                {/* ── Utilidad por día ── */}
                {dias.length > 0 && (
                    <>
                        <View wrap={false}>
                            <Text style={styles.section}>Utilidad por día</Text>
                            <Text style={styles.sectionNota}>
                                {total.diasConVenta} con venta · {total.diasSinVenta} sin venta
                                {mejor ? ` · Mejor día: ${etiquetaDia(mejor.fecha).semana} ${etiquetaDia(mejor.fecha).dia} con ${monto(mejor.gananciaNeta)} de ganancia neta` : ''}
                            </Text>
                            <View style={styles.tableHeader}>
                                <Text style={[styles.th, { width: '15%' }]}>Día</Text>
                                <Text style={[styles.th, styles.right, { width: '7%' }]}>Ventas</Text>
                                <Text style={[styles.th, styles.right, { width: '13%' }]}>Ventas netas</Text>
                                <Text style={[styles.th, styles.right, { width: '13%' }]}>Costo vendido</Text>
                                <Text style={[styles.th, styles.right, { width: '13%' }]}>Ganancia bruta</Text>
                                <Text style={[styles.th, styles.right, { width: '7%' }]}>Margen</Text>
                                <Text style={[styles.th, styles.right, { width: '11%' }]}>Gastos</Text>
                                <Text style={[styles.th, styles.right, { width: '13%' }]}>Ganancia neta</Text>
                                <Text style={[styles.th, styles.right, { width: '8%' }]}>Margen neto</Text>
                            </View>
                        </View>
                        {dias.map((d, i) => {
                            const { dia, semana } = etiquetaDia(d.fecha);
                            const vacio = d.pedidos === 0 && d.gastosOperativos === 0 && d.ventasNetas === 0;
                            const celda = vacio ? [styles.td, styles.tdApagado] : [styles.td];
                            return (
                                <View key={d.fecha} style={[styles.row, i % 2 ? styles.alt : {}]} wrap={false}>
                                    <Text style={[...celda, { width: '15%' }]}>{semana.toUpperCase()} {dia}</Text>
                                    <Text style={[...celda, styles.right, { width: '7%' }]}>{d.pedidos}</Text>
                                    <Text style={[...celda, styles.right, { width: '13%' }]}>{monto(d.ventasNetas)}</Text>
                                    <Text style={[...celda, styles.right, { width: '13%' }]}>{monto(d.costoMercaderia)}</Text>
                                    <Text style={[...celda, styles.right, { width: '13%' }]}>{monto(d.gananciaBruta)}</Text>
                                    <Text style={[...celda, styles.right, { width: '7%' }]}>{d.ventasNetas ? pct(d.margenBruto) : '—'}</Text>
                                    <Text style={[...celda, styles.right, { width: '11%' }]}>{monto(d.gastosOperativos)}</Text>
                                    <Text style={[...celda, styles.right, { width: '13%', fontWeight: 'bold' }, vacio ? {} : { color: d.gananciaNeta < 0 ? ROJO : VERDE }]}>{monto(d.gananciaNeta)}</Text>
                                    <Text style={[...celda, styles.right, { width: '8%' }]}>{d.ventasNetas ? pct(d.margenNeto) : '—'}</Text>
                                </View>
                            );
                        })}
                        <View style={styles.totalRow} wrap={false}>
                            <Text style={[styles.td, styles.bold, { width: '15%' }]}>Total días</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '7%' }]}>{total.pedidos}</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '13%' }]}>{monto(total.ventasNetas)}</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '13%' }]}>{monto(total.costoMercaderia)}</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '13%' }]}>{monto(total.gananciaBruta)}</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '7%' }]}>{pct(total.margenBruto)}</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '11%' }]}>{monto(total.gastosOperativos)}</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '13%', color: total.gananciaNeta < 0 ? ROJO : VERDE }]}>{monto(total.gananciaNeta)}</Text>
                            <Text style={[styles.td, styles.bold, styles.right, { width: '8%' }]}>{pct(total.margenNeto)}</Text>
                        </View>
                        {hayAjuste && (
                            <View wrap={false}>
                                <View style={styles.row}>
                                    <Text style={[styles.td, { width: '79%' }]}>Otros ingresos y gastos del período sin día</Text>
                                    <Text style={[styles.td, styles.right, { width: '13%' }]}>{monto(total.ajustesSinDia)}</Text>
                                </View>
                                <View style={styles.row}>
                                    <Text style={[styles.td, styles.bold, { width: '79%' }]}>Ganancia neta del período</Text>
                                    <Text style={[styles.td, styles.bold, styles.right, { width: '13%', color: total.gananciaNetaPeriodo < 0 ? ROJO : VERDE }]}>{monto(total.gananciaNetaPeriodo)}</Text>
                                </View>
                            </View>
                        )}
                        <Text style={styles.nota}>{pnl.criterioIgvLabel ? `${pnl.criterioIgvLabel}. ` : ''}El costo es el costo promedio de compra de cada producto.</Text>
                    </>
                )}

                {/* ── Evolución (gráfico + tabla) ── */}
                {evolucion.length > 0 && (
                    <View wrap={false}>
                        <Text style={styles.section}>Evolución financiera · últimos {evolucion.length} meses</Text>
                        <View style={styles.leyenda}>
                            {SERIES_EVOLUCION.map((s) => (
                                <View key={s.clave} style={styles.leyendaItem}>
                                    <View style={[styles.leyendaPunto, { backgroundColor: s.color }]} />
                                    <Text style={styles.leyendaTexto}>{s.label}</Text>
                                </View>
                            ))}
                        </View>
                        <View style={styles.chart}>
                            {evolucion.map((p) => (
                                <View key={`${p.anio}-${p.mes}`} style={styles.chartGrupo}>
                                    {SERIES_EVOLUCION.map((s) => {
                                        const v = p[s.clave];
                                        // Una pérdida se dibuja en rojo con su altura absoluta.
                                        return (
                                            <View
                                                key={s.clave}
                                                style={[styles.chartBarra, {
                                                    height: `${Math.max(1, (Math.abs(v) / escala) * 100)}%`,
                                                    backgroundColor: v < 0 ? ROJO : s.color,
                                                }]}
                                            />
                                        );
                                    })}
                                </View>
                            ))}
                        </View>
                        <View style={styles.chartEjes}>
                            {evolucion.map((p) => (
                                <Text key={`${p.anio}-${p.mes}`} style={styles.chartEje}>{getMesLabel(p.mes)} {String(p.anio).slice(-2)}</Text>
                            ))}
                        </View>

                        <View style={[styles.tableHeader, { marginTop: 10 }]}>
                            <Text style={[styles.th, { width: '25%' }]}>Mes</Text>
                            <Text style={[styles.th, styles.right, { width: '25%' }]}>Ventas netas</Text>
                            <Text style={[styles.th, styles.right, { width: '25%' }]}>Ganancia bruta</Text>
                            <Text style={[styles.th, styles.right, { width: '25%' }]}>Ganancia neta</Text>
                        </View>
                        {evolucion.map((p, i) => (
                            <View key={`${p.anio}-${p.mes}`} style={[styles.row, i % 2 ? styles.alt : {}]}>
                                <Text style={[styles.td, styles.bold, { width: '25%' }]}>{getMesLabel(p.mes)} {p.anio}</Text>
                                <Text style={[styles.td, styles.right, { width: '25%' }]}>{monto(p.ventasNetas)}</Text>
                                <Text style={[styles.td, styles.right, { width: '25%' }]}>{monto(p.gananciaBruta)}</Text>
                                <Text style={[styles.td, styles.right, styles.bold, { width: '25%', color: p.gananciaNeta < 0 ? ROJO : TINTA }]}>{monto(p.gananciaNeta)}</Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* ── Pie ── */}
                <View style={styles.footer} fixed>
                    <Text style={styles.footerText}>{empresa?.nombre ?? BRAND.name} · Análisis Financiero · {periodoTitulo}</Text>
                    <Text style={styles.footerText} render={({ pageNumber, totalPages }) => `${BRAND.name} · Pág. ${pageNumber} / ${totalPages}`} />
                </View>
            </Page>
        </Document>
    );
}
