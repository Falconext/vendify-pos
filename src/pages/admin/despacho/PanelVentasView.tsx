import { CLASE_ETIQUETA_PREVENTA, etiquetaPreventaDePedido } from '@/pages/admin/preventas/preventasModelo';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import moment from 'moment';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import { useInvoiceStore } from '@/zustand/invoices';
import {
    usePanelVentasViewModel,
    VentaPanelItem,
    TabVentas,
    TipoVenta,
    EstadoDespacho,
} from './usePanelVentasViewModel';
import { EditarDespachoModal } from './EditarDespachoModal';
import { ModalMensajeEstado } from './ModalMensajeEstado';
import { ModalDevolucion } from './ModalDevolucion';
import { OperacionesLogisticasBar } from './OperacionesLogisticasBar';
import { ModalTrazabilidad } from './ModalTrazabilidad';
import ShalomTrackingModal from '@/components/ShalomTrackingModal';
import OlvaTrackingModal from '@/components/OlvaTrackingModal';
import { fechaDeEnvio } from './fechaDeEnvio';
import { ReporteEnviosModal } from './ReporteEnviosModal';
import RotuloPrint from './RotuloPrint';
import ModalRotuloMarca from './ModalRotuloMarca';
import RotulosLotePrint, { type RotuloLoteItem } from './RotulosLotePrint';
import { useAuthStore } from '@/zustand/auth';
import { esJefeReparto, RUTA_PANEL_REPARTO } from '@/utils/rolReparto';
import { enviarEncuestaPorWhatsapp, puedeEnviarEncuesta } from './enlaceEncuesta';
import {
    ROTULO_FORMATOS,
    guardarRotuloFormato,
    leerRotuloFormato,
    type RotuloFormato,
} from './rotuloFormato';
import { esVistaDeMes, guardarPeriodo, LIMITE_TODAS, mesVecino, opcionesCourier, periodoActivo, quienLlevaEnLista, rangoDePeriodo, type Periodo } from './filtrosDespacho';
import { elegiblesParaRotulo } from './seleccionRotulos';
import {
    alternarRotulo,
    alternarTodos,
    estaMarcado,
    rotulosAImprimir,
    resumenSeleccion,
    type SeleccionRotulos,
} from './seleccionRotulos';
import KpiHero from '@/components/ui/KpiHero';
import Select from '@/components/Select';
import { Calendar } from '@/components/Date';
import ModalDetalleComprobante from '@/pages/admin/facturacion/ModalDetalleComprobante';
import ModalEnviarWhatsApp from '@/pages/admin/facturacion/ModalEnviarWhatsApp';
import ModalRegistrarPago from '@/pages/admin/facturacion/ModalRegistrarPago';
import ModalHistorialPagos from '@/pages/admin/facturacion/ModalHistorialPagos';
import ClaveRetiroCelda from './ClaveRetiroCelda';
import { esDatosCourierProtegidos } from '@/utils/datosCourierProtegidos';
import { ocultaCodigosCourier, sinPanelesDespacho } from '@/utils/asesorComercial';
import { AVISO_ESTADO_DESPACHO_BLOQUEADO, useEstadoDespachoBloqueado } from '@/utils/estadoDespachoBloqueado';
import ModalDetalleCuenta from '@/pages/admin/facturacion/ModalDetalleCuenta';
import TableActionMenu from '@/components/TableActionMenu';
import { datosPagoDeNota } from '@/features/admin/facturacion/utils/datosPagoDeNota';
import { puedeHacerNotaDeVenta, soloEmiteNotasDePedido } from '@/features/admin/facturacion/utils/puedeHacerNotaDeVenta';
import { etiquetaMedioPago, lineasPagoMixto } from '@/utils/pagoMixto';
import { DestinoEnvio } from './DestinoEnvio';
import AutoScrollTable from '@/components/Autoscrolltable';
import ModalConfirm from '@/components/ModalConfirm';
import { TEXTO_CONFIRMAR_LLEGADA } from './llegadaAgencia';
import Modal from '@/components/Modal';
import CanalVentaPicker from '@/components/CanalVentaPicker';
import { CANALES_VENTA, canalVentaInfo } from '@/utils/canalesVenta';
import { CANAL_SIN_MARCAR } from './exportePanel';
import { useUsersStore } from '@/zustand/users';
import { mapDetalleToInvoiceProduct } from '@/features/admin/facturacion/utils/comprobanteProductMapper';

import useOutsideClick from '@/hooks/useOutsideClick';
// ─── Config badges (CRM claro) ──────────────────────────────────────────────────
const ACCENT = 'var(--accent, #7551FF)';

const TIPO_CONFIG: Record<TipoVenta, { label: string; cls: string }> = {
    BOLETA:            { label: 'Boleta',    cls: 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300' },
    FACTURA:           { label: 'Factura',   cls: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300' },
    NOTA_CREDITO:      { label: 'N.Crédito', cls: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400' },
    NOTA_DEBITO:       { label: 'N.Débito',  cls: 'bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400' },
    TICKET:            { label: 'Ticket',    cls: 'bg-teal-50 text-teal-600 dark:bg-teal-900/20 dark:text-teal-400' },
    NOTA_VENTA:        { label: 'N.Venta',   cls: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
    NOTA_PEDIDO:       { label: 'N.Pedido',  cls: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
    RECIBO_HONORARIOS: { label: 'R.Honor.',  cls: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
    COMP_PAGO:         { label: 'C.Pago',    cls: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
    OTRO:              { label: 'Otro',      cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
    PEDIDO_TIENDA:     { label: 'Tienda',    cls: 'bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-300' },
};

// Columnas configurables de la tabla de ventas (el usuario elige cuáles ver).
// Las columnas fijas (Fecha, Referencia, Tipo, Cliente, Total, Pago, Vendedor,
// Acciones) siempre se muestran. `sede` solo aplica al admin principal.

/**
 * Si el cliente ya compró antes, y cuántas veces.
 *
 * Se muestra el número de compra y no un sí/no: "3ra compra" le dice al
 * vendedor mucho más que "recurrente" — sabe si tiene delante a alguien que
 * vuelve seguido o a uno que compró dos veces en un año.
 *
 * El conteo es de TODA la historia del cliente con la empresa, no del rango que
 * se está viendo: el panel muestra un día y ahí todos parecerían nuevos.
 */
const recurrencia = (compras: number | undefined) => {
  const n = Number(compras ?? 0);
  // `Number.isFinite` y no `n <= 0`: un NaN pasa de largo las comparaciones y
  // terminaba pintando "NaN compras" en la fila.
  if (!Number.isFinite(n) || n <= 0) return { texto: '—', clase: 'text-gray-400' };
  if (n === 1) return { texto: 'Nuevo', clase: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (n <= 3) return { texto: `${n}ª compra`, clase: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { texto: `${n} compras`, clase: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
};

const COLUMNAS_CONFIG: { key: string; label: string; soloAdminPrincipal?: boolean }[] = [
    { key: 'sede', label: 'Sede', soloAdminPrincipal: true },
    { key: 'saldo', label: 'Saldo' },
    { key: 'mpago', label: 'Medio de pago' },
    { key: 'productos', label: 'Productos' },
    { key: 'sunat', label: 'SUNAT' },
    { key: 'despacho', label: 'Despacho' },
    // El negocio que despacha por día de entrega no tenía dónde ver la
    // relación de pedidos programados. El dato ya venía del panel
    // (EnvioDespacho.fechaEstimada); solo faltaba mostrarlo.
    { key: 'fechaEnvio', label: 'Fecha de envío' },
    { key: 'recurrente', label: 'Cliente recurrente' },
    { key: 'turno', label: 'Turno' },
    { key: 'celular', label: 'Celular' },
    { key: 'agencia', label: 'Agencia' },
    // Antes solo se veía entrando a Editar despacho, y hay que dársela al cliente.
    { key: 'clave', label: 'Clave de retiro' },
    { key: 'paq', label: 'Paquetes' },
    { key: 'repartidor', label: 'Repartidor' },
    { key: 'dirigidoA', label: 'Cobro dirigido a' },
];
const COLUMNAS_OPCIONALES = COLUMNAS_CONFIG.map((c) => c.key);

// Etiquetas de estado de pago — alineadas con Comprobantes/Notas de venta
// ("Pagado" / "Pago parcial" / "Pendiente de pago") para que el usuario vea lo mismo.
const PAGO_CONFIG: Record<string, { label: string; dot: string; cls: string }> = {
    PAGADO:   { label: 'Pagado',            dot: 'bg-emerald-500', cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400' },
    PARCIAL:  { label: 'Pago parcial',      dot: 'bg-amber-500',   cls: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
    PENDIENTE:{ label: 'Pendiente de pago', dot: 'bg-rose-500',    cls: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400' },
};

const SUNAT_CONFIG: Record<string, { label: string; dot: string; cls: string }> = {
    ACEPTADO: { label: 'Aceptado',  dot: 'bg-emerald-500', cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400' },
    PENDIENTE:{ label: 'Pendiente', dot: 'bg-amber-500',   cls: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
    RECHAZADO:{ label: 'Rechazado', dot: 'bg-rose-500',    cls: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400' },
    ANULADO:  { label: 'Anulado',   dot: 'bg-slate-400',   cls: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' },
    NO_APLICA:{ label: '—',         dot: 'bg-slate-300',   cls: 'bg-slate-50 text-slate-400 dark:bg-slate-800/50 dark:text-slate-500' },
};

const ESTADOS_DESPACHO: { value: EstadoDespacho; label: string }[] = [
    { value: 'PREPARANDO', label: 'Preparando' },
    // Interno: rótulo impreso, lo están alistando. No le avisa al cliente.
    { value: 'CONFIRMADO', label: 'Confirmado' },
    // Por agencia avisa "ya salió, te avisamos al llegar"; en Lima, el repartidor.
    { value: 'EN_CAMINO',  label: 'Despachado / en camino' },
    // Lo pone el rastreo automático (Shalom/Olva) al llegar a la agencia de
    // destino. Sin la opción, el select caía en "Preparando" y parecía que no
    // se había actualizado. El nombre dice "llegó": "En agencia" se leía como
    // "lo dejé en la agencia" y al cliente le avisaba que ya podía recogerlo
    // (Hierba Sana, 30-11).
    { value: 'EN_AGENCIA', label: 'Llegó a agencia' },
    { value: 'EN_DESTINO', label: 'Llegó a destino' },
    { value: 'ENTREGADO',  label: 'Entregado' },
    { value: 'DEVUELTO',   label: 'Devuelto' },
];

const DESPACHO_CLS: Record<EstadoDespacho, string> = {
    PREPARANDO: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
    CONFIRMADO: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
    EN_CAMINO:  'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300',
    EN_AGENCIA: 'bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300',
    EN_DESTINO: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300',
    ENTREGADO:  'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
    DEVUELTO:   'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
    NO_APLICA:  'bg-slate-50 text-slate-400 dark:bg-slate-800/50 dark:text-slate-500',
};

// ─── Small components ─────────────────────────────────────────────────────────

function Badge({ label, cls }: { label: string; cls: string }) {
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${cls}`}>
            {label}
        </span>
    );
}

function Pill({ label, cls, dot }: { label: string; cls: string; dot?: string }) {
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${cls}`}>
            {dot && <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />}
            {label}
        </span>
    );
}

function TabBtn({ active, onClick, label, count, variant = 'blue' }: {
    active: boolean; onClick: () => void; label: string; count: number;
    variant?: 'blue' | 'orange';
}) {
    const activeStyle = active
        ? (variant === 'orange' ? { background: '#F97316' } : { background: ACCENT })
        : undefined;
    const shadow = variant === 'orange' ? 'shadow-orange-500/30' : 'shadow-violet-500/30';
    const activeBadgeCls = variant === 'orange' ? 'bg-white text-orange-600' : 'bg-white text-violet-600';
    return (
        <button
            onClick={onClick}
            style={activeStyle}
            className={`flex items-center gap-2 px-4 h-9 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                active
                    ? `text-white shadow-lg ${shadow}`
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-gray-300 dark:border-slate-700 dark:hover:bg-slate-700'
            }`}
        >
            {label}
            <span className={`min-w-[22px] h-5 px-1.5 flex items-center justify-center rounded-full text-xs font-bold ${
                active ? activeBadgeCls : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}>
                {count}
            </span>
        </button>
    );
}

function KpiCard({ label, value, detail, icon, tone }: {
    label: string;
    value: string;
    detail: string;
    icon: string;
    tone: 'emerald' | 'red' | 'amber' | 'blue';
}) {
    const chip = {
        emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
        red: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
        amber: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
        blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300',
    }[tone];

    return (
        <div className="rounded-3xl bg-white dark:bg-[#111827] p-5 shadow-[0_2px_20px_rgba(15,23,42,0.05)] dark:shadow-none dark:border dark:border-slate-800">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-slate-800 dark:text-white">{value}</p>
                    <p className="mt-1 text-xs font-medium text-slate-400">{detail}</p>
                </div>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${chip}`}>
                    <Icon icon={icon} width={22} />
                </span>
            </div>
        </div>
    );
}

// Dropdown selector de estado inline para filas con despacho
function EstadoDespachoSelector({ item, onChange, bloqueado = false }: {
    item: VentaPanelItem;
    onChange: (item: VentaPanelItem, nuevoEstado: string) => void;
    /** Usuario con "No cambia el estado del despacho": lo ve, no lo cambia. */
    bloqueado?: boolean;
}) {
    if (item.estadoDespacho === 'NO_APLICA') {
        return <Pill label="—" cls={DESPACHO_CLS.NO_APLICA} />;
    }
    const fotos = Number(item.fotosDespacho ?? 0);
    return (
        <span className="inline-flex items-center gap-1">
        {bloqueado ? (
            <span
                data-testid="estado-despacho-solo-lectura"
                title={AVISO_ESTADO_DESPACHO_BLOQUEADO}
                className={`inline-flex items-center gap-1 text-xs font-semibold rounded-full px-2.5 py-1 ${DESPACHO_CLS[item.estadoDespacho] ?? DESPACHO_CLS.PREPARANDO}`}
            >
                <Icon icon="solar:lock-keyhole-minimalistic-bold" width={11} />
                {ESTADOS_DESPACHO.find((e) => e.value === item.estadoDespacho)?.label ?? item.estadoDespacho}
            </span>
        ) : (
        <select
            value={item.estadoDespacho}
            onChange={(e) => onChange(item, e.target.value)}
            className={`text-xs font-semibold rounded-full px-2.5 py-1 border-none outline-none cursor-pointer ${DESPACHO_CLS[item.estadoDespacho] ?? DESPACHO_CLS.PREPARANDO}`}
        >
            {ESTADOS_DESPACHO.map((e) => (
                <option key={e.value} value={e.value}>{e.label}</option>
            ))}
        </select>
        )}
            {/* Tiene fotos antes del despacho: se ven en Trazabilidad. */}
            {fotos > 0 && (
                <span
                    title={`${fotos} foto${fotos === 1 ? '' : 's'} antes del despacho (ver en Trazabilidad)`}
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400"
                >
                    <Icon icon="solar:camera-bold-duotone" width={13} />
                    {fotos}
                </span>
            )}
        </span>
    );
}

// ─── Conversion helpers ───────────────────────────────────────────────────────

const TIPOS_INFORMALES = new Set<TipoVenta>([
    'TICKET', 'NOTA_VENTA', 'NOTA_PEDIDO', 'RECIBO_HONORARIOS', 'COMP_PAGO', 'OTRO',
]);

function mapProductosComprobante(comprobante: any) {
    return Array.isArray(comprobante?.detalles)
        ? comprobante.detalles.map(mapDetalleToInvoiceProduct)
        : [];
}

// ─── Shalom ───────────────────────────────────────────────────────────────────

const SHALOM_COURIERS = new Set(['SHALOM_PRO', 'SHALOM_COD']);
const OLVA_COURIER = 'OLVA';

export default function PanelVentasView() {
    const vm = usePanelVentasViewModel();
    const estadoBloqueado = useEstadoDespachoBloqueado();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { alert } = useAlertStore();
    const { usuarios, getAllUsers } = useUsersStore();
    const queryFecha = searchParams.get('fecha');
    const queryFechaEnvio = searchParams.get('fechaEnvio');
    const queryRepartidorId = searchParams.get('repartidorId');
    const queryComprobanteId = Number(searchParams.get('comprobanteId') || 0) || null;

    // El componente Calendar entrega la fecha en DD/MM/YYYY; el VM trabaja en YYYY-MM-DD.
    const handleFecha = (date: string, name: string) => {
        const iso = date ? moment(date, 'DD/MM/YYYY').format('YYYY-MM-DD') : '';
        if (name === 'fecha') {
            if (iso) vm.setFecha(iso); // la fecha de inicio siempre debe tener valor
            // Desde "Todas", elegir un día es ver ese día, no desde ese día hasta hoy.
            if (iso && vm.verTodas) vm.setFechaFin('');
        } else if (name === 'fechaFin') {
            vm.setFechaFin(iso); // vacío = quitar rango (un solo día)
        }
    };

    // ── Configuración de columnas visibles (persistida por usuario) ──────────────
    const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>(() => {
        const defaults: Record<string, boolean> = {};
        COLUMNAS_CONFIG.forEach((c) => { defaults[c.key] = true; });
        try {
            // Migra la preferencia antigua de productos si existía.
            const legacy = localStorage.getItem('panel_mostrar_productos');
            if (legacy === 'false') defaults.productos = false;
            const saved = localStorage.getItem('panel_columnas');
            if (saved) return { ...defaults, ...JSON.parse(saved) };
        } catch { /* usa defaults */ }
        return defaults;
    });
    const [showColsMenu, setShowColsMenu] = useState(false);
    const [showFiltrosMenu, setShowFiltrosMenu] = useState(false);
    // Menú único "Exportar" (agrupa PDF/Excel/Reparto/Reporte para no llenar la barra).
    const [showExportMenu, setShowExportMenu, exportMenuRef] = useOutsideClick(false);
    // Reporte de envíos: estadísticas por courier y rango (Shalom, Olva, reparto
    // propio o todos juntos) + su Excel. Va en el menú Exportar, al lado del
    // Excel de reparto, que es de un día y en el formato del motorizado.
    const [reporteEnviosAbierto, setReporteEnviosAbierto] = useState(false);
    // El Select del proyecto espera {id, value}; el id 0 representa "todas".
    const sedesSelectOptions = [
        { id: 0, value: 'Todas las sedes (consolidado)' },
        ...vm.sedesOpciones.map((x: { id: number; nombre: string }) => ({ id: x.id, value: x.nombre })),
    ];
    // Contador para el badge: cuántos filtros secundarios están puestos.
    // La sede no cuenta acá porque tiene su propio selector siempre visible.
    const filtrosActivos =
        (vm.filtroRepartidorId !== undefined ? 1 : 0) +
        (vm.filtroCourier ? 1 : 0) +
        (vm.filtroEstado ? 1 : 0) +
        (vm.filtroUsuarioId ? 1 : 0) +
        (vm.filtroProducto ? 1 : 0) +
        (vm.filtroCanal ? 1 : 0) +
        (vm.filtroSerie ? 1 : 0) +
        (vm.filtroDni ? 1 : 0);
    const limpiarFiltros = () => {
        vm.setFiltroRepartidorId(undefined);
        vm.setFiltroCourier('');
        vm.setFiltroEstado('');
        vm.setFiltroUsuarioId(null);
        vm.setFiltroProducto('');
        vm.setFiltroCanal('');
        vm.setFiltroSerie('');
        vm.setFiltroDni('');
    };
    // Fila cuyo popover "ver más productos" está abierto (key = `${tipo}-${id}`).
    const [prodPopover, setProdPopover] = useState<string | null>(null);
    // Usuarios → "Ocultar datos del courier": la clave de retiro no es una
    // columna para ese usuario.
    const authCourier = useAuthStore((st) => st.auth);
    const sinClaveCourier = ocultaCodigosCourier(authCourier as any);
    // Usuarios → "Datos de Shalom protegidos": tampoco ve la clave de retiro
    // (el servidor no se la manda).
    const datosProtegidos = esDatosCourierProtegidos(authCourier);
    // "Sin paneles de despacho": la asesora ve el panel con sus ventas, pero sin
    // las herramientas de logística (rótulos, guías en lote, reparto, editar despacho).
    const modoAsesora = sinPanelesDespacho(authCourier as any);
    const col = (key: string) => !(key === 'clave' && (sinClaveCourier || datosProtegidos)) && !(key === 'repartidor' && modoAsesora) && visibleCols[key] !== false;
    // Reparto propio: acceso al panel del jefe si la empresa ya lo usa o el usuario es jefe.
    const authPanel = authCourier;
    const verPanelReparto = !modoAsesora && esJefeReparto(authPanel) && (
        !!(authPanel as any)?.jefeReparto
        || Number(vm.repartoResumen?.totales?.pedidos ?? 0) > 0
        || (vm.repartoResumen?.otrasFechas?.length ?? 0) > 0
    );
    const toggleCol = (key: string) => {
        setVisibleCols((prev) => {
            const next = { ...prev, [key]: prev[key] === false };
            localStorage.setItem('panel_columnas', JSON.stringify(next));
            return next;
        });
    };
    const resetCols = () => {
        const all: Record<string, boolean> = {};
        COLUMNAS_CONFIG.forEach((c) => { all[c.key] = true; });
        localStorage.setItem('panel_columnas', JSON.stringify(all));
        setVisibleCols(all);
    };
    // Alias para no tocar todas las referencias existentes a "mostrarProductos".
    const mostrarProductos = col('productos');
    // CSV de columnas opcionales visibles, para que el export coincida con la tabla.
    const columnasVisiblesCSV = COLUMNAS_OPCIONALES.filter((k) => col(k)).join(',');
    // Total de columnas visibles (para colSpan de estados vacíos/carga).
    const totalCols =
        8 + // fijas: fecha, referencia, tipo, cliente, total, pago, vendedor, acciones
        (vm.esPrincipalAdmin && col('sede') ? 1 : 0) +
        COLUMNAS_OPCIONALES.filter((k) => k !== 'sede' && col(k)).length;

    const [detalleId, setDetalleId] = useState<number | null>(null);
    const [canalItem, setCanalItem] = useState<VentaPanelItem | null>(null);
    const [editDespachoId, setEditDespachoId] = useState<number | null>(null);
    const [confirmDespachoItem, setConfirmDespachoItem] = useState<VentaPanelItem | null>(null);
    const [trazabilidadItem, setTrazabilidadItem] = useState<VentaPanelItem | null>(null);
    const [waItem, setWaItem] = useState<VentaPanelItem | null>(null);
    const [pagoItem, setPagoItem] = useState<VentaPanelItem | null>(null);
    const [historialItem, setHistorialItem] = useState<VentaPanelItem | null>(null);
    const [detalleCuentaItem, setDetalleCuentaItem] = useState<VentaPanelItem | null>(null);
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
    const [menuItem, setMenuItem] = useState<VentaPanelItem | null>(null);
    const [shalomTracking, setShalomTracking] = useState<{ orderNumber: string; orderCode: string; item: VentaPanelItem } | null>(null);
    const [olvaTracking, setOlvaTracking] = useState<{ trackingNumber: string; item: VentaPanelItem } | null>(null);
    const [rotuloPrintComprobanteId, setRotuloPrintComprobanteId] = useState<number | null>(null);
    const [rotulosLote, setRotulosLote] = useState<RotuloLoteItem[]>([]);
    const [showRotulosMenu, setShowRotulosMenu] = useState(false);
    const [disenoRotuloAbierto, setDisenoRotuloAbierto] = useState(false);
    // Selección de qué rótulos imprimir: `null` = todos (un clic, como siempre).
    // Apenas destildan uno, manda la lista marcada.
    const [seleccionRotulos, setSeleccionRotulos] = useState<SeleccionRotulos>(null);
    // Formato del rótulo (ticket 80 mm o etiqueta 80×50): es de la caja/impresora,
    // se recuerda en este navegador por empresa.
    const empresaIdRotulo = useAuthStore(
        (st: any) => st.auth?.empresa?.id ?? st.auth?.empresaId,
    );
    const [rotuloFormato, setRotuloFormatoState] = useState<RotuloFormato>(() =>
        leerRotuloFormato(empresaIdRotulo),
    );
    const setRotuloFormato = (f: RotuloFormato) => {
        setRotuloFormatoState(f);
        guardarRotuloFormato(empresaIdRotulo, f);
    };
    const preparandoParaRotulo = useMemo(
        () => elegiblesParaRotulo(vm.filtrados),
        [vm.filtrados],
    );
    const rotulosResumen = useMemo(
        () => resumenSeleccion(preparandoParaRotulo, seleccionRotulos),
        [preparandoParaRotulo, seleccionRotulos],
    );

    /**
     * Rótulo propio (no el PDF con la marca de Shalom): solo el bloque de
     * destinatario/destino, con el formato de ticket que ya usan los demás
     * comprobantes. `RotuloPrint` hace el fetch y dispara la impresión sola
     * apenas tiene los datos.
     */
    const imprimirRotuloPropio = useCallback((item: VentaPanelItem) => {
        if (!item.comprobanteId) return;
        setRotuloPrintComprobanteId(item.comprobanteId);
    }, []);
    const [anularItem, setAnularItem] = useState<VentaPanelItem | null>(null);
    const { cancelInvoice } = useInvoiceStore((s) => s);

    useEffect(() => {
        if (vm.canFilterByUsuario) {
            getAllUsers({ page: 1, limit: 200 });
        }
    }, [vm.canFilterByUsuario, getAllUsers]);

    // Cada valor distinto que trae la URL se aplica UNA vez; después manda el
    // usuario. Con el guard anterior (`queryFecha !== vm.fecha`), retroceder el
    // día devolvía la fecha a la de la URL y la pantalla entraba en un bucle de
    // peticiones.
    // El estado inicial del ViewModel YA leyó estos parámetros, así que la
    // primera pasada se marca como aplicada: volver a setearlos acá no cambiaría
    // nada y solo invita a que los dos lugares se desincronicen. Este efecto
    // existe para cuando la URL cambia con la pantalla ya montada — la ruta es
    // la misma (`/administrador/ventas`), así que no se remonta.
    const urlAplicada = useRef<string | null>(
        `${queryFecha ?? ''}|${queryFechaEnvio ?? ''}|${queryRepartidorId ?? ''}`,
    );
    useEffect(() => {
        const clave = `${queryFecha ?? ''}|${queryFechaEnvio ?? ''}|${queryRepartidorId ?? ''}`;
        if (urlAplicada.current === clave) return;
        urlAplicada.current = clave;
        if (queryFecha && moment(queryFecha, 'YYYY-MM-DD', true).isValid()) {
            vm.setFecha(queryFecha);
        }
        // Día de ENTREGA: es como cuenta sus despachos la pantalla de
        // Repartidores. Filtrar por fecha de emisión dejaba la tabla vacía,
        // porque un pedido que sale hoy pudo tomarse días antes.
        if (queryFechaEnvio && moment(queryFechaEnvio, 'YYYY-MM-DD', true).isValid()) {
            vm.setFechaEnvio(queryFechaEnvio);
        }
        if (queryRepartidorId) {
            const id = Number(queryRepartidorId);
            if (Number.isFinite(id) && id > 0) vm.setFiltroRepartidorId(id);
        }
    }, [
        queryFecha,
        queryFechaEnvio,
        queryRepartidorId,
        vm.setFecha,
        vm.setFechaEnvio,
        vm.setFiltroRepartidorId,
    ]);

    const filasVisibles = queryComprobanteId
        ? vm.filtrados.filter((item) => item.comprobanteId === queryComprobanteId)
        : vm.filtrados;

    // Paginación (client-side) de la tabla de ventas.
    const PAGE_SIZE = 50;
    const [page, setPage] = useState(1);
    useEffect(() => { setPage(1); }, [vm.tab, vm.filtroUsuarioId, vm.busqueda, vm.filtroProducto, vm.fecha, vm.fechaFin, filasVisibles.length]);
    const totalPages = Math.max(1, Math.ceil(filasVisibles.length / PAGE_SIZE));
    const filasPagina = filasVisibles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const handleOpenMenu = (e: React.MouseEvent<HTMLElement>, item: VentaPanelItem) => {
        e.stopPropagation();
        setMenuAnchor(e.currentTarget);
        setMenuItem(item);
    };
    const handleCloseMenu = () => {
        setMenuAnchor(null);
        setMenuItem(null);
    };

    const parseSerie = (ref: string) => ref.split('-')[0] ?? ref;
    const parseCorrelativo = (ref: string) => {
        const parts = ref.split('-');
        return parts.length > 1 ? parseInt(parts[parts.length - 1], 10) || 0 : 0;
    };

    const toComprobanteObj = (item: VentaPanelItem) => ({
        id: item.comprobanteId,
        serie: parseSerie(item.referencia),
        correlativo: parseCorrelativo(item.referencia),
        mtoImpVenta: item.total,
        saldo: item.saldo,
        estadoPago: item.estadoPagoRaw,
        fechaEmision: item.fecha,
        formaPagoTipo: item.formaPagoTipo,
        montoDetraccion: item.montoDetraccion,
        porcentajeDetraccion: item.porcentajeDetraccion,
        cuotas: item.cuotas,
        observaciones: item.observaciones,
        cliente: { nombre: item.cliente, nroDoc: null },
        comprobante: TIPO_CONFIG[item.tipo]?.label ?? item.tipo,
        // Cobranza en campo: para preseleccionar el vendedor de campo al registrar el cobro.
        vendedorCampoId: item.vendedorCampoId ?? null,
        vendedorCampoNombre: item.vendedor,
    });

    // Una nota convertida se cobra en su boleta/factura: cobrarla aquí la cobraba
    // dos veces (IRBA, NV01-13 → F0A1-3) y el backend ya lo rechaza.
    const puedeRegistrarCobro = (item: VentaPanelItem) =>
        item.comprobanteId !== null && !item.esConvertida && (item.estadoPago === 'PARCIAL' || item.estadoPago === 'PENDIENTE');

    // Guarda: ¿se puede convertir este comprobante informal a boleta/factura?
    const puedeDocumentarComprobante = (item: VentaPanelItem) =>
        item.comprobanteId !== null &&
        TIPOS_INFORMALES.has(item.tipo) &&
        !item.esConvertida &&
        item.estadoPago === 'PAGADO';

    // Nota de pedido → Nota de venta: administración convierte el pedido del
    // asesor y ahí baja el stock. Mismo criterio que la lista de notas.
    const puedeHacerNotaVenta = (item: VentaPanelItem) =>
        item.comprobanteId !== null &&
        item.tipo === 'NOTA_PEDIDO' &&
        puedeHacerNotaDeVenta({ tipoDoc: 'NP', convertidoA: item.esConvertida ? 'x' : null }, undefined, authPanel as any);

    // Guarda: ¿se puede documentar este pedido de tienda?
    const puedeDocumentarPedidoTienda = (item: VentaPanelItem) =>
        item.tipo === 'PEDIDO_TIENDA' &&
        item.estadoPago === 'PAGADO';

    const convertirComprobante = useCallback(async (item: VentaPanelItem, defaultType: 'BOLETA' | 'FACTURA') => {
        if (!item.comprobanteId) return;
        try {
            const { data } = await apiClient.get<any>(`/comprobante/${item.comprobanteId}`);
            const comp = data?.data ?? data;
            const cliente = comp?.cliente || null;
            const esRuc = String(cliente?.nroDoc || '').length === 11;
            navigate('/administrador/facturacion/nuevo', {
                state: {
                    defaultType,
                    fromNotaDeVenta: true,
                    notaDeVentaData: {
                        origenComprobanteId: item.comprobanteId,
                        cliente: defaultType === 'FACTURA' && !esRuc ? null : cliente,
                        clienteId: defaultType === 'FACTURA' && !esRuc ? null : comp?.clienteId,
                        observaciones: comp?.observaciones,
                        productos: mapProductosComprobante(comp),
                    },
                },
            });
        } catch {
            alert('No se pudo cargar el comprobante para convertirlo', 'error');
        }
    }, [navigate, alert]);

    const hacerNotaDeVenta = useCallback(async (item: VentaPanelItem) => {
        if (!item.comprobanteId) return;
        try {
            const { data } = await apiClient.get<any>(`/comprobante/${item.comprobanteId}`);
            const comp = data?.data ?? data;
            navigate('/administrador/facturacion/nuevo', {
                state: {
                    defaultType: 'NV',
                    fromNotaDeVenta: true,
                    notaDeVentaData: {
                        origenComprobanteId: item.comprobanteId,
                        origenReferencia: `${comp?.serie}-${String(comp?.correlativo ?? '').padStart(8, '0')}`,
                        cliente: comp?.cliente || null,
                        clienteId: comp?.clienteId,
                        observaciones: comp?.observaciones,
                        ...datosPagoDeNota(comp),
                        productos: (comp?.detalles || []).map(mapDetalleToInvoiceProduct),
                    },
                },
            });
        } catch {
            alert('No se pudo cargar el pedido para convertirlo', 'error');
        }
    }, [navigate, alert]);

    const convertirGuiaComprobante = useCallback(async (item: VentaPanelItem) => {
        if (!item.comprobanteId) return;
        try {
            const { data } = await apiClient.get<any>(`/comprobante/${item.comprobanteId}`);
            const comp = data?.data ?? data;
            navigate('/administrador/facturacion/guia-remision', {
                state: {
                    fromDespachoComprobante: true,
                    comprobanteGuia: {
                        id: item.comprobanteId,
                        referencia: item.referencia,
                        clienteNombre: comp?.cliente?.nombre || item.cliente,
                        clienteNroDoc: comp?.cliente?.nroDoc || '10000000',
                        clienteDireccion: item.agenciaDestino && item.agenciaDestino !== '—' ? item.agenciaDestino : comp?.cliente?.direccion || '',
                        agenciaEnvio: item.tipoEnvio,
                        items: mapProductosComprobante(comp),
                    },
                },
            });
        } catch {
            alert('No se pudo cargar el comprobante para generar la guía', 'error');
        }
    }, [navigate, alert]);

    const convertirPedidoTienda = useCallback(async (item: VentaPanelItem, defaultType: 'BOLETA' | 'FACTURA') => {
        if (!item.pedidoId) return;
        try {
            const { data } = await apiClient.get<any>(`/tienda/pedidos/${item.pedidoId}`);
            const pedido = data?.data ?? data;
            navigate('/administrador/facturacion/nuevo', {
                state: {
                    defaultType,
                    defaultClient: 'CLIENTES_VARIOS',
                    fromPedidoTienda: true,
                    pedidoTiendaData: {
                        id: item.pedidoId,
                        codigoSeguimiento: item.referencia,
                        clienteNombre: item.cliente,
                        clienteTelefono: item.celularDest || '',
                        clienteDireccion: item.agenciaDestino && item.agenciaDestino !== '—' ? item.agenciaDestino : '',
                        tipoEntrega: 'ENVIO',
                        estadoEntrega: item.estadoDespacho === 'ENTREGADO' ? 'ENTREGADO_COMPLETADO' : 'CONFIRMADO',
                        estadoEnvio: item.estadoDespacho,
                        agenciaEnvio: item.tipoEnvio,
                        total: item.total,
                        montoPagado: item.total,
                        saldoPendiente: 0,
                        items: pedido?.items || pedido?.detalles || [],
                        // La sede del pedido: el punto de venta avisa si es otra que la activa.
                        sedeId: pedido?.sedeId ?? null,
                        sede: pedido?.sede ?? null,
                    },
                },
            });
        } catch {
            alert('No se pudo cargar el pedido para convertirlo', 'error');
        }
    }, [navigate, alert]);

    const convertirGuiaPedidoTienda = useCallback(async (item: VentaPanelItem) => {
        if (!item.pedidoId) return;
        navigate('/administrador/facturacion/guia-remision', {
            state: {
                fromPedidoTienda: true,
                pedidoTiendaGuia: {
                    id: item.pedidoId,
                    codigoSeguimiento: item.referencia,
                    clienteNombre: item.cliente,
                    clienteTelefono: item.celularDest || '',
                    clienteDireccion: item.agenciaDestino && item.agenciaDestino !== '—' ? item.agenciaDestino : '',
                    tipoEntrega: 'ENVIO',
                    estadoEnvio: item.estadoDespacho,
                    agenciaEnvio: item.tipoEnvio,
                    total: item.total,
                    montoPagado: item.total,
                    saldoPendiente: 0,
                    items: [],
                },
            },
        });
    }, [navigate]);

    const TABS: { key: TabVentas; label: string; count: number; variant?: 'blue' | 'orange' }[] = [
        { key: 'TODO',         label: 'Todo',         count: vm.countTodo },
        { key: 'VENTAS',       label: 'Ventas',       count: vm.countVentas },
        { key: 'CON_DESPACHO', label: 'Con despacho', count: vm.countDespacho },
        { key: 'POR_COBRAR',   label: 'Por cobrar',   count: vm.countPorCobrar, variant: 'orange' },
    ];
    const vendedoresOptions = usuarios.filter((u) => u.estado === 'ACTIVO');
    const totalVentasDia = Number(vm.totalVentasDia ?? 0);
    const totalPorCobrarDia = Number(vm.totalPorCobrarDia ?? 0);
    const porCobrarGlobalTotal = Number(vm.porCobrarGlobal?.total ?? 0);
    const porCobrarGlobalCantidad = Number(vm.porCobrarGlobal?.cantidad ?? 0);

    const hoyIso = moment().format('YYYY-MM-DD');
    const vistaDeMes = !vm.verTodas && esVistaDeMes(vm.fecha, vm.fechaFin, hoyIso);
    const mesSiguiente = vistaDeMes ? mesVecino(vm.fecha, 1, hoyIso) : null;
    const irAlMes = (r: { fecha: string; fechaFin: string } | null) => {
        if (!r) return;
        vm.setFecha(r.fecha);
        vm.setFechaFin(r.fechaFin);
    };
    // Los KPIs siguen al rango elegido: "hoy" solo cuando lo que se ve es hoy.
    const esUnDia = !vm.verTodas && !(vm.fechaFin && vm.fechaFin > vm.fecha);
    const esHoy = esUnDia && vm.fecha === hoyIso;

    const kpis = [
        {
            label: esHoy ? 'Vendido hoy' : 'Vendido',
            value: `S/ ${totalVentasDia.toFixed(2)}`,
            detail: `${vm.countTodo ?? 0} registro${(vm.countTodo ?? 0) !== 1 ? 's' : ''}${esUnDia ? ' del día' : ''}`,
            icon: 'solar:wallet-money-bold-duotone',
            tone: 'emerald' as const,
        },
        {
            label: esHoy ? 'Por cobrar hoy' : 'Por cobrar',
            value: `S/ ${totalPorCobrarDia.toFixed(2)}`,
            detail: `${vm.countPorCobrar ?? 0} venta${(vm.countPorCobrar ?? 0) !== 1 ? 's' : ''} con saldo${esHoy ? ' hoy' : ''}`,
            icon: 'solar:bill-list-bold-duotone',
            tone: totalPorCobrarDia > 0 ? 'red' as const : 'blue' as const,
        },
        {
            label: 'Pendiente total',
            value: `S/ ${porCobrarGlobalTotal.toFixed(2)}`,
            detail: `${porCobrarGlobalCantidad} cuenta${porCobrarGlobalCantidad !== 1 ? 's' : ''} acumulada${porCobrarGlobalCantidad !== 1 ? 's' : ''}`,
            icon: 'solar:alarm-bold-duotone',
            tone: porCobrarGlobalTotal > 0 ? 'amber' as const : 'blue' as const,
        },
        {
            label: 'Con despacho',
            value: String(vm.countDespacho),
            detail: esUnDia ? 'Ventas del día con seguimiento' : 'Ventas con seguimiento',
            icon: 'solar:delivery-bold-duotone',
            tone: 'blue' as const,
        },
    ];

    return (
        <div className="min-h-screen -m-5 p-5 bg-[#F7F8FB] dark:bg-transparent font-jakarta">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-slate-400 mb-5">
                <Icon icon="solar:home-smile-linear" className="text-base" />
                <span>Panel</span>
                <Icon icon="solar:alt-arrow-right-linear" className="text-xs" />
                <span>Despacho</span>
                <Icon icon="solar:alt-arrow-right-linear" className="text-xs" />
                <span className="font-semibold" style={{ color: ACCENT }}>Ventas del día</span>
            </div>

            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
                <div className="min-w-0">
                    <h1 className="text-[22px] font-extrabold text-slate-800 dark:text-white tracking-tight">Panel de Ventas</h1>
                    <p className="text-sm text-slate-400 mt-0.5">
                        {vm.verTodas
                            ? 'Todas las ventas, de la más reciente a la más antigua, y deuda pendiente acumulada.'
                            : vm.fechaFin && vm.fechaFin > vm.fecha
                            ? 'Resumen del rango seleccionado y deuda pendiente acumulada.'
                            : 'Resumen del día seleccionado y deuda pendiente acumulada.'}
                        {/* El alcance se dice explícitamente: los KPIs y la tabla
                            cambian con él, y antes no había forma de saberlo. */}
                        {vm.esPrincipalAdmin && (
                            <span className="font-semibold">
                                {' '}Mostrando{' '}
                                {vm.sedeVista
                                    ? vm.sedesOpciones.find((s: { id: number; nombre: string }) => s.id === vm.sedeVista)?.nombre ?? 'una sede'
                                    : 'todas las sedes'}.
                            </span>
                        )}
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {/* Periodo rápido: hoy, esta semana (lunes a hoy) o este mes. */}
                    <div className="flex shrink-0 rounded-lg border border-gray-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800" data-testid="periodo-rapido">
                        {([['TODO', 'Todas'], ['DIA', 'Hoy'], ['SEMANA', 'Semana'], ['MES', 'Mes']] as [Periodo, string][]).map(([p, label]) => {
                            const hoy = moment().format('YYYY-MM-DD');
                            const activo = p === 'MES' ? vistaDeMes : periodoActivo(vm.fecha, vm.fechaFin, hoy) === p;
                            return (
                                <button
                                    key={p}
                                    type="button"
                                    onClick={() => {
                                        const r = rangoDePeriodo(p, hoy);
                                        guardarPeriodo(p);
                                        vm.setFecha(r.fecha);
                                        vm.setFechaFin(r.fechaFin);
                                    }}
                                    className={`h-9 rounded-md px-3 text-xs font-bold transition ${activo ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-700'}`}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                    <button
                        onClick={() => vistaDeMes
                            ? irAlMes(mesVecino(vm.fecha, -1, hoyIso))
                            : vm.setFecha(moment(vm.fecha).subtract(1, 'day').format('YYYY-MM-DD'))}
                        data-testid="btn-dia-anterior"
                        disabled={vm.verTodas}
                        className="disabled:cursor-not-allowed disabled:opacity-40 h-11 w-11 grid place-items-center rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                        title={vistaDeMes ? 'Mes anterior' : 'Día anterior'}
                    >
                        <Icon icon="solar:arrow-left-linear" className="text-lg" />
                    </button>
                    <div className="w-40 shrink-0">
                        <Calendar
                            name="fecha"
                            value={vm.fecha && !vm.verTodas ? moment(vm.fecha).format('DD/MM/YYYY') : ''}
                            onChange={handleFecha}
                            className="admin-date-filter"
                            portal
                        />
                    </div>
                    <span className="text-xs font-semibold text-slate-400">hasta</span>
                    <div className="w-40 shrink-0">
                        <Calendar
                            name="fechaFin"
                            value={vm.fechaFin && !vm.verTodas ? moment(vm.fechaFin).format('DD/MM/YYYY') : ''}
                            onChange={handleFecha}
                            className="admin-date-filter"
                            portal
                        />
                    </div>
                    {/* Día de ENTREGA: "qué sale el jueves". Al usarlo deja de
                        importar cuándo se tomó el pedido, así que se muestra
                        aparte y con su propia forma de quitarlo. */}
                    <div className="flex shrink-0 items-center gap-1 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 px-2 py-1 dark:border-indigo-900/40 dark:bg-indigo-950/10">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-indigo-500 dark:text-indigo-300">Sale el</span>
                        <div className="w-36">
                            <Calendar
                                name="fechaEnvio"
                                value={vm.fechaEnvio ? moment(vm.fechaEnvio).format('DD/MM/YYYY') : ''}
                                onChange={(d: string) => {
                                    const iso = moment(d, 'DD/MM/YYYY', true);
                                    vm.setFechaEnvio(iso.isValid() ? iso.format('YYYY-MM-DD') : '');
                                }}
                                className="admin-date-filter"
                                portal
                            />
                        </div>
                        {vm.fechaEnvio && (
                            <button
                                onClick={() => vm.setFechaEnvio('')}
                                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-white hover:text-rose-500 dark:hover:bg-slate-800"
                                title="Quitar el filtro por día de entrega"
                                data-testid="quitar-fecha-envio"
                            >
                                <Icon icon="solar:close-circle-linear" className="text-lg" />
                            </button>
                        )}
                    </div>
                    {vm.fechaFin && !vm.verTodas && (
                        <button
                            onClick={() => vm.setFechaFin('')}
                            className="h-11 w-11 grid place-items-center rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-rose-500 transition-colors"
                            title="Quitar rango (volver a un solo día)"
                        >
                            <Icon icon="solar:close-circle-linear" className="text-lg" />
                        </button>
                    )}
                    <button
                        onClick={() => vistaDeMes
                            ? irAlMes(mesSiguiente)
                            : vm.setFecha(moment(vm.fecha).add(1, 'day').format('YYYY-MM-DD'))}
                        data-testid="btn-dia-siguiente"
                        disabled={vm.verTodas || (vistaDeMes && !mesSiguiente)}
                        className="disabled:cursor-not-allowed disabled:opacity-40 h-11 w-11 grid place-items-center rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                        title={vistaDeMes ? 'Mes siguiente' : 'Día siguiente'}
                    >
                        <Icon icon="solar:arrow-right-linear" className="text-lg" />
                    </button>
                    <button
                        onClick={vm.cargar}
                        className="h-11 px-4 rounded-2xl text-white text-sm font-bold flex items-center gap-1.5 shadow-lg shadow-violet-500/30 hover:brightness-105 transition-all"
                        style={{ background: ACCENT }}
                        title="Recargar"
                    >
                        <Icon icon="solar:refresh-linear" className={vm.loading ? 'animate-spin text-lg' : 'text-lg'} />
                        <span className="hidden sm:inline">Actualizar</span>
                    </button>
                    {/* Menú único "Exportar": PDF, Excel, Reparto y el reporte de envíos,
                        para no seguir llenando la barra de botones. */}
                    <div className="relative" ref={exportMenuRef}>
                        <button
                            type="button"
                            onClick={() => setShowExportMenu(!showExportMenu)}
                            disabled={vm.exportando !== null || vm.exportandoProducto || vm.exportandoReparto}
                            data-testid="btn-exportar-menu"
                            className="h-11 px-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all disabled:opacity-50"
                            title="Exportar y descargar: PDF, Excel, Reparto y el reporte de envíos"
                        >
                            <Icon icon={(vm.exportando !== null || vm.exportandoProducto || vm.exportandoReparto) ? 'svg-spinners:180-ring' : 'solar:download-minimalistic-bold-duotone'} className="text-lg" />
                            Exportar
                            <Icon icon={showExportMenu ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} width={14} />
                        </button>
                        {showExportMenu && (
                            <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#1E2435] border border-gray-100 dark:border-slate-700 rounded-xl shadow-lg z-50 overflow-hidden py-1">
                                <button
                                    type="button"
                                    onClick={() => { setShowExportMenu(false); vm.exportarResumen('pdf', columnasVisiblesCSV); }}
                                    disabled={vm.exportando !== null}
                                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition disabled:opacity-50"
                                    title="PDF imprimible con las ventas que se ven: respeta la pestaña, la búsqueda y los filtros"
                                >
                                    <Icon icon={vm.exportando === 'pdf' ? 'svg-spinners:180-ring' : 'solar:file-text-bold-duotone'} className="text-lg text-rose-500" />
                                    <span className="flex-1 text-left">PDF (lo que se ve)</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setShowExportMenu(false); vm.exportarResumen('excel', columnasVisiblesCSV); }}
                                    disabled={vm.exportando !== null}
                                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition disabled:opacity-50"
                                    title="Excel con las ventas que se ven: respeta la pestaña, la búsqueda y los filtros"
                                >
                                    <Icon icon={vm.exportando === 'excel' ? 'svg-spinners:180-ring' : 'solar:document-add-bold-duotone'} className="text-lg text-emerald-500" />
                                    <span className="flex-1 text-left">Excel (detalle de ventas)</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setShowExportMenu(false); vm.exportarPorProducto(); }}
                                    disabled={vm.exportandoProducto}
                                    data-testid="btn-exportar-producto"
                                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition disabled:opacity-50"
                                    title="Excel por producto: cuánto vendiste de cada uno (cantidad, valor y valor con IGV) en el rango"
                                >
                                    <Icon icon={vm.exportandoProducto ? 'svg-spinners:180-ring' : 'solar:box-bold-duotone'} className="text-lg text-indigo-500" />
                                    <span className="flex-1 text-left">Por producto</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setShowExportMenu(false); vm.exportarReparto(); }}
                                    disabled={vm.exportandoReparto}
                                    data-testid="btn-exportar-reparto"
                                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition disabled:opacity-50"
                                    title="Excel del reparto propio (formato de carga masiva del motorizado) para el rango seleccionado"
                                >
                                    <Icon icon={vm.exportandoReparto ? 'svg-spinners:180-ring' : 'solar:scooter-bold-duotone'} className="text-lg text-fuchsia-500" />
                                    <span className="flex-1 text-left">Reparto (carga del motorizado)</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setShowExportMenu(false); setReporteEnviosAbierto(true); }}
                                    data-testid="btn-reporte-envios"
                                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition"
                                    title="Estadísticas de envíos por courier y rango de fechas (Shalom, Olva, reparto propio o todos): a dónde mandas más mes a mes, entregados y flete, con su Excel"
                                >
                                    <Icon icon="solar:chart-2-bold-duotone" className="text-lg text-sky-500" />
                                    <span className="flex-1 text-left">Reporte de envíos (estadísticas)</span>
                                </button>
                            </div>
                        )}
                    </div>
                    {/* Reparto propio: acceso al panel del jefe (asignar motorizados, confirmar cobros).
                        Solo si la empresa ya usa reparto propio o el usuario es jefe de reparto. */}
                    {verPanelReparto && (
                        <button
                            type="button"
                            onClick={() => navigate(RUTA_PANEL_REPARTO)}
                            title="Asignar pedidos a los motorizados y confirmar lo que cobraron"
                            data-testid="btn-reparto-propio"
                            className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                            <Icon icon="solar:scooter-bold-duotone" className="text-base" />
                            Reparto propio
                        </button>
                    )}
                    {/* Asesora con "Sin paneles de despacho": sin rótulos ni guías en lote. */}
                    {!modoAsesora && (<>
                    {/* Formato del rótulo: ticket 80 mm o etiqueta adhesiva 80×50
                        (impresora etiquetera). Es de la caja, no de la empresa. */}
                    <select
                        value={rotuloFormato}
                        onChange={(e) => setRotuloFormato(e.target.value as RotuloFormato)}
                        title="Formato con el que se imprimen los rótulos (individuales y en lote) desde esta caja"
                        aria-label="Formato del rótulo"
                        data-testid="rotulo-formato"
                        className="h-10 rounded-lg border border-slate-200 bg-white pl-2 pr-8 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300"
                    >
                        {ROTULO_FORMATOS.map((f) => (
                            <option key={f.value} value={f.value} title={f.hint}>
                                {f.label}
                            </option>
                        ))}
                    </select>
                    {rotuloFormato === 'A4_MARCA' && (
                        <button
                            type="button"
                            onClick={() => setDisenoRotuloAbierto(true)}
                            title="Logo, franja, fondo y qué datos lleva el rótulo"
                            data-testid="rotulo-marca-disenar"
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300"
                        >
                            <Icon icon="solar:pallete-2-bold" width={16} /> Diseñar
                        </button>
                    )}
                    {/* Rótulos de los paquetes en preparación (uno por página).
                        El botón imprime; la flecha abre el selector para elegir
                        solo algunas filas en vez de todo lo que está en Preparando. */}
                    <div className="relative flex">
                        <button
                            type="button"
                            onClick={() => setRotulosLote(rotulosAImprimir(preparandoParaRotulo, seleccionRotulos))}
                            disabled={rotulosResumen.vacio || rotulosLote.length > 0}
                            title={
                                preparandoParaRotulo.length === 0
                                    ? 'No hay despachos en Preparando en la lista'
                                    : rotulosResumen.vacio
                                        ? 'No marcaste ningún rótulo: abre la flecha y elige al menos uno'
                                        : rotulosResumen.todos
                                            ? `Imprimir los ${rotulosResumen.total} rótulo(s) en Preparando de la lista`
                                            : `Imprimir ${rotulosResumen.marcados} de ${rotulosResumen.total} rótulo(s) marcados`
                            }
                            data-testid="rotulos-imprimir"
                            className="inline-flex items-center gap-1.5 h-10 pl-3 pr-2.5 rounded-l-lg border border-r-0 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Icon icon="solar:printer-2-bold-duotone" className="text-lg" />
                            Rótulos
                            {preparandoParaRotulo.length > 0 && (
                                <span
                                    data-testid="rotulos-badge"
                                    className="min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-white text-[10px] font-black"
                                    style={{ background: rotulosResumen.todos ? '#F59E0B' : ACCENT }}
                                >
                                    {rotulosResumen.marcados}
                                </span>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowRotulosMenu((v) => !v)}
                            disabled={preparandoParaRotulo.length === 0}
                            title="Elegir qué rótulos imprimir"
                            aria-label="Elegir qué rótulos imprimir"
                            data-testid="rotulos-selector"
                            className="inline-flex items-center h-10 px-2 rounded-r-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-gray-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Icon icon="solar:alt-arrow-down-bold" className="text-xs" />
                        </button>
                        {showRotulosMenu && preparandoParaRotulo.length > 0 && (
                            <>
                                <div className="fixed inset-0 z-20" onClick={() => setShowRotulosMenu(false)} />
                                <div className="absolute right-0 top-full mt-2 z-30 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl p-3">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                            Rótulos a imprimir
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setSeleccionRotulos(alternarTodos(preparandoParaRotulo, seleccionRotulos))}
                                            data-testid="rotulos-todos"
                                            className="text-[11px] font-bold hover:underline"
                                            style={{ color: ACCENT }}
                                        >
                                            {rotulosResumen.todos ? 'Ninguno' : 'Todos'}
                                        </button>
                                    </div>
                                    <div className="max-h-72 overflow-y-auto -mx-1 px-1 space-y-0.5">
                                        {preparandoParaRotulo.map((r) => {
                                            const marcado = estaMarcado(seleccionRotulos, r.comprobanteId);
                                            return (
                                                <label
                                                    key={r.comprobanteId}
                                                    className="flex items-start gap-2.5 px-2 py-1.5 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/60"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={marcado}
                                                        onChange={() => setSeleccionRotulos(alternarRotulo(preparandoParaRotulo, seleccionRotulos, r.comprobanteId))}
                                                        data-testid={`rotulo-check-${r.comprobanteId}`}
                                                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600"
                                                        style={{ accentColor: ACCENT }}
                                                    />
                                                    <span className="min-w-0 flex-1">
                                                        <span className="block text-xs font-bold text-slate-700 dark:text-gray-200 truncate">
                                                            {r.referencia}
                                                        </span>
                                                        <span className="block text-[11px] text-slate-500 dark:text-gray-400 truncate">
                                                            {r.cliente || 'Sin cliente'}
                                                            {r.courier ? ` · ${r.courier}` : ''}
                                                        </span>
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRotulosLote(rotulosAImprimir(preparandoParaRotulo, seleccionRotulos));
                                            setShowRotulosMenu(false);
                                        }}
                                        disabled={rotulosResumen.vacio || rotulosLote.length > 0}
                                        data-testid="rotulos-imprimir-seleccion"
                                        className="mt-2.5 w-full px-3 py-2 rounded-xl text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                                        style={{ background: ACCENT }}
                                    >
                                        {rotulosResumen.vacio
                                            ? 'Marca al menos uno'
                                            : `Imprimir ${rotulosResumen.marcados} rótulo${rotulosResumen.marcados === 1 ? '' : 's'}`}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                    </>)}
                </div>
            </div>

            <KpiHero
                className="mb-5"
                cards={kpis.map((k) => ({ label: k.label, value: k.value, detail: k.detail }))}
            />

            {/* Asesora con "Sin paneles de despacho": sin operaciones logísticas. */}
            {!modoAsesora && (<>
            {/* Operaciones logísticas: picking, packing, rótulos y plantillas de courier
                sobre los envíos de la vista. */}
            <OperacionesLogisticasBar
                items={vm.filtrados}
                diaLabel={
                    vm.fechaEnvio
                        ? `Sale el ${moment(vm.fechaEnvio).format('DD/MM/YYYY')}`
                        : vm.verTodas
                          ? 'Todas las ventas'
                          : vm.fechaFin && vm.fechaFin > vm.fecha
                          ? `Del ${moment(vm.fecha).format('DD/MM')} al ${moment(vm.fechaFin).format('DD/MM')}`
                          : `Ventas del ${moment(vm.fecha).format('DD/MM/YYYY')}`
                }
                rotulosDisponibles={rotulosAImprimir(preparandoParaRotulo, seleccionRotulos).length}
                onRotulos={() => setRotulosLote(rotulosAImprimir(preparandoParaRotulo, seleccionRotulos))}
            />
            </>)}

            {/* Reparto propio / motorizado: resumen del rango (solo si hay despachos propios) */}
            {!modoAsesora && vm.repartoResumen && (Number(vm.repartoResumen.totales?.pedidos ?? 0) > 0 || (vm.repartoResumen.otrasFechas?.length ?? 0) > 0) && (
                <div className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50/60 p-4 dark:border-fuchsia-900/40 dark:bg-fuchsia-950/10" data-testid="reparto-resumen">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-black uppercase tracking-widest text-fuchsia-700 dark:text-fuchsia-300 flex items-center gap-1.5">
                            <Icon icon="solar:scooter-bold-duotone" className="text-base" />
                            Reparto propio · {vm.verTodas ? 'todo' : moment(vm.fecha).format('DD/MM')}{!vm.verTodas && vm.fechaFin && vm.fechaFin > vm.fecha ? ` – ${moment(vm.fechaFin).format('DD/MM')}` : ''}
                            <span className="ml-1 font-semibold normal-case tracking-normal text-fuchsia-500/80 dark:text-fuchsia-300/70">(por fecha de entrega)</span>
                        </p>
                        {Number(vm.repartoResumen.incompletos?.length ?? 0) > 0 && (
                            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                <Icon icon="solar:danger-triangle-bold" />
                                {vm.repartoResumen.incompletos.length} con datos incompletos: {vm.repartoResumen.incompletos.slice(0, 3).map((i: any) => i.documento).join(', ')}{vm.repartoResumen.incompletos.length > 3 ? '…' : ''}
                            </span>
                        )}
                    </div>
                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                            { label: 'Pedidos', value: vm.repartoResumen.totales.pedidos },
                            { label: 'Contraentrega', value: vm.repartoResumen.totales.contraentrega },
                            { label: 'A cobrar (S/)', value: Number(vm.repartoResumen.totales.montoCobrar).toFixed(2) },
                            { label: 'Entregados', value: vm.repartoResumen.totales.entregados },
                        ].map((k) => (
                            <div key={k.label} className="rounded-xl bg-white/80 dark:bg-slate-900/40 px-3 py-2">
                                <p className="text-lg font-black text-slate-900 dark:text-white leading-tight">{k.value}</p>
                                <p className="text-[11px] text-slate-500">{k.label}</p>
                            </div>
                        ))}
                    </div>
                    {Array.isArray(vm.repartoResumen.porDistrito) && vm.repartoResumen.porDistrito.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                            {vm.repartoResumen.porDistrito.slice(0, 8).map((d: any) => (
                                <span key={d.nombre} className="rounded-lg bg-white dark:bg-slate-800 border border-fuchsia-100 dark:border-fuchsia-900/40 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                                    {d.nombre} · {d.pedidos}{d.montoCobrar > 0 ? ` · S/ ${Number(d.montoCobrar).toFixed(2)}` : ''}
                                </span>
                            ))}
                        </div>
                    )}
                    {Array.isArray(vm.repartoResumen.otrasFechas) && vm.repartoResumen.otrasFechas.length > 0 && (
                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300" data-testid="reparto-otras-fechas">
                            <Icon icon="solar:calendar-mark-bold-duotone" className="text-fuchsia-500" />
                            Por entregar otro día (no salen en este Excel):
                            {vm.repartoResumen.otrasFechas.map((o: any) => (
                                <button key={o.fecha} type="button"
                                    onClick={() => { vm.setFecha(o.fecha); vm.setFechaFin(''); }}
                                    title="Ver ese día"
                                    className="rounded-lg border border-fuchsia-200 bg-white px-2 py-0.5 font-bold text-fuchsia-700 hover:bg-fuchsia-100 dark:border-fuchsia-900/40 dark:bg-slate-800 dark:text-fuchsia-300">
                                    {moment(o.fecha).format('DD/MM')} · {o.pedidos}
                                </button>
                            ))}
                        </p>
                    )}
                </div>
            )}

            {/* Tabs + filtros */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap mb-4">
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                    {TABS.map((t) => (
                        <TabBtn key={t.key} active={vm.tab === t.key} onClick={() => vm.setTab(t.key)} label={t.label} count={t.count} variant={t.variant} />
                    ))}
                </div>
                <div className="flex gap-2 flex-wrap ml-auto items-center">
                    {/* Alcance por sede: el admin de la sede principal ve TODAS por defecto.
                        Antes no había forma de acotar y el encabezado decía "Sede Principal"
                        mientras la tabla y los KPIs mostraban todas las sedes. */}
                    {vm.esPrincipalAdmin && vm.sedesOpciones.length > 1 && (
                        <div className="w-[280px] shrink-0">
                            <Select
                                error=""
                                label="Sede"
                                withLabel={false}
                                name="sedeVista"
                                defaultValue="Todas las sedes (consolidado)"
                                value={
                                    vm.sedeVista
                                        ? vm.sedesOpciones.find((x: { id: number; nombre: string }) => x.id === vm.sedeVista)?.nombre ?? ''
                                        : 'Todas las sedes (consolidado)'
                                }
                                onChange={(id: any) => vm.setSedeVista(Number(id) === 0 ? null : Number(id))}
                                options={sedesSelectOptions}
                            />
                        </div>
                    )}
                    {/* Filtros secundarios agrupados: la fila tenía 9 controles y los
                        selects se recortaban. Solo queda a la vista lo que cambia los
                        totales (sede) o el layout (columnas), más la búsqueda. */}
                    <div className="relative">
                        <button
                            onClick={() => setShowFiltrosMenu((v) => !v)}
                            title="Filtrar por repartidor, vendedor, producto, serie o documento"
                            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-bold transition-all whitespace-nowrap ${
                                filtrosActivos > 0 || showFiltrosMenu
                                    ? 'bg-blue-100 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300'
                                    : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700'
                            }`}
                        >
                            <Icon icon="solar:filter-bold-duotone" className="text-base" />
                            Filtros
                            {filtrosActivos > 0 && (
                                <span className="min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-blue-600 text-white text-[10px] font-black">
                                    {filtrosActivos}
                                </span>
                            )}
                        </button>
                        {showFiltrosMenu && (
                            <>
                                <div className="fixed inset-0 z-20" onClick={() => setShowFiltrosMenu(false)} />
                                <div className="absolute right-0 mt-2 z-30 w-72 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl p-3 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Filtros</span>
                                        {filtrosActivos > 0 && (
                                            <button onClick={limpiarFiltros} className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline">Limpiar</button>
                                        )}
                                    </div>
                        {/* Courier (Shalom, Olva, reparto propio…) */}
                        {opcionesCourier(vm.items ?? []).length > 0 && (
                            <select
                                value={vm.filtroCourier}
                                onChange={(e) => vm.setFiltroCourier(e.target.value)}
                                data-testid="filtro-courier"
                                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-full"
                            >
                                <option value="">Todos los couriers</option>
                                {opcionesCourier(vm.items ?? []).map((c) => (
                                    <option key={c.value} value={c.value}>{c.label}</option>
                                ))}
                            </select>
                        )}
                        {/* Estado de entrega: los mismos de la columna Despacho */}
                        <select
                            value={vm.filtroEstado}
                            onChange={(e) => vm.setFiltroEstado(e.target.value)}
                            data-testid="filtro-estado-despacho"
                            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-full"
                        >
                            <option value="">Todos los estados de entrega</option>
                            {ESTADOS_DESPACHO.map((e) => (
                                <option key={e.value} value={e.value}>{e.label}</option>
                            ))}
                        </select>
                        {/* Filtro repartidor */}
                        {!modoAsesora && vm.repartidoresOpciones.length > 0 && (
                            <select
                                value={vm.filtroRepartidorId === undefined ? '' : vm.filtroRepartidorId === null ? 'sin' : String(vm.filtroRepartidorId)}
                                onChange={(e) => {
                                    const v = e.target.value;
                                    if (v === '') vm.setFiltroRepartidorId(undefined);
                                    else if (v === 'sin') vm.setFiltroRepartidorId(null);
                                    else vm.setFiltroRepartidorId(Number(v));
                                }}
                                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-600 dark:text-gray-300 focus:outline-none focus:border-[var(--accent)] transition-colors w-full"
                            >
                                <option value="">Todos los repartidores</option>
                                <option value="sin">Sin asignar</option>
                                {vm.repartidoresOpciones
                                    .filter((r) => r.id !== null)
                                    .map((r) => (
                                        <option key={r.id} value={String(r.id)}>{r.nombre}</option>
                                    ))}
                            </select>
                        )}
                        {vm.canFilterByUsuario && (
                            <select
                                value={vm.filtroUsuarioId ?? ''}
                                onChange={(e) => vm.setFiltroUsuarioId(e.target.value ? Number(e.target.value) : null)}
                                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-600 dark:text-gray-300 focus:outline-none focus:border-[var(--accent)] transition-colors w-full"
                            >
                                <option value="">Todos los vendedores</option>
                                {vendedoresOptions.map((usuario) => (
                                    <option key={usuario.id} value={usuario.id}>{usuario.nombre}</option>
                                ))}
                            </select>
                        )}
                        {/* Filtro por Canal de venta (de dónde llegó la venta) */}
                        <select
                            value={vm.filtroCanal}
                            onChange={(e) => vm.setFiltroCanal(e.target.value)}
                            data-testid="filtro-canal-venta"
                            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-600 dark:text-gray-300 focus:outline-none"
                        >
                            <option value="">Todos los canales</option>
                            {CANALES_VENTA.map((c) => (
                                <option key={c.codigo} value={c.codigo}>{c.nombre}</option>
                            ))}
                            <option value={CANAL_SIN_MARCAR}>Sin canal marcado</option>
                        </select>
                        {/* Filtro por Producto */}
                        <div className="relative">
                            <Icon icon="solar:box-minimalistic-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                            <input
                                type="text"
                                placeholder="Producto"
                                value={vm.filtroProducto}
                                onChange={(e) => vm.setFiltroProducto(e.target.value)}
                                className="h-9 pl-9 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-gray-200 placeholder:text-slate-400 focus:outline-none focus:border-[var(--accent)] transition-colors w-full"
                            />
                        </div>
                        {/* Filtro Serie Garantía */}
                        <div className="relative">
                            <Icon icon="solar:shield-check-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                            <input
                                type="text"
                                placeholder="N° serie garantía"
                                value={vm.filtroSerie}
                                onChange={(e) => vm.setFiltroSerie(e.target.value.toUpperCase())}
                                className="h-9 pl-9 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-gray-200 placeholder:text-slate-400 focus:outline-none focus:border-[var(--accent)] transition-colors w-full"
                            />
                        </div>
                        {/* Filtro DNI */}
                        <div className="relative">
                            <Icon icon="solar:card-2-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                            <input
                                type="text"
                                placeholder="DNI / RUC"
                                value={vm.filtroDni}
                                onChange={(e) => vm.setFiltroDni(e.target.value)}
                                className="h-9 pl-9 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-gray-200 placeholder:text-slate-400 focus:outline-none focus:border-[var(--accent)] transition-colors w-full"
                            />
                        </div>
                                </div>
                            </>
                        )}
                    </div>
                    {/* Configurar columnas visibles (reemplaza el toggle de productos) */}
                    <div className="relative">
                        <button
                            onClick={() => setShowColsMenu((s) => !s)}
                            title="Elegir qué columnas ver"
                            className={`flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-sm font-bold transition-all whitespace-nowrap ${
                                showColsMenu
                                    ? 'bg-violet-50 border-violet-200 text-violet-600 dark:bg-violet-900/20 dark:border-violet-800 dark:text-violet-300'
                                    : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-gray-400 dark:hover:bg-slate-700'
                            }`}
                        >
                            <Icon icon="solar:tuning-square-bold-duotone" className="text-base" />
                            Columnas
                        </button>
                        {showColsMenu && (
                            <>
                                <div className="fixed inset-0 z-20" onClick={() => setShowColsMenu(false)} />
                                <div className="absolute right-0 mt-2 z-30 w-60 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-[0_8px_30px_rgba(15,23,42,0.12)] p-2">
                                    <div className="flex items-center justify-between px-2 py-1.5">
                                        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Columnas visibles</span>
                                        <button onClick={resetCols} className="text-[11px] font-bold hover:underline" style={{ color: ACCENT }}>Restablecer</button>
                                    </div>
                                    <div className="max-h-72 overflow-y-auto">
                                        {COLUMNAS_CONFIG
                                            .filter((c) => !c.soloAdminPrincipal || vm.esPrincipalAdmin)
                                            .filter((c) => !(c.key === 'clave' && datosProtegidos))
                                            .map((c) => (
                                                <label key={c.key} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={col(c.key)}
                                                        onChange={() => toggleCol(c.key)}
                                                        className="w-4 h-4 rounded border-slate-300 accent-[var(--accent,#7551FF)]"
                                                    />
                                                    <span className="text-sm text-slate-700 dark:text-gray-200">{c.label}</span>
                                                </label>
                                            ))}
                                    </div>
                                    <p className="px-2 pt-2 mt-1 border-t border-slate-100 dark:border-slate-700 text-[10px] text-slate-400">
                                        Se guarda para tus próximas sesiones.
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                    {/* Búsqueda */}
                    <div className="relative">
                        <Icon icon="solar:magnifer-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                        <input
                            type="text"
                            placeholder="Buscar..."
                            value={vm.busqueda}
                            onChange={(e) => vm.setBusqueda(e.target.value)}
                            className="h-9 pl-9 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-gray-200 placeholder:text-slate-400 focus:outline-none focus:border-[var(--accent)] transition-colors w-48"
                        />
                    </div>
                </div>
            </div>

            {/* Tabla */}
            <div className="bg-white dark:bg-[#111827] rounded-3xl shadow-[0_2px_20px_rgba(15,23,42,0.05)] dark:shadow-none dark:border dark:border-slate-800 overflow-hidden">
                <AutoScrollTable>
                    <table className="w-full text-sm border-collapse">
                        <thead>
                            <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="px-3 py-3 text-left whitespace-nowrap">Fecha</th>
                                <th className="px-3 py-3 text-left whitespace-nowrap">Referencia</th>
                                <th className="px-3 py-3 text-left">Tipo</th>
                                {vm.esPrincipalAdmin && col('sede') && (
                                    <th className="px-3 py-3 text-left whitespace-nowrap">Sede</th>
                                )}
                                <th className="px-3 py-3 text-left">Cliente</th>
                                <th className="px-3 py-3 text-right whitespace-nowrap">Total</th>
                                {col('saldo') && <th className="px-3 py-3 text-right whitespace-nowrap">Saldo</th>}
                                {col('mpago') && <th className="px-3 py-3 text-left whitespace-nowrap">M.Pago</th>}
                                <th className="px-3 py-3 text-left">Pago</th>
                                {mostrarProductos && (
                                    <th className="px-3 py-3 text-left text-violet-500 whitespace-nowrap">
                                        <span className="flex items-center gap-1">
                                            <Icon icon="solar:box-bold-duotone" className="text-sm" />
                                            Productos
                                        </span>
                                    </th>
                                )}
                                {col('sunat') && <th className="px-3 py-3 text-left">SUNAT</th>}
                                {col('despacho') && <th className="px-3 py-3 text-left">Despacho</th>}
                                {col('fechaEnvio') && <th className="px-3 py-3 text-left whitespace-nowrap">Fecha de envío</th>}
                                {col('recurrente') && <th className="px-3 py-3 text-left">Recurrente</th>}
                                {col('turno') && <th className="px-3 py-3 text-left">Turno</th>}
                                {col('celular') && <th className="px-3 py-3 text-left">Celular</th>}
                                {col('agencia') && <th className="px-3 py-3 text-left">Agencia</th>}
                                {col('clave') && <th className="px-3 py-3 text-left whitespace-nowrap">Clave de retiro</th>}
                                {col('paq') && <th className="px-3 py-3 text-center whitespace-nowrap">Paq.</th>}
                                {col('repartidor') && <th className="px-3 py-3 text-left">Repartidor</th>}
                                <th className="px-3 py-3 text-left">Vendedor</th>
                                {col('dirigidoA') && <th className="px-3 py-3 text-left whitespace-nowrap">Cobro dirigido a</th>}
                                <th className="px-3 py-3 text-center">Acc.</th>
                            </tr>
                        </thead>
                        <tbody>
                            {vm.loading ? (
                                Array.from({ length: 8 }).map((_, i) => (
                                    <tr key={i} className="border-b border-slate-50 dark:border-slate-800">
                                        <td colSpan={totalCols} className="py-3.5 px-3">
                                            <div className="h-6 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                                        </td>
                                    </tr>
                                ))
                            ) : filasVisibles.length === 0 ? (
                                <tr>
                                    <td colSpan={totalCols} className="py-16 text-center">
                                        <Icon icon="solar:inbox-linear" className="text-5xl text-slate-200 dark:text-slate-700 mx-auto mb-2" />
                                        <p className="text-slate-400 text-sm">No hay ventas para este día</p>
                                    </td>
                                </tr>
                            ) : (
                                filasPagina.map((item) => {
                                    const tipoConf = TIPO_CONFIG[item.tipo] ?? { label: item.tipo, cls: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' };
                                    // Convertida: su estado de pago es el del formal, no el que quedó en la nota.
                                    const pagoConf = item.esConvertida
                                        ? { label: 'Ver formal', dot: 'bg-slate-400', cls: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' }
                                        : PAGO_CONFIG[item.estadoPago] ?? PAGO_CONFIG.PENDIENTE;
                                    const sunatConf = SUNAT_CONFIG[item.estadoSunat] ?? SUNAT_CONFIG.NO_APLICA;
                                    const rowCls = item.esConvertida
                                        ? 'opacity-50 bg-slate-50/60 dark:bg-slate-800/40'
                                        : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40';

                                    return (
                                        <tr key={`${item.tipo}-${item.id}`} className={`border-b border-slate-50 dark:border-slate-800 transition-colors ${rowCls}`}>
                                            <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap">
                                                <div>{moment(item.fecha).format('DD/MM/YY')}</div>
                                                <div className="text-[10px] opacity-70">{moment(item.fecha).format('HH:mm')}</div>
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-600 dark:text-gray-300 whitespace-nowrap">
                                                <span className={item.esConvertida ? 'line-through' : ''}>
                                                    {item.referencia}
                                                </span>
                                                {item.esConvertida && item.convertidaEn && (
                                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                                                        → {item.convertidaEn}
                                                    </div>
                                                )}
                                                {item.origenReferencia && (
                                                    <div className="text-[10px] text-violet-500 font-normal mt-0.5">
                                                        origen: {item.origenReferencia}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <div className="flex flex-col gap-0.5 items-start">
                                                    <Badge label={tipoConf.label} cls={tipoConf.cls} />
                                                    {item.esConvertida && (
                                                        <Badge label="Convertida" cls="bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" />
                                                    )}
                                                    {/* Pedido con productos en preventa: espera mercadería o ya está lista. */}
                                                    {(() => {
                                                        const preventa = etiquetaPreventaDePedido(item.preventa);
                                                        return preventa ? (
                                                            <span data-testid={`etiqueta-preventa-${item.id}`} title={preventa.titulo}>
                                                                <Badge label={preventa.texto} cls={CLASE_ETIQUETA_PREVENTA(preventa.lista)} />
                                                            </span>
                                                        ) : null;
                                                    })()}
                                                </div>
                                            </td>
                                            {vm.esPrincipalAdmin && col('sede') && (
                                                <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap max-w-[100px] truncate" title={item.sede}>
                                                    {item.sede}
                                                </td>
                                            )}
                                            <td className="px-3 py-2.5 max-w-[160px]">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 text-white grid place-items-center text-xs font-bold shrink-0">
                                                        {(item.cliente || '?').charAt(0).toUpperCase()}
                                                    </div>
                                                    <span className="font-semibold text-slate-700 dark:text-gray-200 text-sm truncate" title={item.cliente}>
                                                        {item.cliente}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-3 py-2.5 text-sm font-bold text-right whitespace-nowrap">
                                                <span className={item.esConvertida ? 'line-through text-slate-400' : 'text-slate-800 dark:text-white'}>
                                                    S/ {Number(item.total ?? 0).toFixed(2)}
                                                </span>
                                            </td>
                                            {col('saldo') && (
                                                <td className="px-3 py-2.5 text-sm font-bold text-right whitespace-nowrap">
                                                    {!item.esConvertida && (item.saldo ?? 0) > 0 ? (
                                                        <span className="text-rose-500">
                                                            S/ {Number(item.saldo ?? 0).toFixed(2)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-300 dark:text-slate-600">—</span>
                                                    )}
                                                </td>
                                            )}
                                            {col('mpago') && (
                                                <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap">
                                                    {item.metodoPago}
                                                    {/* Mixto: cuánto entró por cada medio, no solo la palabra. */}
                                                    {String(item.metodoPago).toUpperCase() === 'MIXTO' && lineasPagoMixto(item).map((l) => (
                                                        <span key={l.method} className="block text-[10px] text-gray-400 dark:text-slate-500">
                                                            {etiquetaMedioPago(l.method)} S/ {l.amount.toFixed(2)}
                                                        </span>
                                                    ))}
                                                </td>
                                            )}
                                            <td className="px-3 py-2.5">
                                                <Pill label={pagoConf.label} cls={pagoConf.cls} dot={pagoConf.dot} />
                                            </td>
                                            {mostrarProductos && (
                                                <td className="px-3 py-2.5 max-w-[220px]">
                                                    {item.productos && item.productos.length > 0 ? (() => {
                                                        const prodKey = `${item.tipo}-${item.id}`;
                                                        const abierto = prodPopover === prodKey;
                                                        const visibles = abierto ? item.productos : item.productos.slice(0, 3);
                                                        return (
                                                            <div className="space-y-1">
                                                                {visibles.map((prod, idx) => (
                                                                    <div key={idx} className="flex items-center gap-1.5">
                                                                        <span className="flex-shrink-0 min-w-[22px] h-[18px] flex items-center justify-center rounded-md bg-violet-50 dark:bg-violet-900/20 text-[9px] font-black text-violet-600 dark:text-violet-300 px-1">
                                                                            {prod.cantidad}x
                                                                        </span>
                                                                        <span className={`text-[10px] text-slate-600 dark:text-gray-300 leading-tight ${abierto ? '' : 'truncate'}`} title={prod.nombre}>
                                                                            {prod.nombre}
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                                {item.productos.length > 3 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setProdPopover(abierto ? null : prodKey)}
                                                                        className="text-[9px] font-bold text-violet-600 dark:text-violet-400 hover:underline pl-0.5"
                                                                    >
                                                                        {abierto ? 'ver menos' : `+${item.productos.length - 3} más · ver todos`}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        );
                                                    })() : (
                                                        <span className="text-slate-300 dark:text-slate-600 text-xs">—</span>
                                                    )}
                                                </td>
                                            )}
                                            {col('sunat') && (
                                                <td className="px-3 py-2.5">
                                                    <Pill label={sunatConf.label} cls={sunatConf.cls} dot={item.estadoSunat === 'NO_APLICA' ? undefined : sunatConf.dot} />
                                                </td>
                                            )}
                                            {col('despacho') && (
                                                <td className="px-3 py-2.5">
                                                    <EstadoDespachoSelector item={item} onChange={vm.actualizarEstado} bloqueado={estadoBloqueado} />
                                                </td>
                                            )}
                                            {col('fechaEnvio') && (
                                                <td className="px-3 py-2.5 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                                    {fechaDeEnvio(item)}
                                                </td>
                                            )}
                                            {col('recurrente') && (() => {
                                                const r = recurrencia((item as any).clienteCompras);
                                                return (
                                                    <td className="px-3 py-2.5 whitespace-nowrap">
                                                        {r.texto === '—' ? (
                                                            <span className="text-xs text-gray-400">—</span>
                                                        ) : (
                                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${r.clase}`}>
                                                                {r.texto}
                                                            </span>
                                                        )}
                                                    </td>
                                                );
                                            })()}
                                            {col('turno') && (
                                                <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap">
                                                    {item.estadoDespacho !== 'NO_APLICA' ? (item.turnoEnvio ?? '—') : '—'}
                                                </td>
                                            )}
                                            {col('celular') && (
                                                <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap">
                                                    {item.estadoDespacho !== 'NO_APLICA' ? (item.celularDest ?? '—') : '—'}
                                                </td>
                                            )}
                                            {col('agencia') && (
                                                <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 max-w-[140px]" title={item.agenciaDestino}>
                                                    {/* Domicilio o agencia; a domicilio, distrito/provincia y referencia. */}
                                                    {item.estadoDespacho !== 'NO_APLICA'
                                                        ? <DestinoEnvio envio={{ ...item, referencia: item.referenciaEnvio }} />
                                                        : <div className="truncate">—</div>}
                                                </td>
                                            )}
                                            {col('clave') && (
                                                <td className="px-3 py-2.5 whitespace-nowrap">
                                                    <ClaveRetiroCelda clave={item.estadoDespacho !== 'NO_APLICA' ? item.claveEnvio : ''} />
                                                </td>
                                            )}
                                            {col('paq') && (
                                                <td className="px-3 py-2.5 text-xs text-center text-slate-500 dark:text-gray-400">
                                                    {item.estadoDespacho !== 'NO_APLICA' ? (item.nroPaquetes ?? '—') : '—'}
                                                </td>
                                            )}
                                            {col('repartidor') && (
                                                <td className="px-3 py-2.5 text-xs whitespace-nowrap" title={quienLlevaEnLista(item)?.texto}>
                                                    {/* Etiqueta de color: quien alista ubica rápido con quién va
                                                        (repartidor, o el courier si va por Shalom/Olva). */}
                                                    {(() => {
                                                        const q = quienLlevaEnLista(item);
                                                        if (!q) return <span className="text-gray-400">—</span>;
                                                        if (!q.color) return <span className="text-gray-400">{q.texto}</span>;
                                                        return (
                                                            <span
                                                                data-testid="badge-repartidor"
                                                                className="inline-block max-w-[110px] truncate rounded-full px-2 py-0.5 text-[11px] font-bold"
                                                                style={{ color: q.color, backgroundColor: `${q.color}1f` }}
                                                            >
                                                                {q.texto}
                                                            </span>
                                                        );
                                                    })()}
                                                </td>
                                            )}
                                            <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 max-w-[100px] truncate" title={item.vendedor}>
                                                {item.vendedor}
                                            </td>
                                            {col('dirigidoA') && (
                                                <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap">
                                                    {item.dirigidoA ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="truncate max-w-[150px]" title={item.dirigidoA}>{item.dirigidoA}</span>
                                                            {(item.comprobantesPago?.length ?? 0) > 0 && (
                                                                <a
                                                                    href={item.comprobantesPago![0]}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    title="Ver comprobante de pago subido"
                                                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300 text-[10px] font-bold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                                                                >
                                                                    <Icon icon="mdi:paperclip" width={12} height={12} />
                                                                    {item.comprobantesPago!.length > 1 ? item.comprobantesPago!.length : ''}
                                                                </a>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-300 dark:text-slate-600">—</span>
                                                    )}
                                                </td>
                                            )}
                                            <td className="px-3 py-2.5 text-center">
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleOpenMenu(e, item)}
                                                    className="h-8 w-8 grid place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 transition-colors mx-auto"
                                                >
                                                    <Icon icon="mdi:dots-vertical" width={18} height={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </AutoScrollTable>
                {vm.truncado && (
                    <p data-testid="panel-truncado" className="border-t border-gray-100 px-4 py-2.5 text-xs text-amber-700 dark:border-slate-800 dark:text-amber-400">
                        Se muestran las {LIMITE_TODAS} ventas más recientes. Para ver las anteriores, elige una fecha.
                    </p>
                )}
                {filasVisibles.length > PAGE_SIZE && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">
                            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filasVisibles.length)} de {filasVisibles.length}
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Anterior</button>
                            <span className="px-2 text-slate-500 dark:text-slate-400">{page} / {totalPages}</span>
                            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Siguiente</button>
                        </div>
                    </div>
                )}
            </div>

            {/* Modales */}
            {canalItem && (
                <Modal isOpenModal closeModal={() => setCanalItem(null)} title={`Canal de venta · ${canalItem.referencia}`} width="460px" position="center" icon="solar:map-arrow-square-bold-duotone">
                    <div className="space-y-3 rounded-b-2xl bg-white p-5 dark:bg-[#111827]">
                        <p className="text-xs text-gray-500 dark:text-gray-400">Marca por dónde llegó esta venta. No cambia el comprobante ni lo que ve SUNAT; sirve para ver en el Dashboard qué canal vende más.</p>
                        <CanalVentaPicker
                            value={canalItem.canalVenta}
                            onChange={async (canal) => { if (await vm.cambiarCanalVenta(canalItem, canal)) setCanalItem(null); }}
                        />
                    </div>
                </Modal>
            )}
            {detalleId && (
                <ModalDetalleComprobante
                    comprobanteId={detalleId}
                    isOpen={true}
                    onClose={() => setDetalleId(null)}
                    onUpdated={vm.cargar}
                />
            )}
            {editDespachoId && (
                <EditarDespachoModal
                    comprobanteId={editDespachoId}
                    onClose={() => setEditDespachoId(null)}
                    onSuccess={() => { setEditDespachoId(null); vm.cargar(); }}
                />
            )}
            <ModalConfirm
                isOpenModal={vm.rotulosPorConfirmar.length > 0}
                setIsOpenModal={(v) => { if (!v) vm.setRotulosPorConfirmar([]); }}
                title="¿Se imprimieron los rótulos?"
                information={`Si ya los imprimiste, ${vm.rotulosPorConfirmar.length === 1 ? 'el pedido pasa' : `los ${vm.rotulosPorConfirmar.length} pedidos pasan`} a Confirmado y no vuelven a salir en el próximo lote. Si solo querías ver cómo quedan, cancela: siguen en Preparando.`}
                confirmText="Sí, marcar Confirmado"
                confirmSubmit={() => { const ids = vm.rotulosPorConfirmar; vm.setRotulosPorConfirmar([]); void vm.marcarRotulosImpresos(ids); }}
            />
            <ModalConfirm
                isOpenModal={confirmDespachoItem !== null}
                setIsOpenModal={(v) => { if (!v) setConfirmDespachoItem(null); }}
                title="Este pedido ya fue entregado"
                information={`"${confirmDespachoItem?.referencia ?? ''}" tiene estado Entregado. Editar el despacho podría modificar información de un pedido ya cerrado. ¿Deseas continuar de todos modos?`}
                confirmText="Sí, editar despacho"
                confirmSubmit={() => {
                    if (confirmDespachoItem?.comprobanteId) {
                        setEditDespachoId(confirmDespachoItem.despachoEnComprobanteId ?? confirmDespachoItem.comprobanteId);
                    }
                    setConfirmDespachoItem(null);
                }}
            />
            {trazabilidadItem?.comprobanteId && (
                <ModalTrazabilidad
                    comprobanteId={trazabilidadItem.comprobanteId}
                    referencia={trazabilidadItem.referencia}
                    cliente={trazabilidadItem.cliente}
                    onClose={() => setTrazabilidadItem(null)}
                />
            )}
            {waItem?.comprobanteId && (
                <ModalEnviarWhatsApp
                    isOpen={true}
                    onClose={() => setWaItem(null)}
                    comprobante={{
                        id: waItem.comprobanteId,
                        serie: parseSerie(waItem.referencia),
                        correlativo: parseCorrelativo(waItem.referencia),
                        comprobante: TIPO_CONFIG[waItem.tipo]?.label ?? waItem.tipo,
                        total: waItem.total,
                        clienteNombre: waItem.cliente,
                        // Prefill del número: teléfono del cliente; si no tiene, el celular del despacho
                        clienteCelular: waItem.clienteTelefono || (waItem.celularDest && waItem.celularDest !== '—' ? waItem.celularDest : ''),
                        clienteEmail: waItem.clienteEmail || '',
                    }}
                />
            )}

            {/* Cobros inline */}
            {pagoItem?.comprobanteId && (
                <ModalRegistrarPago
                    comprobante={toComprobanteObj(pagoItem)}
                    onClose={() => setPagoItem(null)}
                    onSuccess={() => { setPagoItem(null); vm.cargar(); }}
                />
            )}
            {historialItem?.comprobanteId && (
                <ModalHistorialPagos
                    comprobante={toComprobanteObj(historialItem)}
                    onClose={() => setHistorialItem(null)}
                    onPagoCorregido={() => vm.cargar()}
                />
            )}
            {detalleCuentaItem?.comprobanteId && (
                <ModalDetalleCuenta
                    comprobante={toComprobanteObj(detalleCuentaItem)}
                    onClose={() => setDetalleCuentaItem(null)}
                />
            )}

            {/* Dropdown de acciones por fila */}
            <TableActionMenu
                isOpen={Boolean(menuAnchor)}
                anchorEl={menuAnchor}
                onClose={handleCloseMenu}
            >
                {menuItem && (() => {
                    const it = menuItem;
                    const canDetalle = Boolean(it.comprobanteId);
                    const canDespacho = Boolean(it.comprobanteId) && it.estadoDespacho !== 'NO_APLICA';
                    const canWa = Boolean(it.comprobanteId);
                    const canConvertirComp = puedeDocumentarComprobante(it) && !soloEmiteNotasDePedido(authPanel as any);
                    const canNotaVenta = puedeHacerNotaVenta(it);
                    const canConvertirPedido = puedeDocumentarPedidoTienda(it);
                    const canCobro = puedeRegistrarCobro(it);

                    return (
                        <>
                            {/* — Visualización — */}
                            {canDetalle && (
                                <button type="button"
                                    onClick={() => { setDetalleId(it.comprobanteId); handleCloseMenu(); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 font-medium"
                                >
                                    <Icon icon="solar:eye-bold-duotone" width={15} />
                                    <span>Ver detalle</span>
                                </button>
                            )}
                            {canDetalle && (
                                <button type="button" data-testid="panel-canal-venta"
                                    onClick={() => { setCanalItem(it); handleCloseMenu(); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/20"
                                >
                                    <Icon icon={canalVentaInfo(it.canalVenta)?.icono || 'solar:map-arrow-square-bold-duotone'} width={15} />
                                    <span>{it.canalVenta ? `Canal: ${canalVentaInfo(it.canalVenta)?.nombre ?? it.canalVenta}` : 'Marcar canal de venta'}</span>
                                </button>
                            )}
                            {/* Comprobante(s) de pago subido(s) en registrar cobro */}
                            {(it.comprobantesPago?.length ?? 0) > 0 && it.comprobantesPago!.map((url, idx) => (
                                <a key={idx}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={handleCloseMenu}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 font-medium"
                                >
                                    <Icon icon="mdi:receipt-text-check-outline" width={15} />
                                    <span>Ver comprobante de pago{it.comprobantesPago!.length > 1 ? ` ${idx + 1}` : ''}</span>
                                </a>
                            ))}
                            {canWa && (
                                <button type="button"
                                    onClick={() => { setWaItem(it); handleCloseMenu(); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                                >
                                    <Icon icon="mdi:whatsapp" width={15} />
                                    <span>Enviar WhatsApp / Email</span>
                                </button>
                            )}

                            {/* — Despacho — (la asesora con "Sin paneles de despacho" no edita ni rastrea) */}
                            {canDespacho && !modoAsesora && (
                                <>
                                    <div className="border-t border-gray-100 dark:border-slate-700 my-0.5" />
                                    <button type="button"
                                        onClick={() => {
                                            handleCloseMenu();
                                            if (it.estadoDespacho === 'ENTREGADO') {
                                                setConfirmDespachoItem(it);
                                            } else {
                                                setEditDespachoId(it.despachoEnComprobanteId ?? it.comprobanteId);
                                            }
                                        }}
                                        className={`w-full flex items-center gap-2 px-3 py-2 text-xs ${
                                            it.estadoDespacho === 'ENTREGADO'
                                                ? 'text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                                                : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20'
                                        }`}
                                    >
                                        <Icon
                                            icon={it.estadoDespacho === 'ENTREGADO' ? 'solar:lock-unlocked-bold-duotone' : 'solar:delivery-bold-duotone'}
                                            width={15}
                                        />
                                        <span>
                                            Editar despacho
                                            {it.estadoDespacho === 'ENTREGADO' && <span className="ml-1 text-[10px] opacity-70">(entregado)</span>}
                                        </span>
                                    </button>
                                    <button type="button"
                                        onClick={() => { setTrazabilidadItem(it); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                                    >
                                        <Icon icon="solar:map-point-wave-bold-duotone" width={15} />
                                        <span>Trazabilidad</span>
                                    </button>
                                    {SHALOM_COURIERS.has(it.courier) && (
                                        <button type="button"
                                            onClick={() => {
                                                handleCloseMenu();
                                                if (!it.nroOrden) {
                                                    useAlertStore.getState().alert('Agrega el N° de orden Shalom en "Editar despacho" primero', 'warning');
                                                    return;
                                                }
                                                setShalomTracking({ orderNumber: it.nroOrden, orderCode: it.claveOrden ?? '', item: it });
                                            }}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                                        >
                                            <Icon icon="solar:delivery-bold-duotone" width={15} />
                                            <span>{it.nroOrden ? `Tracking Shalom #${it.nroOrden}` : 'Tracking Shalom (sin N° orden)'}</span>
                                        </button>
                                    )}
                                    {/* Rótulo para todo despacho que no va por Olva: Shalom y
                                        también los repartidores propios (INDRIVER…, Gerni 04-12). */}
                                    {it.comprobanteId && it.estadoDespacho && it.estadoDespacho !== 'NO_APLICA' && it.courier !== OLVA_COURIER && (
                                        <button type="button"
                                            onClick={() => { handleCloseMenu(); imprimirRotuloPropio(it); }}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                                        >
                                            <Icon icon="solar:printer-2-bold-duotone" width={15} />
                                            <span>Imprimir Rótulo</span>
                                        </button>
                                    )}
                                    {it.courier === OLVA_COURIER && (
                                        <button type="button"
                                            onClick={() => {
                                                handleCloseMenu();
                                                if (!it.nroOrden) {
                                                    useAlertStore.getState().alert('Agrega el N° de guía Olva en "Editar despacho" primero', 'warning');
                                                    return;
                                                }
                                                setOlvaTracking({ trackingNumber: it.nroOrden, item: it });
                                            }}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                                        >
                                            <Icon icon="solar:delivery-bold-duotone" width={15} />
                                            <span>{it.nroOrden ? `Tracking Olva #${it.nroOrden}` : 'Tracking Olva (sin N° de guía)'}</span>
                                        </button>
                                    )}
                                </>
                            )}

                            {/* — Nota de pedido → Nota de venta (ahí baja el stock) — */}
                            {canNotaVenta && (
                                <>
                                    <div className="border-t border-gray-100 dark:border-slate-700 my-0.5" />
                                    <button type="button" data-testid="panel-hacer-nota-venta"
                                        onClick={() => { hacerNotaDeVenta(it); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 font-medium"
                                    >
                                        <Icon icon="mdi:clipboard-arrow-right-outline" width={15} />
                                        <span>Hacer Nota de venta</span>
                                    </button>
                                </>
                            )}

                            {/* Encuesta de satisfacción a mano (solo administración). */}
                            {puedeEnviarEncuesta(it, authPanel as any) && (
                                <button type="button" data-testid="menu-enviar-encuesta"
                                    onClick={() => {
                                        handleCloseMenu();
                                        void enviarEncuestaPorWhatsapp(it.comprobanteId!).then((r) => {
                                            const avisar = useAlertStore.getState().alert;
                                            if (!r.ok) avisar(r.error, 'error');
                                            else if (r.respondida) avisar('El cliente ya respondió la encuesta de esta venta', 'info');
                                            else if (r.sinCelular) avisar('La venta no tiene celular: elige el contacto en WhatsApp', 'warning');
                                        });
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                                    title="Abre tu WhatsApp con el enlace para que el cliente califique la atención"
                                >
                                    <Icon icon="solar:star-bold-duotone" width={15} />
                                    <span>Enviar encuesta</span>
                                </button>
                            )}

                            {/* — Conversión informal → formal — */}
                            {canConvertirComp && (
                                <>
                                    <div className="border-t border-gray-100 dark:border-slate-700 my-0.5" />
                                    <button type="button"
                                        onClick={() => { convertirComprobante(it, 'BOLETA'); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-900/20 font-medium"
                                    >
                                        <Icon icon="solar:bill-list-bold-duotone" width={15} />
                                        <span>Convertir a Boleta</span>
                                    </button>
                                    <button type="button"
                                        onClick={() => { convertirComprobante(it, 'FACTURA'); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 font-medium"
                                    >
                                        <Icon icon="solar:document-add-bold-duotone" width={15} />
                                        <span>Convertir a Factura</span>
                                    </button>
                                    <button type="button"
                                        onClick={() => { convertirGuiaComprobante(it); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 font-medium"
                                    >
                                        <Icon icon="solar:route-bold-duotone" width={15} />
                                        <span>Hacer Guía de Remisión</span>
                                    </button>
                                </>
                            )}

                            {/* — Conversión pedido tienda → formal — */}
                            {canConvertirPedido && (
                                <>
                                    <div className="border-t border-gray-100 dark:border-slate-700 my-0.5" />
                                    <button type="button"
                                        onClick={() => { convertirPedidoTienda(it, 'BOLETA'); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-900/20 font-medium"
                                    >
                                        <Icon icon="solar:bill-list-bold-duotone" width={15} />
                                        <span>Hacer Boleta</span>
                                    </button>
                                    <button type="button"
                                        onClick={() => { convertirPedidoTienda(it, 'FACTURA'); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 font-medium"
                                    >
                                        <Icon icon="solar:document-add-bold-duotone" width={15} />
                                        <span>Hacer Factura</span>
                                    </button>
                                    <button type="button"
                                        onClick={() => { convertirGuiaPedidoTienda(it); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 font-medium"
                                    >
                                        <Icon icon="solar:route-bold-duotone" width={15} />
                                        <span>Hacer Guía de Remisión</span>
                                    </button>
                                </>
                            )}

                            {/* — Cobros — */}
                            {(canCobro || canDetalle) && (
                                <>
                                    <div className="border-t border-gray-100 dark:border-slate-700 my-0.5" />
                                    {canCobro && (
                                        <button type="button"
                                            onClick={() => { setPagoItem(it); handleCloseMenu(); }}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 font-medium"
                                        >
                                            <Icon icon="solar:hand-money-bold-duotone" width={15} />
                                            <span>Registrar cobro</span>
                                        </button>
                                    )}
                                    {canDetalle && (
                                        <>
                                            <button type="button"
                                                onClick={() => { setHistorialItem(it); handleCloseMenu(); }}
                                                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700"
                                            >
                                                <Icon icon="solar:history-bold-duotone" width={15} />
                                                <span>Historial de pagos</span>
                                            </button>
                                            <button type="button"
                                                onClick={() => { setDetalleCuentaItem(it); handleCloseMenu(); }}
                                                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700"
                                            >
                                                <Icon icon="solar:document-text-bold-duotone" width={15} />
                                                <span>Detalle de cuenta</span>
                                            </button>
                                        </>
                                    )}
                                </>
                            )}

                            {/* — Anular — */}
                            {it.comprobanteId && it.estadoSunat !== 'ANULADO' && !it.esConvertida && (
                                <>
                                    <div className="border-t border-gray-100 dark:border-slate-700 my-0.5" />
                                    <button type="button"
                                        onClick={() => { setAnularItem(it); handleCloseMenu(); }}
                                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                                    >
                                        <Icon icon="mdi:cancel" width={15} />
                                        <span>Anular</span>
                                    </button>
                                </>
                            )}
                        </>
                    );
                })()}
            </TableActionMenu>

            {/* Modal confirmación anulación */}
            {anularItem && (
                <div className="fixed inset-0 z-[999999] top-[-30px] flex items-center justify-center bg-black/50">
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
                        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100 mb-2">Anular comprobante</h3>
                        <p className="text-xs text-gray-600 dark:text-gray-300 mb-4">
                            ¿Estás seguro que deseas anular este comprobante? Se revertirá el stock y se eliminarán los pagos registrados.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setAnularItem(null)}
                                className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={async () => {
                                    const id = anularItem.comprobanteId!;
                                    setAnularItem(null);
                                    const res = await cancelInvoice(id);
                                    if (res.success) vm.cargar();
                                }}
                                className="px-3 py-1.5 text-xs rounded-lg bg-red-600 text-white hover:bg-red-700"
                            >
                                Sí, anular
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <RotuloPrint
                comprobanteId={rotuloPrintComprobanteId}
                onDone={() => setRotuloPrintComprobanteId(null)}
                formato={rotuloFormato}
                onImpreso={(id) => vm.preguntarRotulosImpresos([id])}
            />
            {disenoRotuloAbierto && <ModalRotuloMarca onClose={() => setDisenoRotuloAbierto(false)} />}
            <RotulosLotePrint
                items={rotulosLote}
                onDone={() => setRotulosLote([])}
                formato={rotuloFormato}
                onImpresos={vm.preguntarRotulosImpresos}
            />

            {vm.devolucionPorConfirmar && (
                <ModalDevolucion
                    referencia={vm.devolucionPorConfirmar.referencia}
                    cliente={vm.devolucionPorConfirmar.cliente}
                    procesando={vm.procesandoDevolucion}
                    onSoloDevuelto={() => { void vm.confirmarDevolucion(false); }}
                    onAnular={() => { void vm.confirmarDevolucion(true); }}
                    onCancelar={() => vm.setDevolucionPorConfirmar(null)}
                />
            )}

            <ModalConfirm
                isOpenModal={!!vm.llegadaPorConfirmar}
                setIsOpenModal={(abierto) => { if (!abierto) vm.setLlegadaPorConfirmar(null); }}
                confirmSubmit={() => { void vm.confirmarLlegada(); }}
                title="¿El pedido ya llegó a la agencia de destino?"
                information={TEXTO_CONFIRMAR_LLEGADA}
                confirmText="Sí, ya llegó"
            />

            {vm.mensajeEstado && (
                <ModalMensajeEstado
                    pendiente={vm.mensajeEstado.pendiente}
                    procesando={vm.procesandoMensaje}
                    onEnviar={(telefono, texto) => vm.confirmarMensajeEstado(true, telefono, texto)}
                    onSoloEstado={() => vm.confirmarMensajeEstado(false)}
                    onCancelar={() => vm.setMensajeEstado(null)}
                />
            )}

            {shalomTracking && (
                <ShalomTrackingModal
                    orderNumber={shalomTracking.orderNumber}
                    orderCode={shalomTracking.orderCode}
                    onClose={() => setShalomTracking(null)}
                    onEntregado={estadoBloqueado ? undefined : async () => { await vm.actualizarEstado(shalomTracking.item, 'ENTREGADO'); }}
                    wrapperClassName="top-[-30px]"
                />
            )}
            {olvaTracking && (
                <OlvaTrackingModal
                    trackingNumber={olvaTracking.trackingNumber}
                    onClose={() => setOlvaTracking(null)}
                    onEntregado={estadoBloqueado ? undefined : async () => { await vm.actualizarEstado(olvaTracking.item, 'ENTREGADO'); }}
                    wrapperClassName="top-[-30px]"
                />
            )}
            {reporteEnviosAbierto && (
                <ReporteEnviosModal onClose={() => setReporteEnviosAbierto(false)} />
            )}
        </div>
    );
}
