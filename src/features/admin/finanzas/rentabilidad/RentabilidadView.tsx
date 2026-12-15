import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import {
    PnlResponse,
    GastosEnvioResumen,
    GastoOperativo,
    EvolucionPoint,
    formatCurrency,
    formatPercent,
    getMesFullLabel,
    GastoFormData,
    IngresoManual,
    IngresoFormData,
} from './RentabilidadModel';
import PnlTable from './components/PnlTable';
import UtilidadDiariaTable from './components/UtilidadDiariaTable';
import ComprasSinProductoPanel from './components/ComprasSinProductoPanel';
import { useAuthStore } from '@/zustand/auth';
import GastosPanel from './components/GastosPanel';
import GastosEnvioPanel from './components/GastosEnvioPanel';
import IngresosPanel from './components/IngresosPanel';
import EvolucionChart from './components/EvolucionChart';
import GastoFormModal from './components/GastoFormModal';
import IngresoFormModal from './components/IngresoFormModal';
import HistorialFinancieroDrawer from './components/HistorialFinancieroDrawer';

interface RentabilidadViewProps {
    mesActual: number;
    anioActual: number;
    /** Sedes de la empresa, para asignar la sede al registrar un gasto. */
    sedesOptions?: Array<{ id: number; value: string }>;
    /** Sede que se está viendo; se sugiere al crear un gasto. */
    sedeIdActual?: number | null;
    pnl: PnlResponse | null;
    evolucion: EvolucionPoint[];
    gastos: GastoOperativo[];
    ingresos: IngresoManual[];
    valorInventario: number | null;
    /** Lo pagado por envíos (plan con Gastos de envío); `null` = no se muestra. */
    gastosEnvio?: GastosEnvioResumen | null;
    isLoading: boolean;
    isModalOpen: boolean;
    gastoEditando: GastoOperativo | null;
    isSaving: boolean;
    isIngresoModalOpen: boolean;
    ingresoEditando: IngresoManual | null;
    isSavingIngreso: boolean;
    isCurrentOrFuture: boolean;
    navegarMes: (delta: -1 | 1) => void;
    /** Día · Mes · Rango (mismo selector que la pestaña Productos). */
    periodo: 'dia' | 'mes' | 'rango';
    dia: string;
    fechaInicio: string;
    fechaFin: string;
    esHoy: boolean;
    hoy: string;
    navegarDia: (delta: -1 | 1) => void;
    setPeriodo: (p: 'dia' | 'mes' | 'rango') => void;
    setDia: (dia: string) => void;
    setFechaInicio: (f: string) => void;
    setFechaFin: (f: string) => void;
    crearGasto: (data: GastoFormData) => Promise<boolean>;
    actualizarGasto: (id: number, data: Partial<GastoFormData>) => Promise<boolean>;
    eliminarGasto: (id: number) => Promise<boolean>;
    abrirModalCrear: () => void;
    abrirModalEditar: (gasto: GastoOperativo) => void;
    cerrarModal: () => void;
    crearIngreso: (data: IngresoFormData) => Promise<boolean>;
    actualizarIngreso: (id: number, data: Partial<IngresoFormData>) => Promise<boolean>;
    eliminarIngreso: (id: number) => Promise<boolean>;
    abrirModalCrearIngreso: () => void;
    abrirModalEditarIngreso: (ingreso: IngresoManual) => void;
    cerrarModalIngreso: () => void;
    /** Marca una compra sin producto como "solo IGV" (o la devuelve a gasto). */
    marcarCompraSoloIgv?: (compraId: number, soloCreditoIgv: boolean) => Promise<void>;
    /** Descarga el Excel de utilidad por día del período y sede en pantalla. */
    exportarUtilidadDiaria?: () => Promise<void>;
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
    title: string;
    value: string;
    icon: string;
    iconBg: string;
    iconColor: string;
    sub?: string;
    subColor?: string;
    badge?: React.ReactNode;
    highlighted?: boolean;
    highlightColor?: string;
}

function KpiCard({ title, value, icon, iconBg, iconColor, sub, subColor, badge, highlighted, highlightColor }: KpiCardProps) {
    if (highlighted) {
        return (
            <div className={`rounded-3xl p-6 shadow-sm border transition-all hover:shadow-md ${highlightColor ?? 'bg-emerald-500 border-emerald-400'}`}>
                <div className="flex justify-between items-start mb-3">
                    <div className="p-2.5 bg-white/20 rounded-2xl  ">
                        <Icon icon={icon} className="text-white text-xl" />
                    </div>
                    {badge && <div>{badge}</div>}
                </div>
                <p className="text-white/80 font-medium text-sm mb-1">{title}</p>
                <h3 className="text-2xl font-bold text-white tracking-tight">{value}</h3>
                {sub && (
                    <p className={`text-sm mt-1 font-medium ${subColor ?? 'text-white/70'}`}>{sub}</p>
                )}
            </div>
        );
    }

    return (
        <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 shadow-sm border border-gray-100/50 dark:border-slate-800 transition-all hover:shadow-md">
            <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${iconBg}`}>
                    <Icon icon={icon} className={iconColor} />
                </div>
                {badge && <div>{badge}</div>}
            </div>
            <p className="text-gray-500 dark:text-gray-400 font-medium text-sm mb-1">{title}</p>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">{value}</h3>
            {sub && (
                <p className={`text-sm mt-1 font-medium ${subColor ?? 'text-gray-400'}`}>{sub}</p>
            )}
        </div>
    );
}

// ─── Selector de período ──────────────────────────────────────────────────────

function SegmentedButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            onClick={onClick}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800'
            }`}
        >
            {children}
        </button>
    );
}

// ─── Variación badge ──────────────────────────────────────────────────────────

function VariacionBadge({ variacion, label = 'vs mes ant.' }: { variacion: number | null; label?: string }) {
    if (variacion === null) return null;
    const isPositive = variacion >= 0;
    return (
        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg ${
            isPositive
                ? 'bg-white/20 text-white'
                : 'bg-white/20 text-white'
        }`}>
            <Icon
                icon={isPositive ? 'solar:arrow-up-bold' : 'solar:arrow-down-bold'}
                className="text-xs"
            />
            {formatPercent(variacion)} {label}
        </span>
    );
}

// ─── Nota: capital en inventario sin vender ────────────────────────────────────
// El "Costo Real de Productos" del P&L solo cuenta lo que SE VENDIÓ este
// período: una compra de mercadería no es un gasto hasta que el producto se
// vende. Esta nota explica dónde quedó el dinero de lo comprado y aún no
// vendido, y enlaza al detalle en Kardex (mismo dato, ya usado ahí).
function InventarioNota({ valorInventario }: { valorInventario: number }) {
    return (
        <div className="bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/50 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 dark:bg-sky-900/40 flex items-center justify-center flex-shrink-0">
                <Icon icon="solar:box-bold-duotone" className="text-sky-600 dark:text-sky-400 text-xl" />
            </div>
            <div className="flex-1">
                <p className="text-sm font-bold text-gray-900 dark:text-white">
                    Tienes {formatCurrency(valorInventario)} en mercadería comprada y aún sin vender
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Ese monto no aparece como gasto arriba: el costo de una compra recién se descuenta cuando el producto se vende ("Costo Real de Productos"). Hasta entonces, tu dinero queda invertido en stock.
                </p>
            </div>
            <Link
                to="/administrador/kardex/inventario-valorizado"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline flex-shrink-0 whitespace-nowrap"
            >
                Ver inventario
                <Icon icon="solar:arrow-right-bold" className="text-sm" />
            </Link>
        </div>
    );
}


// ─── Main View ────────────────────────────────────────────────────────────────

export default function RentabilidadView(props: RentabilidadViewProps) {
    const {
        mesActual, anioActual, pnl, evolucion, gastos, ingresos, valorInventario, gastosEnvio = null,
        isLoading, isModalOpen, gastoEditando, isSaving, isCurrentOrFuture,
        isIngresoModalOpen, ingresoEditando, isSavingIngreso,
        navegarMes, crearGasto, actualizarGasto, eliminarGasto,
        periodo, dia, fechaInicio, fechaFin, esHoy, hoy,
        navegarDia, setPeriodo, setDia, setFechaInicio, setFechaFin,
        abrirModalCrear, abrirModalEditar, cerrarModal,
        crearIngreso, actualizarIngreso, eliminarIngreso,
        abrirModalCrearIngreso, abrirModalEditarIngreso, cerrarModalIngreso,
        sedesOptions = [], sedeIdActual = null, marcarCompraSoloIgv, exportarUtilidadDiaria,
    } = props;
    const rol = useAuthStore((s: any) => s.auth?.rol);
    const esAdmin = rol === 'ADMIN_EMPRESA' || rol === 'ADMIN_SISTEMA';
    // Gastos registrados y compras sin producto: dos cosas distintas que suman
    // al total de la tarjeta. Antes la tarjeta decía 2,402 y el panel 1,578.
    const comprasGasto = pnl?.comprasConsumo ?? 0;
    // Envíos (flete y motorizados): con Gastos de envío también suman al total.
    const enviosGasto = pnl?.gastosEnvioDespacho ?? 0;
    const gastosRegistrados = (pnl?.gastosTotales ?? 0) - comprasGasto - enviosGasto;

    const isNeta = (pnl?.gananciaNeta ?? 0) >= 0;
    const [isHistorialOpen, setIsHistorialOpen] = useState(false);

    return (
        <div className="space-y-6">
            {/* ── Month Navigator ── */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Rentabilidad P&amp;L</h2>
                    <div className="flex items-center gap-3 mt-1">
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            Análisis detallado de ganancias y pérdidas
                        </p>
                        <button onClick={() => setIsHistorialOpen(true)} className="flex items-center gap-1.5 px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-semibold rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors border border-indigo-100 dark:border-indigo-800/30">
                            <Icon icon="solar:history-bold-duotone" />
                            Ver historial completo
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Día · Mes · Rango, igual que en Productos. El día se pide al
                        backend como rango de un solo día (fechaInicio = fechaFin). */}
                    <div className="flex bg-gray-100 dark:bg-slate-800/60 rounded-xl p-1 gap-1">
                        <SegmentedButton active={periodo === 'dia'} onClick={() => setPeriodo('dia')}>Día</SegmentedButton>
                        <SegmentedButton active={periodo === 'mes'} onClick={() => setPeriodo('mes')}>Mes</SegmentedButton>
                        <SegmentedButton active={periodo === 'rango'} onClick={() => setPeriodo('rango')}>Rango</SegmentedButton>
                    </div>
                    {periodo === 'rango' && (
                        <>
                            <input type="date" value={fechaInicio} max={hoy} onChange={(e) => setFechaInicio(e.target.value)} className="h-10 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-sm" />
                            <span className="text-xs text-gray-400">al</span>
                            <input type="date" value={fechaFin} max={hoy} onChange={(e) => setFechaFin(e.target.value)} className="h-10 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-sm" />
                        </>
                    )}
                    {periodo === 'dia' && (
                        <>
                            <button onClick={() => navegarDia(-1)} className="w-10 h-10 flex items-center justify-center rounded-xl border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800">
                                <Icon icon="solar:alt-arrow-left-bold" className="text-gray-600 dark:text-gray-400" />
                            </button>
                            <input type="date" value={dia} max={hoy} onChange={(e) => setDia(e.target.value)} className="h-10 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-sm" />
                            <button onClick={() => navegarDia(1)} disabled={esHoy} className="w-10 h-10 flex items-center justify-center rounded-xl border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-30">
                                <Icon icon="solar:alt-arrow-right-bold" className="text-gray-600 dark:text-gray-400" />
                            </button>
                        </>
                    )}
                    {periodo === 'mes' && (
                    <div className="flex items-center gap-2 bg-white dark:bg-[#111827] border border-gray-100/50 dark:border-slate-800 rounded-2xl p-1.5 shadow-sm">
                        <button
                            onClick={() => navegarMes(-1)}
                            className="flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                        >
                            <Icon icon="solar:arrow-left-bold" className="text-base" />
                            <span className="hidden sm:inline">Anterior</span>
                        </button>

                        <div className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/20">
                            <Icon icon="solar:calendar-date-bold-duotone" className="text-indigo-600 dark:text-indigo-400 text-base" />
                            <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                                {getMesFullLabel(mesActual)} {anioActual}
                            </span>
                        </div>

                        <button
                            onClick={() => navegarMes(1)}
                            disabled={isCurrentOrFuture}
                            className="flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-gray-600 disabled:hover:bg-transparent"
                        >
                            <span className="hidden sm:inline">Siguiente</span>
                            <Icon icon="solar:arrow-right-bold" className="text-base" />
                        </button>
                    </div>
                    )}
                </div>
            </div>

            {/* ── Loading ── */}
            {isLoading && (
                <div className="flex items-center justify-center py-20">
                    <Icon icon="eos-icons:loading" className="text-4xl text-indigo-500 animate-spin" />
                    <span className="ml-3 text-gray-500 dark:text-gray-400 font-medium">Calculando rentabilidad...</span>
                </div>
            )}

            {!isLoading && (
                <>
                    {/* ── Row 1: KPI Cards ── */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                        {/* Ventas Netas */}
                        <KpiCard
                            title="Ventas Netas"
                            value={formatCurrency(pnl?.ventasNetas ?? 0)}
                            icon="solar:cart-large-4-bold-duotone"
                            iconBg="bg-indigo-50 dark:bg-indigo-900/20"
                            iconColor="text-indigo-600 dark:text-indigo-400"
                            sub={(pnl?.igvVentas ?? 0) > 0
                                ? `Sin IGV · ${formatCurrency(pnl!.ventasConIgv ?? 0)} con IGV`
                                : pnl?.criterioIgv === 'NINGUNO'
                                    ? 'Ventas brutas (sin descontar IGV)'
                                    : undefined}
                            subColor="text-indigo-500 dark:text-indigo-400"
                        />

                        {/* Ingresos Manuales (operativos del mes) */}
                        <KpiCard
                            title="Ingresos Manuales"
                            value={formatCurrency(pnl?.otrosIngresos ?? 0)}
                            icon="solar:wallet-money-bold-duotone"
                            iconBg="bg-teal-50 dark:bg-teal-900/20"
                            iconColor="text-teal-600 dark:text-teal-400"
                            sub={(pnl?.otrosIngresos ?? 0) > 0
                                ? `Suma a la ganancia · ${ingresos.length} registro${ingresos.length === 1 ? '' : 's'}`
                                : 'Sin ingresos manuales este mes'}
                            subColor="text-teal-500 dark:text-teal-400"
                        />

                        {/* Ganancia Bruta */}
                        <KpiCard
                            title="Ganancia Bruta"
                            value={formatCurrency(pnl?.gananciaBruta ?? 0)}
                            icon="solar:chart-bold-duotone"
                            iconBg="bg-blue-50 dark:bg-blue-900/20"
                            iconColor="text-blue-600 dark:text-blue-400"
                            sub={pnl ? `Margen ${formatPercent(pnl.margenBruto)} · Costo real ${formatCurrency(pnl.costoMercaderia)}` : undefined}
                            subColor="text-blue-500 dark:text-blue-400"
                        />

                        {/* Total Gastos Operativos */}
                        <KpiCard
                            title="Gastos + compras"
                            value={formatCurrency(pnl?.gastosTotales ?? 0)}
                            icon="solar:bill-list-bold-duotone"
                            iconBg="bg-amber-50 dark:bg-amber-900/20"
                            iconColor="text-amber-600 dark:text-amber-400"
                            sub={pnl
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
                                : 'Sin gastos registrados'}
                            subColor="text-amber-500 dark:text-amber-400"
                        />

                        {/* Ganancia Neta — highlighted */}
                        <KpiCard
                            title="Ganancia Neta Real"
                            value={formatCurrency(pnl?.gananciaNeta ?? 0)}
                            icon={isNeta ? 'solar:graph-up-bold-duotone' : 'solar:graph-down-bold-duotone'}
                            iconBg=""
                            iconColor=""
                            sub={pnl ? `Margen ${formatPercent(pnl.margenNeto)}` : undefined}
                            subColor="text-white/70"
                            highlighted
                            highlightColor={isNeta
                                ? 'bg-emerald-500 border-emerald-400 hover:shadow-emerald-200 dark:hover:shadow-emerald-900/20'
                                : 'bg-rose-500 border-rose-400 hover:shadow-rose-200 dark:hover:shadow-rose-900/20'}
                            badge={
                                pnl != null && pnl.comparacion.variacionPorcentaje !== null
                                    ? <VariacionBadge
                                        variacion={pnl.comparacion.variacionPorcentaje}
                                        label={periodo === 'mes' ? 'vs mes ant.' : periodo === 'dia' ? 'vs día ant.' : 'vs período ant.'}
                                    />
                                    : undefined
                            }
                        />
                    </div>

                    {/* ── Row 2: PnlTable + Panels ── */}
                    {pnl ? (
                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                            {/* P&L Table — 60% */}
                            <div className="lg:col-span-3">
                                <PnlTable pnl={pnl} />
                            </div>
                            {/* Right panels — 40%: Gastos + Ingresos stacked */}
                            <div className="lg:col-span-2 flex flex-col gap-6">
                                <GastosPanel
                                    gastos={gastos}
                                    onAgregar={abrirModalCrear}
                                    onEditar={abrirModalEditar}
                                    onEliminar={eliminarGasto}
                                    comprasConsumo={comprasGasto}
                                    enviosDespacho={enviosGasto}
                                />
                                {gastosEnvio && <GastosEnvioPanel pnl={pnl} gastosEnvio={gastosEnvio} />}
                                {(pnl.comprasSinProducto?.length ?? 0) > 0 && marcarCompraSoloIgv && (
                                    <ComprasSinProductoPanel
                                        compras={pnl.comprasSinProducto!}
                                        puedeMarcar={esAdmin}
                                        onMarcar={marcarCompraSoloIgv}
                                    />
                                )}
                                <IngresosPanel
                                    ingresos={ingresos}
                                    onAgregar={abrirModalCrearIngreso}
                                    onEditar={abrirModalEditarIngreso}
                                    onEliminar={eliminarIngreso}
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="bg-white dark:bg-[#111827] rounded-3xl p-12 border border-gray-100/50 dark:border-slate-800 text-center">
                            <div className="w-16 h-16 rounded-3xl bg-gray-50 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
                                <Icon icon="solar:chart-2-bold-duotone" className="text-3xl text-gray-300 dark:text-slate-600" />
                            </div>
                            <p className="text-gray-500 dark:text-gray-400 font-semibold">Sin datos para {getMesFullLabel(mesActual)} {anioActual}</p>
                            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Aún no hay ventas registradas en este período</p>
                        </div>
                    )}

                    {pnl && !!valorInventario && (
                        <InventarioNota valorInventario={valorInventario} />
                    )}

                    {pnl && <UtilidadDiariaTable pnl={pnl} onExportar={exportarUtilidadDiaria} />}

                    {/* ── Row 3: Evolution Chart ── */}
                    <EvolucionChart evolucion={evolucion} />
                </>
            )}

            {/* ── Gasto Form Modal ── */}
            <GastoFormModal
                isOpen={isModalOpen}
                mesActual={mesActual}
                anioActual={anioActual}
                gastoEditando={gastoEditando}
                isSaving={isSaving}
                onClose={cerrarModal}
                onCrear={crearGasto}
                onActualizar={actualizarGasto}
                sedesOptions={sedesOptions}
                sedeIdActual={sedeIdActual}
            />

            {/* ── Ingreso Form Modal ── */}
            <IngresoFormModal
                isOpen={isIngresoModalOpen}
                mesActual={mesActual}
                anioActual={anioActual}
                ingresoEditando={ingresoEditando}
                isSaving={isSavingIngreso}
                onClose={cerrarModalIngreso}
                onCrear={crearIngreso}
                onActualizar={actualizarIngreso}
            />

            <HistorialFinancieroDrawer
                isOpen={isHistorialOpen}
                onClose={() => setIsHistorialOpen(false)}
                onEditarGasto={abrirModalEditar}
                onEliminarGasto={eliminarGasto}
                onEditarIngreso={abrirModalEditarIngreso}
                onEliminarIngreso={eliminarIngreso}
            />
        </div>
    );
}
