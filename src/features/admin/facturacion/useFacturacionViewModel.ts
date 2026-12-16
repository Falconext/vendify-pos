import { lineasDelCarrito, type NotaEnEdicion } from './utils/notaEnEdicion';
import { cambiaElCliente, resumenCotizacionEnEdicion, type CotizacionEnEdicion } from './utils/cotizacionEnEdicion';
import { ChangeEvent, useEffect, useState, useMemo, useRef } from "react";
import type { CamposPaquete } from "./paqueteSugerido";
import { etiquetaMedio, MEDIOS_PAGO_EXTRA, medioExtra, METODOS_BASE } from '@/utils/mediosPago';
import { armarPagoEdicion, calcularCobro, pagoPrevioDeNota, type PagoPrevio } from './utils/cobroEdicion';
import { envioAlCambiarCliente, envioParaSiguienteVenta, envioTieneDestino, envioVacio } from './envioDeVenta';
import { creditoSinVencimientoPermitido, tieneOpcionVenta } from '@/utils/opcionesVentaEmpresa';
import { subirVoucherDeVenta, subirVouchersMixto } from './voucherDeVenta';
import { guardarObservacionesRecordadas, leerObservacionesRecordadas } from '@/utils/observacionesVenta';
import { IInvoicesState, useInvoiceStore } from "@/zustand/invoices";
import { IExtentionsState, useExtentionsStore } from "@/zustand/extentions";
import { IClientsState, useClientsStore } from "@/zustand/clients";
import { IProductsState, useProductsStore } from "@/zustand/products";
import { ICategoriesState, useCategoriesStore } from "@/zustand/categories";
import { useCombosStore } from "@/zustand/combos";
import { IFormInvoice } from "@/interfaces/invoices";
import { numberToWords } from "@/utils/numberToLetters";
import { calculateTotals } from "@/utils/calculateTotals";
import useAlertStore from "@/zustand/alert";
import { useAuthStore } from "@/zustand/auth";
import { getFormatoImpresionDefault } from "@/utils/formatoImpresion";
import { useEmpresasStore } from "@/zustand/empresas";
import { avisoMezcla, cantidadEnMezcla, configMezclaDe, precioPorCantidad, reprecioPorMezcla, sumaALaMezcla } from "./mayoristaMezcla";
import { useUsersStore } from "@/zustand/users";
import { cambioDeLineaConIgv, lineaNuevaConIgv, lineasPorReescalar, precioALinea, SIN_IGV_SUMADO, type ContextoIgv } from "./preciosSinIgv";
import { IFormClient } from "@/interfaces/clients";
import { IFormProduct } from "@/interfaces/products";
import { formatISO, parse } from 'date-fns';
import { useDebounce } from "@/hooks/useDebounce";
import { useNavigate, useLocation } from "react-router-dom";
import { get, patch, post } from "@/utils/fetch";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useThemeStore } from "@/zustand/theme";
import QRCode from 'qrcode';
import { DetraccionData } from "@/pages/admin/facturacion/ModalDetraccion";
import { QuotationConfig } from "@/pages/admin/facturacion/ModalConfiguracionCotizacion";

import {
    tiposComprobanteFormales,
    tiposComprobantesInformales,
    tiposCotizacion,
    metodosContado,
    metodosCredito,
    type ICatalogoFarmaciaItem,
    type IDatosReceta,
} from "./FacturacionModel";
import { COURIERS } from "./components/EnvioModal";
import { generarGuiaShalomAuto } from "@/utils/guiaShalomAuto";

/** Guía Shalom automática al cerrar la venta (ver utils/guiaShalomAuto). */
async function generarGuiaShalomSiCorresponde(comprobanteId: number, transportista?: string) {
    const r = await generarGuiaShalomAuto(comprobanteId, transportista);
    if (r?.estado === 'generada') {
        useAlertStore.getState().alert(r.nroOrden ? `Guía ${r.nroOrden} generada en Shalom.` : 'Envío registrado en Shalom.', 'success');
    } else if (r?.estado === 'error') {
        useAlertStore.getState().alert(
            `La venta se guardó, pero no se pudo generar la guía en Shalom: ${r.mensaje}. Puedes generarla desde Editar Despacho.`,
            'warning',
        );
    }
}
import { mapDetalleToInvoiceProduct } from "./utils/comprobanteProductMapper";
import { comprobanteForzadoDelAsesor } from "./utils/puedeHacerNotaDeVenta";
import { MENSAJE_KIT_SIN_PREVENTA, avisoPreventa, camposPreventa, libreParaVender, preventaActivaEnPOS } from "./preventa";
import { preciosAntesDelDescuento } from '@/features/admin/facturacion/utils/descuentoRepartido';
import { detalleAdicionalParaPayload } from "@/utils/detalleAdicional";
import { tipoCambioService } from "@/services/tipoCambio.service";
import { PORCENTAJE_RETENCION, aplicaRetencion, calcularRetencion } from './retencion';
import { esOperacionDetraccion } from './detraccion';
import { comoTexto, diasEmisionRetroactiva, fechaAlEmitir, fechaFueraDePlazo } from './fechaEmisionRetroactiva';
import { AVISO_OPERACION, exigeNroOperacion, faltaOperacion, sinFechaRetroactiva } from '@/utils/asesorComercial';
import { esDeOtraSede, mensajeOtraSede, normalizarSedePedido } from '@/features/admin/tienda/sedePedido';
import { aplicacionEfectiva, lineasDeEnvio } from './aplicacionMontoEnvio';
import { montoACredito } from './montoACredito';
import { esCorreccionCuotas, esMontoGlobalNC, esMontoSueltoND, motivoPorId } from './utils/motivoNota';

import { afectacionPorDefecto, afectacionConCandado } from '@/utils/afectacionIgv';
type EnvioDespachoFormData = {
    transportista?: string;
    /** OTRA_AGENCIA: Cavassa Cargo, Emtrafesa… */
    agenciaTransporte?: string;
    tipoEnvio?: string;
    agenciaDestino?: string;
    celularDest?: string;
    nroPaquetes?: number | string;
    turnoEnvio?: string;
    tipoMercaderia?: string;
    claveEnvio?: string;
    nroOrden?: string;
    claveOrden?: string;
    establecimiento?: string;
    repartidor?: string;
    repartidorId?: number | null;
    empaquetador?: string;
    observaciones?: string;
    fechaEstimada?: string;
    costoEnvio?: number;
    pagarFlete?: 'CLIENTE' | 'NEGOCIO';
    aplicacionMontoCliente?: 'ITEM_ENVIO' | 'ADELANTO' | 'NEGOCIO';
    nombreDestinatario?: string;
    dniDestinatario?: string;
    contenidoPaquete?: string;
    montoCOD?: number;
    // Peso del paquete: Olva lo exige para registrar la guía.
    pesoKg?: number;
    // Medidas del paquete en cm (salen de la ficha de los productos).
    altoCm?: number;
    anchoCm?: number;
    largoCm?: number;
    shalomTipoProducto?: number;
    /** ter_id de la agencia Shalom de destino (para cotizar el flete y crear la guía sin resolver por nombre). */
    shalomAgenciaDestinoId?: string;
    // Reparto propio / motorizado (plantilla de carga masiva del courier de última milla)
    tipoVentaReparto?: string;
    distritoUbigeo?: string;
    distrito?: string;
    coordenadas?: string;
    // Entrega a domicilio
    provincia?: string;
    departamento?: string;
    referencia?: string;
    formaPagoCobro?: string;
    revisarProducto?: boolean;
};

export type PaymentLine = {
    method: string;
    amount: number;
    referencia?: string;
    cuentaBancariaId?: number | null;
    cuentaBancariaLabel?: string;
    tarjetaMarca?: string;
    tarjetaTipo?: string;
    tarjetaUltimos4?: string;
};

const cleanText = (value?: string) => String(value ?? '').trim();

const esServicioTecnico = (item: any) =>
    String(item?.atributosTecnicos?.tipoProducto || '').toUpperCase() === 'SERVICIO';

const crearEstadoItemLibre = (empresa?: { leyAmazonia?: boolean | null } | null) => ({
    descripcion: '',
    cantidad: '1',
    precioUnitario: '',
    tipo: 'SERVICIO' as 'SERVICIO' | 'PRODUCTO',
    // Afectación IGV (Catálogo 07): '10' gravado, '20' exonerado, '30' inafecto,
    // '40' exportación, y gratuitas (11-16 gravado, 21 exonerado, 31-37 inafecto).
    // Bajo la Ley de Amazonía arranca exonerado: un delivery o un flete cargado
    // acá salía con 18% aunque el resto del comprobante fuera exonerado.
    afectacion: afectacionPorDefecto(empresa) as string,
    // Producto externo con número de serie (p. ej. accesorios/repuestos de cómputo
    // que no están en catálogo pero requieren registrar su serie para garantía).
    requiereSerie: false,
    // Detalle multilínea bajo el título (cotización de servicios). Ver utils/detalleAdicional.
    detalleAdicional: '',
});

// Nombre legible por código de afectación (Catálogo 07) para mostrar en el ticket.
const NOMBRE_AFECTACION: Record<string, string> = {
    '10': 'Gravado – Operación Onerosa',
    '20': 'Exonerado',
    '30': 'Inafecto',
    '40': 'Exportación',
    '11': 'Gravado – Gratuito (premio)',
    '12': 'Gravado – Gratuito (donación)',
    '13': 'Gravado – Gratuito (retiro)',
    '14': 'Gravado – Gratuito (publicidad)',
    '15': 'Gravado – Bonificación',
    '16': 'Gravado – Gratuito (a trabajadores)',
    '21': 'Exonerado – Transferencia gratuita',
    '31': 'Inafecto – Gratuito (bonificación)',
    '32': 'Inafecto – Gratuito (retiro)',
    '33': 'Inafecto – Gratuito',
    '34': 'Inafecto – Gratuito',
    '35': 'Inafecto – Gratuito',
    '36': 'Inafecto – Gratuito',
    '37': 'Inafecto – Gratuito',
};

// Afectaciones gratuitas (Catálogo 07): no suman al importe a pagar (son sin costo).
const esAfectacionGratuita = (codigo: any): boolean => {
    const n = Number(codigo);
    return (n >= 11 && n <= 16) || n === 21 || (n >= 31 && n <= 37);
};

// Operación de exportación (Catálogo 51). Debe coincidir con la detección del backend
// (comprobante.service → esExportacion): la exportación de SERVICIOS (0200/0201/0202…)
// empieza con '02', pero la exportación de BIENES (0102) y la exportación con anticipos
// (0113) no, hay que detectarlas aparte.
const esCodigoExportacion = (codigo: any): boolean => {
    const cod = String(codigo ?? '').trim();
    return cod.startsWith('02') || cod === '0102' || cod === '0113';
};

const isCompleteEnvioDespacho = (data: EnvioDespachoFormData) => {
    const celular = cleanText(data.celularDest).replace(/\D/g, '');
    return Boolean(
        cleanText(data.transportista) &&
        ['AGENCIA', 'DOMICILIO'].includes(cleanText(data.tipoEnvio)) &&
        cleanText(data.agenciaDestino) &&
        celular.length >= 9 &&
        Number(data.nroPaquetes) >= 1 &&
        ['MANANA', 'TARDE', 'NOCHE'].includes(cleanText(data.turnoEnvio))
    );
};

const buildEnvioDespachoPayload = (data: EnvioDespachoFormData, conDatosAgencia = false) => {
    const tipoEnvio = cleanText(data.tipoEnvio) || 'AGENCIA';
    const destino = cleanText(data.agenciaDestino);
    const fecha = cleanText(data.fechaEstimada);
    const fechaEstimada = fecha && !Number.isNaN(new Date(`${fecha}T00:00:00-05:00`).getTime())
        ? new Date(`${fecha}T00:00:00-05:00`).toISOString()
        : undefined;

    return {
        estado: 'PREPARANDO',
        transportista: cleanText(data.transportista),
        ...(cleanText(data.transportista) === 'OTRA_AGENCIA' ? { agenciaTransporte: cleanText(data.agenciaTransporte) } : {}),
        tipoEnvio,
        agenciaDestino: destino,
        direccionDestino: tipoEnvio === 'DOMICILIO' ? destino : undefined,
        celularDest: cleanText(data.celularDest).replace(/\D/g, ''),
        nroPaquetes: Number(data.nroPaquetes) || 1,
        turnoEnvio: cleanText(data.turnoEnvio) || 'MANANA',
        tipoMercaderia: cleanText(data.tipoMercaderia),
        claveEnvio: cleanText(data.claveEnvio),
        nroOrden: cleanText(data.nroOrden),
        claveOrden: cleanText(data.claveOrden),
        establecimiento: cleanText(data.establecimiento),
        repartidor: data.repartidorId ? undefined : cleanText(data.repartidor),
        repartidorId: data.repartidorId || undefined,
        empaquetador: cleanText(data.empaquetador),
        observaciones: cleanText(data.observaciones),
        ...(fechaEstimada ? { fechaEstimada } : {}),
        nombreDestinatario: cleanText(data.nombreDestinatario),
        dniDestinatario: cleanText(data.dniDestinatario),
        contenidoPaquete: cleanText(data.contenidoPaquete),
        costoEnvio: Number(data.costoEnvio) || 0,
        pagarFlete: data.aplicacionMontoCliente === 'NEGOCIO' ? 'NEGOCIO' : 'CLIENTE',
        aplicacionMontoCliente: data.aplicacionMontoCliente ?? ((Number(data.costoEnvio) > 0 && data.pagarFlete === 'CLIENTE') ? 'ITEM_ENVIO' : 'NEGOCIO'),
        ...(Number(data.montoCOD) > 0 ? { montoCOD: Number(data.montoCOD) } : {}),
        ...(Number(data.pesoKg) > 0 ? { pesoKg: Number(data.pesoKg) } : {}),
        ...(Number(data.altoCm) > 0 ? { altoCm: Number(data.altoCm) } : {}),
        ...(Number(data.anchoCm) > 0 ? { anchoCm: Number(data.anchoCm) } : {}),
        ...(Number(data.largoCm) > 0 ? { largoCm: Number(data.largoCm) } : {}),
        ...(Number(data.shalomTipoProducto) > 0 ? { shalomTipoProducto: Number(data.shalomTipoProducto) } : {}),
        ...(cleanText(data.shalomAgenciaDestinoId) ? { shalomAgenciaDestinoId: cleanText(data.shalomAgenciaDestinoId) } : {}),
        // Reparto propio: los selects vacíos no se mandan (el DTO valida @IsIn).
        ...(cleanText(data.tipoVentaReparto) ? { tipoVentaReparto: cleanText(data.tipoVentaReparto) } : {}),
        ...(cleanText(data.formaPagoCobro) ? { formaPagoCobro: cleanText(data.formaPagoCobro) } : {}),
        distrito: cleanText(data.distrito),
        distritoUbigeo: cleanText(data.distritoUbigeo),
        coordenadas: cleanText(data.coordenadas),
        // "Agencias propias" (opción de la empresa): el envío por otra agencia
        // guarda dirección, provincia, referencia y lo que cobra la agencia.
        ...(conDatosAgencia && cleanText(data.transportista) === 'OTRA_AGENCIA' && tipoEnvio !== 'DOMICILIO' ? {
            direccionDestino: cleanText((data as any).direccionDestino) || undefined,
            provincia: cleanText(data.provincia),
            referencia: cleanText(data.referencia),
            ...(Number((data as any).costoCourier) > 0 ? { costoCourier: Number((data as any).costoCourier) } : {}),
        } : {}),
        // Entrega a domicilio: en agencia no van (ahí el destino es la agencia).
        ...(tipoEnvio === 'DOMICILIO' ? {
            provincia: cleanText(data.provincia),
            departamento: cleanText(data.departamento),
            referencia: cleanText(data.referencia),
        } : {}),
        revisarProducto: Boolean(data.revisarProducto),
    };
};

/** Código único por venta; `randomUUID` no existe fuera de https/localhost. */
const nuevaClaveVenta = (): string =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

/** "Cupón BIENVENIDA: −S/ 10.00" para las observaciones del comprobante de un pedido. */
const textoCuponPedido = (pedido: { cuponCodigo?: string | null; descuentoCupon?: unknown }): string => {
    if (!pedido?.cuponCodigo) return '';
    const descuento = Number(pedido.descuentoCupon || 0);
    return descuento > 0
        ? `Cupón ${pedido.cuponCodigo}: −S/ ${descuento.toFixed(2)}`
        : `Cupón ${pedido.cuponCodigo}: envío gratis`;
};

export const useFacturacionViewModel = () => {
    const { receipt, importReference, addInformalInvoice, addProductsInvoice: addProductsInvoiceStore, updateProductInvoice: updateProductInvoiceStore, productsInvoice, getInvoiceBySerieCorrelative, resetProductInvoice, invoiceData, deleteProductInvoice, deleteProductInvoiceByIndex, addInvoice, dataReceipt, resetInvoice, getSerieAndCorrelativeByReceipt, updateQuotation, updateNotaVenta }: IInvoicesState = useInvoiceStore();
    const { zoomLevel } = useThemeStore();
    const { auth, sedeActiva } = useAuthStore();
    // Perfil → Configuración → "Mis precios son sin IGV" (ver preciosSinIgv.ts).
    // El contexto completo (exportación, tipo de documento) se arma más abajo,
    // donde se conocen; los que escriben en el carrito lo leen de este ref.
    const preciosSinIgvActivo = Boolean((auth?.empresa as any)?.preciosSinIgv);
    // Interruptor POR VENTA "Sumar IGV a mis precios" (resumen del carrito): hay quien
    // cobra +IGV a unos clientes y a otros el precio con IGV incluido. Arranca con
    // el valor de la empresa y vuelve a él en cada venta nueva (closeModalResponse).
    const [sumarIgvVenta, setSumarIgvVenta] = useState<boolean>(preciosSinIgvActivo);
    useEffect(() => { setSumarIgvVenta(preciosSinIgvActivo); }, [preciosSinIgvActivo]);
    const sumaIgvEnVenta = preciosSinIgvActivo && sumarIgvVenta;
    const ctxIgvRef = useRef<ContextoIgv>(SIN_IGV_SUMADO);
    // Todo cambio de una línea pasa por acá: si cambia su afectación (regalo ↔
    // onerosa) con el interruptor encendido, el precio pasa al factor que le toca.
    // Apagado, `cambioDeLineaConIgv` devuelve el cambio tal cual.
    const updateProductInvoice: IInvoicesState['updateProductInvoice'] = (index: number, cambio: any) =>
        updateProductInvoiceStore(
            index,
            cambioDeLineaConIgv(useInvoiceStore.getState().productsInvoice?.[index], cambio, ctxIgvRef.current),
        );
    const { categories, getAllCategories }: ICategoriesState = useCategoriesStore();
    const { getAllClients, clients, getClientFromDoc, addClients }: IClientsState = useClientsStore();
    const { getAllProducts, products, totalProducts }: IProductsState = useProductsStore();
    const { combos, fetchCombos } = useCombosStore();
    const { getCreditDebitNoteTypes, getCurrencies, creditDebitNoteTypes, getDocumentTypes }: IExtentionsState = useExtentionsStore();

    const location = useLocation();
    const navigate = useNavigate();
    const isMobile = useIsMobile();
    const isQuotationRoute = location.pathname.includes('/cotizaciones/nuevo');
    const tiposInformales = ['TICKET', 'NV', 'RH', 'CP', 'NP', 'OT', 'COT'];
    // Comprobante labels que usan "Clientes Varios" por defecto (todos los informales excepto FACTURA/NC/ND)
    const LABELS_CLIENTES_VARIOS = ["BOLETA", "TICKET", "NOTA DE VENTA", "NOTA DE PEDIDO", "ORDEN DE TRABAJO", "COMPROBANTE DE PAGO", "RECIBO POR HONORARIO"];
    const tipoEmpresa = auth?.empresa?.tipoEmpresa || "";
    // Régimen RUS: solo puede emitir Boletas (no Factura). Se usa para que el tipo
    // de comprobante por defecto sea Boleta en vez de Factura.
    const esRUS = String((auth?.empresa as any)?.regimenTributario || "").toUpperCase() === "RUS";

    // Detección de rubros farmacéuticos
    const rubroNombre = ((auth?.empresa as any)?.rubro?.nombre ?? '').toLowerCase();
    const isFarmaciaRetail = rubroNombre.includes('farmacia') || rubroNombre.includes('botica') || rubroNombre.includes('medicament');
    const esDrogueria = rubroNombre.includes('drogueria') || rubroNombre.includes('droguería');
    const usaLotesFarmacia = isFarmaciaRetail || esDrogueria;
    // Receta médica / controlados: farmacia, botica y droguería (DIGEMID exige
    // trazar receta de psicotrópicos/estupefacientes también a nivel mayorista)
    const habilitaRecetaMedica = isFarmaciaRetail || esDrogueria;
    const usarPrecioLoteFefo = Boolean((auth?.empresa as any)?.usarPrecioLoteFefo);
    // Sobreventa: si la empresa lo habilitó, el POS permite agregar/vender productos
    // aunque el stock sea 0 o insuficiente (solo se muestra una advertencia).
    const permitirVentaSinStock = Boolean((auth?.empresa as any)?.permitirVentaSinStock);

    // Cobranza en campo: si la empresa la activó, al crear la venta se puede
    // atribuir a un "vendedor de campo" (un usuario de la empresa) que se
    // mostrará como vendedor en panel/notas/comprobante en vez de quien registra.
    const cobranzaCampo = Boolean((auth?.empresa as any)?.cobranzaCampo);
    const { usuarios, getAllUsers } = useUsersStore();
    const [vendedorCampoId, setVendedorCampoId] = useState<number | null>(null);
    // De dónde llegó la venta (WhatsApp, TikTok, web…). Opcional.
    const [canalVenta, setCanalVenta] = useState<string | null>(null);
    useEffect(() => {
        if (cobranzaCampo) getAllUsers({ page: 1, limit: 100 });
    }, [cobranzaCampo]); // eslint-disable-line react-hooks/exhaustive-deps

    const [togglingPrecioLote, setTogglingPrecioLote] = useState(false);
    // Toggle rápido (solo rubros con lotes) — persiste el flag de empresa y actualiza el estado
    const togglePrecioLoteFefo = async () => {
        const next = !usarPrecioLoteFefo;
        setTogglingPrecioLote(true);
        try {
            await useEmpresasStore.getState().actualizarMiEmpresa({ usarPrecioLoteFefo: next });
            useAuthStore.setState((state: any) =>
                state.auth
                    ? { auth: { ...state.auth, empresa: { ...state.auth.empresa, usarPrecioLoteFefo: next } } }
                    : state,
            );
            useAlertStore.getState().alert(
                next ? 'Activado: el precio se tomará del lote (FEFO)' : 'Desactivado: se usa el precio de venta',
                'success',
            );
        } catch {
            useAlertStore.getState().alert('No se pudo cambiar la configuración', 'error');
        } finally {
            setTogglingPrecioLote(false);
        }
    };

    const [resellerBranding, setResellerBranding] = useState<{ nombre: string | null; whiteLabelNombre: string | null; whiteLabelWebsite: string | null } | null>(null);
    useEffect(() => {
        get('auth/me').then((resp: any) => {
            const r = resp?.data?.empresa?.reseller;
            if (r?.whiteLabelNombre || r?.whiteLabelWebsite) setResellerBranding(r);
        }).catch(() => {});
    }, []);

    // POS STATES
    const [selectedCategoryId, setSelectedCategoryId] = useState<number>(0);
    const [searchTerm, setSearchTerm] = useState<string>("");

    // Al agregar un producto al carrito (desde búsqueda, variante, kit o
    // escáner), qué pasa con lo escrito en "Buscar productos" lo decide la
    // empresa (Perfil → Configuración → posMantenerBusqueda):
    //  - false (default, pedido por Demenver): se limpia; el catálogo vuelve a
    //    mostrarse completo y la cajera teclea el siguiente sin borrar nada.
    //  - true (pedido por OWENSOFT): la búsqueda y su lista se quedan para seguir
    //    agregando varios de la misma búsqueda; el texto queda seleccionado en
    //    el buscador, así teclear otra cosa lo reemplaza sin borrar.
    const mantenerBusquedaAlAgregar = Boolean((auth as any)?.empresa?.posMantenerBusqueda);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    // Con la ventana de "emitido" abierta, la venta ya salió: lo que se escanee
    // o agregue ahí no entra a esa venta y antes cambiaba el ticket impreso
    // (DEMENVER NV01-10268). Se avisa y se espera a "Nueva venta".
    const ticketAbiertoRef = useRef(false);
    const carritoBloqueadoPorTicket = () => {
        if (!ticketAbiertoRef.current) return false;
        useAlertStore.getState().alert('La venta ya se emitió. Para la siguiente, pulsa el botón "Nueva…" de la ventana del comprobante.', 'warning');
        return true;
    };
    const addProductsInvoice: IInvoicesState['addProductsInvoice'] = (product: any) => {
        if (carritoBloqueadoPorTicket()) return;
        // Única entrada de líneas nuevas (catálogo, paquete, lote, kit, ítem libre,
        // escáner, guía): con "Mis precios son sin IGV" la línea gravada entra × 1.18.
        // Las de un documento ya emitido (precioDelDocumento/igvIncluido) no.
        addProductsInvoiceStore(lineaNuevaConIgv(product, ctxIgvRef.current));
        if (!mantenerBusquedaAlAgregar) {
            setSearchTerm(prev => (prev ? "" : prev));
            return;
        }
        setTimeout(() => {
            const input = searchInputRef.current;
            if (input && input.value) { input.focus(); input.select(); }
        }, 0);
    };

    // Fraccionamiento: modo por producto (CAJA = unidadCompra, UNIDAD = unidadVenta)
    const [modoFraccionPorProducto, setModoFraccionPorProducto] = useState<Record<number, 'CAJA' | 'UNIDAD'>>({});

    const setModoFraccionProducto = (productId: number, modo: 'CAJA' | 'UNIDAD') => {
        setModoFraccionPorProducto(prev => ({ ...prev, [productId]: modo }));
    };

    // Farmacia: catálogo con lotes FEFO y datos de receta
    const [farmaciaProductos, setFarmaciaProductos] = useState<ICatalogoFarmaciaItem[]>([]);
    const [farmaciaTotal, setFarmaciaTotal] = useState(0);
    const [farmaciaLoading, setFarmaciaLoading] = useState(false);
    const [isRecetaModalOpen, setIsRecetaModalOpen] = useState(false);
    const [recetaModalItemIndex, setRecetaModalItemIndex] = useState<number | null>(null);

    // Barcode scanner state
    const [barcodeInput, setBarcodeInput] = useState('');
    const [barcodeLoading, setBarcodeLoading] = useState(false);
    const [barcodeError, setBarcodeError] = useState(false);
    const barcodeRef = useRef<HTMLInputElement>(null);
    const processedGuiaRef = useRef<string | null>(null);
    const processedPedidoTiendaRef = useRef<string | null>(null);
    // Pedido de la tienda que se está convirtiendo: al emitir, queda vinculado
    // al comprobante para que no se pueda documentar dos veces.
    const pedidoTiendaOrigenRef = useRef<number | null>(null);
    // Sede del pedido de la tienda (stock por sede): su comprobante debe salir de ahí.
    const pedidoTiendaSedeRef = useRef<{ id: number; nombre: string } | null>(null);
    // Tracks the comprobante type that was pre-filled from a Nota de Venta conversion.
    // Prevents the auto-reset effect from overwriting the NV client while on that comprobante type.
    const fromNVComprobanteRef = useRef<string | null>(null);
    const clientsRef = useRef(clients);
    useEffect(() => { clientsRef.current = clients; }, [clients]);

    const _stateDefaultType = (location.state as any)?.defaultType as string | undefined;
    const _tipoDocInitMap: Record<string, string> = {
        'FACTURA': '01', 'BOLETA': '03',
        'TICKET': 'TICKET', 'NP': 'NP', 'OT': 'OT',
        'NV': 'NV', 'RH': 'RH', 'CP': 'CP',
        'NOTA DE PEDIDO': 'NP',
    };
    const _comprobanteLabelInitMap: Record<string, string> = { NP: 'NOTA DE PEDIDO', NV: 'NOTA DE VENTA' };

    // Comprobante con el que arranca cada venta (Perfil → Configuración →
    // posComprobanteDefault). MANTENER_ULTIMO (default) conserva el comportamiento
    // original: el POS hereda el tipo de la venta anterior. Los demás fuerzan ese
    // tipo al abrir el POS y al terminar cada venta (pedido Demenver: tras una
    // boleta el POS se quedaba en boleta y salían boletas que no correspondían).
    // Una empresa RUS no emite Factura: se cae a Boleta.
    const posComprobanteDefault = String((auth?.empresa as any)?.posComprobanteDefault || 'MANTENER_ULTIMO').toUpperCase();
    // Usuarios → "Solo notas de pedido" (PUNTO FERRETERO 19-11): la vendedora
    // solo levanta pedidos; la boleta/factura la emite el administrador.
    const soloNotasPedido = String((auth as any)?.rol ?? '').toUpperCase() === 'USUARIO_EMPRESA' && !!(auth as any)?.soloNotasPedido;
    const comprobanteInicialConfigurado = ((): { comprobante: string; tipoDoc: string } | null => {
        if (soloNotasPedido && !isQuotationRoute) return { comprobante: 'NOTA DE PEDIDO', tipoDoc: 'NP' };
        if (isQuotationRoute || tipoEmpresa === "INFORMAL") return null;
        if (posComprobanteDefault === 'NOTA_DE_VENTA') return { comprobante: 'NOTA DE VENTA', tipoDoc: 'NV' };
        if (posComprobanteDefault === 'BOLETA') return { comprobante: 'BOLETA', tipoDoc: '03' };
        if (posComprobanteDefault === 'FACTURA') return esRUS ? { comprobante: 'BOLETA', tipoDoc: '03' } : { comprobante: 'FACTURA', tipoDoc: '01' };
        return null;
    })();

    const initialDocumentType = isQuotationRoute
        ? "COTIZACIÓN"
        : soloNotasPedido ? "NOTA DE PEDIDO"
        : (_stateDefaultType
            ? (_comprobanteLabelInitMap[_stateDefaultType] ?? _stateDefaultType)
            : (comprobanteInicialConfigurado
                ? comprobanteInicialConfigurado.comprobante
                : (receipt === ""
                    ? (tipoEmpresa === "INFORMAL" ? "TICKET" : (esRUS ? "BOLETA" : "FACTURA"))
                    // RUS no emite Factura: si la última venta quedó en Factura, Boleta.
                    : (esRUS && receipt.toUpperCase() === "FACTURA" ? "BOLETA" : receipt.toUpperCase()))));

    const [paymentMethod, setPaymentMethod] = useState<string>('Efectivo');
    const [isMixedPayment, setIsMixedPayment] = useState<boolean>(false);
    const pagoDetalleInicial: PaymentLine = {
        method: 'Efectivo',
        amount: 0,
        referencia: '',
        cuentaBancariaId: null,
        tarjetaMarca: '',
        tarjetaTipo: 'Débito',
        tarjetaUltimos4: '',
    };
    const [paymentDetail, setPaymentDetail] = useState<PaymentLine>(pagoDetalleInicial);
    const [splitPayments, setSplitPayments] = useState<PaymentLine[]>([
        { method: 'Efectivo', amount: 0 },
        { method: 'Yape', amount: 0 },
    ]);
    const [adelanto, setAdelanto] = useState<number>(0);
    // Método del pago inicial cuando la venta es a crédito con adelanto.
    const [adelantoMetodo, setAdelantoMetodo] = useState<string>('Efectivo');
    // N° de operación del pago inicial del crédito (con "Exigir N° de operación").
    const [adelantoReferencia, setAdelantoReferencia] = useState<string>('');
    // "Voucher del adelanto" (opción de la empresa): foto que se sube al pago
    // después de emitir. Apagada, nunca se llena.
    const pideVoucher = tieneOpcionVenta(auth, 'adelantoConVoucher');
    const [voucherVenta, setVoucherVenta] = useState<File | null>(null);
    // Pago mixto: una foto por línea, en el mismo orden que `splitPayments`.
    const [vouchersMixto, setVouchersMixto] = useState<(File | null)[]>([]);
    const setVoucherMixto = (idx: number, f: File | null) => setVouchersMixto((curr) => { const next = [...curr]; next[idx] = f; return next; });
    const quitarVoucherMixto = (idx: number) => setVouchersMixto((curr) => curr.filter((_, i) => i !== idx));
    const [fechaRecojo, setFechaRecojo] = useState<string>('');
    // Nota de Pedido: si el usuario marca esto, la NP descuenta stock al emitirse.
    // Por defecto false → la NP no toca stock hasta convertirse en comprobante formal.
    const [descontarStockNP, setDescontarStockNP] = useState<boolean>(false);
    // "Descontar del stock ahora" lo decide el administrador (PUNTO FERRETERO
    // 19-11); el backend lo ignora si viene de una vendedora.
    const puedeDescontarStockNP = ['ADMIN_EMPRESA', 'ADMIN_SISTEMA'].includes(String((auth as any)?.rol ?? '').toUpperCase());
    const [adelantoError, _setAdelantoError] = useState<string>('');

    // ID del comprobante informal de origen (cuando se convierte NV/Ticket → Formal)
    // Cuando está presente, el backend NO descuenta el stock (ya fue descontado por el informal)
    const [origenComprobanteId, setOrigenComprobanteId] = useState<number | null>(null);
    // Varias notas facturadas juntas (Notas de venta → elegir → Emitir boleta/factura).
    const [origenComprobanteIds, setOrigenComprobanteIds] = useState<number[] | null>(null);

    // Fecha de emisión manual (backdating SUNAT): YYYY-MM-DD, default hoy
    const todayStr = (() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();
    const [fechaEmisionManual, setFechaEmisionManual] = useState<string>(todayStr);
    // ¿La fecha la eligió el vendedor? Si no, es solo el "hoy" de cuando se
    // abrió la pantalla y debe seguir al reloj (ver `fechaAlEmitir`).
    const fechaElegidaAManoRef = useRef(false);
    const elegirFechaEmision = (valor: string) => {
        fechaElegidaAManoRef.current = valor !== comoTexto(new Date());
        setFechaEmisionManual(valor);
    };

    // Con la pantalla abierta de un día para otro, el selector se pone al día
    // solo (cada minuto y al volver a la pestaña) mientras nadie lo haya tocado.
    useEffect(() => {
        const ponerAlDia = () => {
            if (fechaElegidaAManoRef.current) return;
            const hoy = comoTexto(new Date());
            setFechaEmisionManual(prev => (prev === hoy ? prev : hoy));
        };
        const intervalo = window.setInterval(ponerAlDia, 60_000);
        document.addEventListener('visibilitychange', ponerAlDia);
        return () => {
            window.clearInterval(intervalo);
            document.removeEventListener('visibilitychange', ponerAlDia);
        };
    }, []);

    const initFormValues: IFormInvoice = {
        clienteId: 0,
        currencyCode: "PEN",
        clienteNombre: "",
        comprobante: initialDocumentType,
        tipoDoc: isQuotationRoute ? "COT" : (_stateDefaultType ? (_tipoDocInitMap[_stateDefaultType] ?? '01') : (comprobanteInicialConfigurado ? comprobanteInicialConfigurado.tipoDoc : (tipoEmpresa === "INFORMAL" && initialDocumentType === "TICKET" ? "TICKET" : initialDocumentType === "NOTA DE CREDITO" ? "07" : initialDocumentType === "NOTA DE DEBITO" ? "08" : initialDocumentType === "BOLETA" ? "03" : "01"))),
        tipoOperacionId: 0,
        detalles: [],
        discount: 0,
        motivo: "",
        relatedInvoiceId: "",
        vuelto: 0,
        tipDocAfectado: "",
        motivoId: 0,
        medioPago: "",
        numDocAfectado: "",
        observaciones: "",
        ordenCompraCliente: ""
    }

    const initialFormClient: IFormClient = {
        id: 0, nombre: "", nroDoc: "", direccion: "", departamento: "", distrito: "", provincia: "", persona: "CLIENTE", ubigeo: "", email: "", telefono: "", tipoDoc: "", estado: "", tipoDocumentoId: 0, empresaId: 0, tipoDocumento: { codigo: "", descripcion: "", id: 0 }
    }

    const initialFormProduct: IFormProduct = {
        productoId: 0, descripcion: "", categoriaId: 0, precioUnitario: 0, categoriaNombre: "",
        // Producto creado desde el POS: nace con el default de la empresa (exonerado con Ley de Amazonía).
        afectacionNombre: NOMBRE_AFECTACION[afectacionPorDefecto(auth?.empresa as any)] || "Gravado – Operación Onerosa", tipoAfectacionIGV: afectacionPorDefecto(auth?.empresa as any), stock: 50, codigo: "", unidadMedidaId: 1, unidadMedidaNombre: "UNIDAD", estado: "", codigoBarras: "", disponibleParaVenta: true
    }

    const [formValuesProduct, setFormValuesProduct] = useState<IFormProduct>(initialFormProduct);
    const [formValuesClient, setFormValuesClient] = useState<IFormClient>(initialFormClient);
    const [formValues, setFormValues] = useState<IFormInvoice>(initFormValues);
    // Preventas (Empresa.preventaEnPedidos): en una nota de pedido que no
    // descuenta stock, lo que no alcanza no se bloquea: entra como PREVENTA.
    // Sin el interruptor esto es siempre false y el POS queda como estaba.
    const preventaActiva = preventaActivaEnPOS({
        empresa: auth?.empresa as any,
        tipoDoc: formValues?.tipoDoc,
        esCotizacion: isQuotationRoute,
        descontarStock: puedeDescontarStockNP && descontarStockNP,
        usaLotes: usaLotesFarmacia,
    });
    const sinLimiteStock = permitirVentaSinStock || preventaActiva;

    const [selectedProduct, setSelectProduct] = useState<any>(null);
    const [selectedClient, setSelectedClient] = useState<any>(null);
    const [receiptNoteId, setReceiptNoteId] = useState<string>("01")
    // NC motivo 13: el cronograma nuevo de la factura al crédito.
    const [cuotasNota13, setCuotasNota13] = useState<{ monto: number; fechaVencimiento: string }[]>([
        { monto: 0, fechaVencimiento: '' },
    ]);
    const [pay, setPay] = useState<number>(0);
    // Lo que ya se había cobrado de la nota que se está EDITANDO (null si no hay
    // pago previo o si la nota sigue a crédito). Con esto el modal cobra solo el
    // saldo y el vuelto se calcula contra el saldo, no contra el total.
    const [pagoPrevioEdicion, setPagoPrevioEdicion] = useState<PagoPrevio | null>(null);
    // Editar una nota que ya debía saldo no es cobrarla: se puede corregir la nota
    // o descontar el stock y cobrar al entregar. Por eso arranca en "no cobrar".
    const [notaTeniaSaldo, setNotaTeniaSaldo] = useState(false);
    const [noCobrarAhora, setNoCobrarAhora] = useState(false);
    const [_change, setChange] = useState<number>(0);
    const [receiptNote, setReceiptNote] = useState<string>("FACTURA")
    const [serie, setSerie] = useState<string>("");
    const [IsOpenModalSuccessInvoice, setIsOpenModalSuccessInvoice] = useState<boolean>(false);
    ticketAbiertoRef.current = IsOpenModalSuccessInvoice;
    const [isComprobantePendiente, setIsComprobantePendiente] = useState<boolean>(false);
    // Texto real del backend para el estado "pendiente" (varía si SUNAT está caída
    // vs. si el proveedor de facturación rechazó por cuenta/config — este último
    // NO se resuelve solo, y decirlo distinto evita que el negocio espere en vano).
    const [pendienteMensaje, setPendienteMensaje] = useState<string | null>(null);
    const [despachoCreado, setDespachoCreado] = useState<boolean>(false);
    const [emittedDataReceipt, setEmittedDataReceipt] = useState<any>(null);
    const [snapshotClient, setSnapshotClient] = useState<any>(null);

    // Coordinación de envío nacional
    const [envioActivo, setEnvioActivo] = useState(false);
    const [envioData, setEnvioData] = useState(() => envioVacio(auth?.nombre ?? ''));
    // Lo que el paquete calculado puso en el envío (peso, medidas, N° de
    // paquetes). Vive aquí y no en el modal: si se cierra y cambia el carrito,
    // al reabrirlo esos valores se recalculan en vez de quedar los viejos.
    const paquetePuestoRef = useRef<CamposPaquete>({});
    // Cliente al que corresponden los datos del envío cargados.
    const clienteDelEnvioRef = useRef<any>(null);
    const [correlative, setCorrelative] = useState<string>("");
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [descountGlobal, _setDescountGlobal] = useState<number>(0)
    const [descuentoPctNV, setDescuentoPctNV] = useState<number>(0)
    const [descuentoSolesNV, setDescuentoSolesNV] = useState<number>(0)
    const [descuentoModoNV, setDescuentoModoNV] = useState<'PCT' | 'SOLES'>('SOLES')
    const [fechaVencimientoCredito, setFechaVencimientoCredito] = useState<string>('')
    const [errors, setErrors] = useState({ observaciones: "" });
    const [errorsProduct, setErrorsProduct] = useState({ codigo: "", descripcion: "", categoriaId: 0, description: "", precioUnitario: "", stock: "", unidadMedida: "" });
    const initialErrorsClient = { nombre: "", nroDoc: "", direccion: "", departamento: "", distrito: "", provincia: "", ubigeo: "", email: "", telefono: "", estado: "", tipoDocumentoId: 0, empresaId: 0 };
    const [errorsClient, setErrorsClient] = useState(initialErrorsClient);

    // DETRACCION STATES
    const [tiposOperacion, setTiposOperacion] = useState<any[]>([]);
    const [tiposDetraccion, setTiposDetraccion] = useState<any[]>([]);
    const [mediosPagoDetraccion, setMediosPagoDetraccion] = useState<any[]>([]);
    const [tipoDetraccionId, setTipoDetraccionId] = useState<number | undefined>(undefined);
    const [medioPagoDetraccionId, setMedioPagoDetraccionId] = useState<number | undefined>(undefined);
    const [cuentaBancoNacion, setCuentaBancoNacion] = useState<string>('');
    const [porcentajeDetraccion, setPorcentajeDetraccion] = useState<number>(0);
    const [montoDetraccion, setMontoDetraccion] = useState<number>(0);
    const [isModalDetraccionOpen, setIsModalDetraccionOpen] = useState<boolean>(false);
    const [isModalCuotasOpen, setIsModalCuotasOpen] = useState<boolean>(false);
    const [cuotas, setCuotas] = useState<Array<{ monto: number; fechaVencimiento: string }>>([]);

    // Retención 3%
    const [isModalRetencionOpen, setIsModalRetencionOpen] = useState(false);
    const [retencionData, setRetencionData] = useState<any>(null);

    const [isOpenModalClient, setIsOpenModalClient] = useState<boolean>(false);
    const [isOpenClientLookupConfirm, setIsOpenClientLookupConfirm] = useState(false);
    const [pendingClientLookup, setPendingClientLookup] = useState<any>(null);
    const [clientLookupConfirmLoading, setClientLookupConfirmLoading] = useState(false);
    const [isOpenModalProduct, setIsOpenModalProduct] = useState<boolean>(false);
    const [editingIndex, setEditingIndex] = useState<number>(-1);

    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);

    // Formato de impresión: el que la empresa configuró en Perfil → Configuración.
    // Las cotizaciones siguen saliendo en A4 (no son un comprobante de caja).
    const [printSize, setPrintSize] = useState(() =>
        isQuotationRoute ? "A4" : getFormatoImpresionDefault(auth?.empresa),
    );
    const [includeProductImages, setIncludeProductImages] = useState(isQuotationRoute);

    // Quotation-specific states
    const [quotationDiscount, setQuotationDiscount] = useState(0);
    const [quotationValidity, setQuotationValidity] = useState(7);
    const [quotationSignature, setQuotationSignature] = useState('');
    const [quotationTerms, setQuotationTerms] = useState('');
    const [quotationPaymentType, setQuotationPaymentType] = useState('CONTADO');
    const [quotationAdvance, setQuotationAdvance] = useState(0);
    const [quotationCurrency, setQuotationCurrency] = useState('PEN');
    // Producto padre cuyo selector de variantes (talla/color) está abierto en el POS
    const [varianteModalProduct, setVarianteModalProduct] = useState<any>(null);
    const [isQuotationConfigModalOpen, setIsQuotationConfigModalOpen] = useState(false);
    const [hasOpenedConfigModal, setHasOpenedConfigModal] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [editQuotationId, setEditQuotationId] = useState<number | null>(null);
    const [editNotaVentaId, setEditNotaVentaId] = useState<number | null>(null);
    // La nota que se está editando (número, fecha y productos originales): el POS
    // la muestra arriba y pide confirmar antes de ACTUALIZAR (DEMENVER NV01-13043).
    const [notaEnEdicion, setNotaEnEdicion] = useState<NotaEnEdicion | null>(null);
    const [confirmarEdicionAbierto, setConfirmarEdicionAbierto] = useState(false);
    const edicionConfirmadaRef = useRef(false);
    const [cotizacionEnEdicion, setCotizacionEnEdicion] = useState<CotizacionEnEdicion | null>(null);
    const [confirmarClienteCotAbierto, setConfirmarClienteCotAbierto] = useState(false);
    const clienteCotConfirmadoRef = useRef(false);
    // Navegación en la que se entró a editar. Si el POS cambia de navegación sin
    // venir de "Editar comprobante" (p. ej. "Crear comprobantes" del menú), se
    // sale de la edición: antes seguía editando la nota con otra cara.
    const llaveEdicionRef = useRef<string | null>(null);
    const [showFreeQuoteItemForm, setShowFreeQuoteItemForm] = useState(false);
    const [freeQuoteItem, setFreeQuoteItem] = useState(() => crearEstadoItemLibre(auth?.empresa as any));
    // Anticipos previos a regularizar/descontar en esta factura (referencia a
    // comprobantes de anticipo ya emitidos). Se envían en el payload como `anticipos[]`
    // y el backend genera el UBL de regularización (PrepaidPayment + descuento 04/05/06).
    const [anticipos, setAnticipos] = useState<Array<{ tipoDoc: string; serie: string; numero: string; monto: number; fecha?: string }>>([]);
    const agregarAnticipo = (a: { tipoDoc: string; serie: string; numero: string; monto: number; fecha?: string }) => {
        const serie = cleanText(a.serie).toUpperCase();
        const numero = cleanText(a.numero);
        const monto = Number(a.monto);
        if (!serie || !numero) return useAlertStore.getState().alert("Serie y número del anticipo son obligatorios", "warning");
        if (!Number.isFinite(monto) || monto <= 0) return useAlertStore.getState().alert("El monto del anticipo debe ser mayor a cero", "warning");
        setAnticipos((prev) => [...prev, { tipoDoc: a.tipoDoc || '01', serie, numero, monto, ...(a.fecha ? { fecha: a.fecha } : {}) }]);
    };
    const eliminarAnticipo = (index: number) => setAnticipos((prev) => prev.filter((_, i) => i !== index));
    const totalAnticipos = anticipos.reduce((sum, a) => sum + Number(a.monto || 0), 0);

    const debounceSerie = useDebounce(serie, 200);
    const debounceCorrelative = useDebounce(correlative, 200);
    const debouncedSearchTerm = useDebounce(searchTerm, 300);

    // Load Masters
    useEffect(() => {
        const loadMasters = async () => {
            try {
                const [rOps, rDet, rMed]: any[] = await Promise.all([
                    get('comprobante/tipo-operacion'),
                    get('comprobante/tipos-detraccion'),
                    get('comprobante/medios-pago-detraccion'),
                ]);
                const opsData = (rOps && Array.isArray(rOps)) ? rOps : (rOps?.data || []);
                if (Array.isArray(opsData)) {
                    setTiposOperacion(opsData);
                    if ((formValues.tipoOperacionId ?? 0) === 0 && !["NOTA DE CREDITO", "NOTA DE DEBITO"].includes(formValues.comprobante)) {
                        const ventaInterna = opsData.find((op: any) => op.codigo === '0101');
                        if (ventaInterna) setFormValues(prev => ({ ...prev, tipoOperacionId: ventaInterna.id }));
                    }
                }
                setTiposDetraccion((rDet && Array.isArray(rDet)) ? rDet : (rDet?.data || []));
                setMediosPagoDetraccion((rMed && Array.isArray(rMed)) ? rMed : (rMed?.data || []));
            } catch (e) { console.error(e); }
        };
        loadMasters();
    }, [formValues.comprobante]);

    useEffect(() => {
        setDescuentoPctNV(0);
        setDescuentoSolesNV(0);
        setDescuentoModoNV('SOLES');
    }, [formValues.tipoDoc]);

    // Pagination calculations
    const totalPages = Math.ceil((totalProducts || 0) / limit);
    const pages = [];
    for (let i = 1; i <= totalPages; i++) pages.push(i);
    const indexOfLastItem = page * limit;
    const indexOfFirstItem = indexOfLastItem - limit;

    useEffect(() => { setPage(1) }, [selectedCategoryId, debouncedSearchTerm]);

    // Server Fetch Logic
    useEffect(() => {
        const params: any = { page, limit, soloVendibles: true, usarPrecioSede: true, priorizarStock: true };
        if (debouncedSearchTerm) params.search = debouncedSearchTerm;
        if (selectedCategoryId !== 0) params.categoriaId = selectedCategoryId;
        if (sedeActiva?.id) params.sedeId = sedeActiva.id;

        if (!usaLotesFarmacia) {
            getAllProducts(params, () => { }, true);
        }
    }, [page, limit, debouncedSearchTerm, selectedCategoryId, sedeActiva?.id, usaLotesFarmacia]);

    // Farmacia: catálogo con FEFO (reemplaza getAllProducts para rubros regulados)
    useEffect(() => {
        if (!usaLotesFarmacia) return;
        let cancelled = false;
        setFarmaciaLoading(true);
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (sedeActiva?.id) params.set('sedeId', String(sedeActiva.id));
        if (debouncedSearchTerm) params.set('search', debouncedSearchTerm);
        if (selectedCategoryId !== 0) params.set('categoriaId', String(selectedCategoryId));
        get(`productos/catalogo-farmacia?${params.toString()}`)
            .then((resp: any) => {
                if (cancelled) return;
                setFarmaciaProductos(resp?.data?.productos ?? []);
                setFarmaciaTotal(resp?.data?.total ?? 0);
            })
            .catch(() => {})
            .finally(() => { if (!cancelled) setFarmaciaLoading(false); });
        return () => { cancelled = true; };
    }, [page, limit, debouncedSearchTerm, selectedCategoryId, sedeActiva?.id, usaLotesFarmacia]);

    const filteredCombos = useMemo(() => {
        const search = String(debouncedSearchTerm || '').trim().toLowerCase();

        return (combos || []).filter((combo: any) => {
            if (!combo?.activo) return false;

            const matchesSearch = !search
                || String(combo?.nombre || '').toLowerCase().includes(search)
                || String(combo?.descripcion || '').toLowerCase().includes(search)
                || (combo?.items || []).some((item: any) =>
                    String(item?.producto?.descripcion || '').toLowerCase().includes(search),
                );

            if (!matchesSearch) return false;

            if (selectedCategoryId === 0) return true;

            return (combo?.items || []).some((item: any) => Number(item?.producto?.categoria?.id || 0) === Number(selectedCategoryId));
        });
    }, [combos, debouncedSearchTerm, selectedCategoryId]);

    const catalogItems = useMemo(() => {
        const sourceProductos = usaLotesFarmacia ? farmaciaProductos : products;
        const itemsProductos = (sourceProductos || []).map((product: any) => ({ ...product, __catalogType: 'PRODUCTO' }));
        // Tarjetas de PAQUETE (ej. six-pack): cada código alterno con
        // unidadesPorPaquete > 1 se muestra como tarjeta propia del catálogo,
        // para vender el pack con un click (no solo escaneando). Al hacer click
        // pasa por el mismo flujo del escaneo: comparte stock con el producto
        // base y agrega N unidades al precio del paquete.
        const itemsPaquetes = (sourceProductos || []).flatMap((product: any) =>
            (Array.isArray(product?.paquetes) ? product.paquetes : []).map((paq: any) => {
                const u = Math.max(2, Number(paq.unidadesPorPaquete) || 2);
                const precioPack = paq.precioPaquete != null && Number(paq.precioPaquete) > 0
                    ? Number(paq.precioPaquete)
                    : Number(product.precioUnitario || 0) * u;
                const nombrePack = paq.alias || `${product.descripcion} x${u}`;
                return {
                    ...product,
                    __catalogType: 'PRODUCTO',
                    __esPaqueteCard: true,
                    descripcion: nombrePack,
                    precioUnitario: precioPack,
                    imagenUrl: paq.imagenUrl || product.imagenUrl,
                    imagenUrlDisplay: paq.imagenUrlDisplay || product.imagenUrlDisplay,
                    // Campos que handleProductClick usa para armar la línea de paquete
                    unidadesPorPaquete: u,
                    precioPaquete: precioPack,
                    aliasPaquete: nombrePack,
                    imagenPaquete: paq.imagenUrlDisplay || paq.imagenUrl || null,
                    codigoBarras: paq.codigo,
                    variantes: undefined,
                    preciosMayorista: null,
                };
            }),
        );
        const itemsCombos = filteredCombos.map((combo: any) => ({ ...combo, __catalogType: 'COMBO' }));
        return [...itemsCombos, ...itemsPaquetes, ...itemsProductos];
    }, [products, farmaciaProductos, filteredCombos, usaLotesFarmacia]);

    // Initial Data Fetching for POS
    useEffect(() => {
        getAllCategories({});
        fetchCombos(false);
        getCreditDebitNoteTypes();
        getCurrencies();
        getDocumentTypes();

        if (receipt === undefined) {
            resetInvoice();
        }
    }, [])

    useEffect(() => {
        const state = location.state as any;
        const defaultType = state?.defaultType as string | undefined;
        const defaultClient = state?.defaultClient as string | undefined;

        if (defaultType && !isQuotationRoute) {
            const tipoDocMap: Record<string, string> = {
                'FACTURA': '01', 'BOLETA': '03',
                'TICKET': 'TICKET', 'NP': 'NP', 'OT': 'OT',
                'NV': 'NV', 'RH': 'RH', 'CP': 'CP',
                'NOTA DE PEDIDO': 'NP',
            };

            const comprobanteLabelMap: Record<string, string> = {
                NP: 'NOTA DE PEDIDO',
                NV: 'NOTA DE VENTA',
                TICKET: 'TICKET',
                OT: 'ORDEN DE TRABAJO',
                RH: 'RECIBO POR HONORARIO',
                CP: 'COMPROBANTE DE PAGO',
            };

            const resolvedComprobante = comprobanteLabelMap[defaultType] ?? defaultType;

            setFormValues(prev => ({
                ...prev,
                comprobante: resolvedComprobante,
                tipoDoc: tipoDocMap[defaultType] ?? '01',
            }));

            if (defaultClient === 'CLIENTES_VARIOS') {
                const clientSelect: any = clients?.find((item: any) => "10000000" === item.nroDoc);
                if (clientSelect) {
                    setSelectedClient(clientSelect);
                    setFormValues(prev => ({
                        ...prev,
                        clienteId: Number(clientSelect.id) || 0,
                        clienteNombre: "CLIENTES VARIOS"
                    }));
                } else {
                    setSelectedClient({ nroDoc: "10000000", nombre: "CLIENTES VARIOS" });
                    setFormValues(prev => ({
                        ...prev,
                        clienteId: 0,
                        clienteNombre: "CLIENTES VARIOS"
                    }));
                }
            }
            return;
        }

        const newComprobante = isQuotationRoute
            ? "COTIZACIÓN"
            : (comprobanteInicialConfigurado
                ? comprobanteInicialConfigurado.comprobante
                : (tipoEmpresa === "INFORMAL" ? "TICKET" : (esRUS ? "BOLETA" : "FACTURA")));

        const newTipoDoc = isQuotationRoute
            ? "COT"
            : (comprobanteInicialConfigurado
                ? comprobanteInicialConfigurado.tipoDoc
                : (tipoEmpresa === "INFORMAL" ? "TICKET" : (esRUS ? "03" : "01")));

        setFormValues(prev => ({
            ...prev,
            comprobante: newComprobante,
            tipoDoc: newTipoDoc
        }));
    }, [isQuotationRoute, tipoEmpresa, esRUS, posComprobanteDefault]);

    // "Solo notas de pedido": pase lo que pase (sesión que carga después, tipo
    // heredado de la última venta, un enlace con otro tipo), el POS del asesor
    // vuelve a nota de pedido.
    useEffect(() => {
        const forzado = comprobanteForzadoDelAsesor(auth as any, isQuotationRoute, formValues.tipoDoc);
        if (forzado) setFormValues(prev => ({ ...prev, ...forzado }));
    }, [soloNotasPedido, isQuotationRoute, formValues.tipoDoc]);

    useEffect(() => {
        if (isQuotationRoute) {
            setPrintSize("A4");
        } else {
            setPrintSize("TICKET");
        }
    }, [isQuotationRoute]);

    // Loading from Quotation Convert / Edit
    useEffect(() => {
        const state = location.state as any;
        if (state?.fromQuotation && state?.quotationData) {
            const { cliente, productos: productosGuardados, observaciones, ...cotizConfig } = state.quotationData;
            // Las líneas guardadas ya traen el descuento global repartido (ver
            // descuentoRepartido.ts). Al editar y al convertir se vuelve al precio
            // de lista y se pone el descuento una vez: convertir COT1-8 (S/ 95)
            // sumaba sus líneas redondeadas y salía a boleta por S/ 94.99.
            const repartido = Array.isArray(productosGuardados)
                ? preciosAntesDelDescuento(productosGuardados, cotizConfig.mtoImpVenta, cotizConfig.mtoDescuentoGlobal)
                : { lineas: productosGuardados, descuento: Number(cotizConfig.mtoDescuentoGlobal || 0) };
            const productos = repartido.lineas;

            if (cliente) {
                // Preservar el cliente de la cotización (con su RUC/DNI). Sin esto, el
                // reset automático a CLIENTES VARIOS (para NV/Boleta/Ticket...) lo pisaba
                // y tomaba CLIENTES VARIOS al convertir la cotización a comprobante.
                const _labelDestino: Record<string, string> = {
                    NV: 'NOTA DE VENTA', TICKET: 'TICKET', NP: 'NOTA DE PEDIDO',
                    OT: 'ORDEN DE TRABAJO', RH: 'RECIBO POR HONORARIO', CP: 'COMPROBANTE DE PAGO',
                    BOLETA: 'BOLETA', FACTURA: 'FACTURA',
                };
                const _dt = state?.defaultType as string | undefined;
                fromNVComprobanteRef.current = (_dt && _labelDestino[_dt]) ? _labelDestino[_dt] : formValues.comprobante;
                setSelectedClient(cliente);
                setFormValues(prev => ({
                    ...prev,
                    clienteId: cliente.id,
                    clienteNombre: `${cliente.nroDoc}-${cliente.nombre}`
                }));
            }
            if (productos && Array.isArray(productos)) {
                const productosConvertidos = productos.map((det: any) => {
                    const prodId = det.producto?.id || det.productoId;
                    const productoEnCatalogo = products && Array.isArray(products)
                        ? products.find((p: any) => p.id === prodId)
                        : null;
                    const mapped = mapDetalleToInvoiceProduct({
                        ...det,
                        producto: det.producto || productoEnCatalogo,
                    });

                    return {
                        ...mapped,
                        id: prodId || mapped.productoId,
                        productoId: prodId || mapped.productoId,
                        descripcion: det.descripcion || mapped.descripcion,
                        cantidad: det.cantidad,
                        precioUnitario: det.mtoPrecioUnitario || mapped.precioUnitario,
                        descuento: 0,
                        unidad: det.unidad || mapped.unidad,
                        imagenUrl: mapped.imagenUrl || productoEnCatalogo?.imagenUrl || null,
                        // Precio que quedó pactado en el documento (ya con IGV):
                        // "Mis precios son sin IGV" no le suma nada (ver preciosSinIgv.ts).
                        igvIncluido: true,
                    };
                });
                resetProductInvoice();
                productosConvertidos.forEach(prod => addProductsInvoice(prod));
            }

            if (observaciones) {
                setFormValues(prev => ({ ...prev, observaciones }));
            }

            // Descuento global persistido: cargarlo al campo (en soles) para que al
            // re-editar/guardar no se pierda, y se muestre en "Configurar venta".
            if (repartido.descuento > 0) {
                setDescuentoModoNV('SOLES');
                setDescuentoSolesNV(repartido.descuento);
                setDescuentoPctNV(0);
            }

            if (state.isEdit && state.quotationId) {
                setIsEditMode(true);
                setEditQuotationId(state.quotationId);
                setCotizacionEnEdicion(resumenCotizacionEnEdicion(state.quotationId, state.quotationData));
                setHasOpenedConfigModal(true); // evita que el modal de config se abra automáticamente
                if (cotizConfig.cotizIncluirImagenes !== undefined) setIncludeProductImages(cotizConfig.cotizIncluirImagenes);
                if (cotizConfig.cotizDescuento !== undefined) setQuotationDiscount(cotizConfig.cotizDescuento);
                if (cotizConfig.cotizVigencia !== undefined) setQuotationValidity(cotizConfig.cotizVigencia);
                if (cotizConfig.cotizFirmante !== undefined) setQuotationSignature(cotizConfig.cotizFirmante);
                if (cotizConfig.cotizTerminos !== undefined) setQuotationTerms(cotizConfig.cotizTerminos);
                if (cotizConfig.cotizTipoPago !== undefined) setQuotationPaymentType(cotizConfig.cotizTipoPago);
                if (cotizConfig.cotizAdelanto !== undefined) setQuotationAdvance(cotizConfig.cotizAdelanto);
                if (cotizConfig.cotizMoneda !== undefined) setQuotationCurrency(cotizConfig.cotizMoneda);
            }

            window.history.replaceState({}, document.title);
        } else if (state?.fromCreditNote && state?.creditNoteData) {
            const { comprobanteReemplazar, serieReemplazar, correlativoReemplazar } = state.creditNoteData;

            // Setear la Nota de Crédito directamente
            setFormValues(prev => ({
                ...prev,
                comprobante: "NOTA DE CREDITO",
                tipoDoc: "07",
                motivoId: 1 // 1: Anulación de la operación
            }));

            // Preelegir si afecta a Factura o Boleta
            setReceiptNoteId(comprobanteReemplazar === 'FACTURA' ? '01' : '03');

            // Prellenar serie y correlativo a buscar con timeout para evitar el reset por useEffect
            setTimeout(() => {
                setSerie(serieReemplazar);
                setCorrelative(correlativoReemplazar);
                // Llamar automáticamente a la búsqueda del documento
                getInvoiceBySerieCorrelative(serieReemplazar, correlativoReemplazar, 1);
            }, 500);

            window.history.replaceState({}, document.title);
        } else if (state?.guiaRemision) {
            const { guiaRemision } = state;
            const guiaKey = `${guiaRemision.serie}-${guiaRemision.correlativo}`;

            if (processedGuiaRef.current !== guiaKey) {
                processedGuiaRef.current = guiaKey;

                // Evita que el efecto de "reset a cliente vacío en FACTURA" (más abajo,
                // keyed por formValues.comprobante) borre el cliente que se recién se
                // precarga desde la guía — mismo blindaje que usa el flujo de cotización.
                // Con "Boletear Guía" el destino es BOLETA: si quedara 'FACTURA' el
                // blindaje se soltaría y la boleta caería a CLIENTES VARIOS.
                fromNVComprobanteRef.current = state?.defaultType === 'BOLETA' ? 'BOLETA' : 'FACTURA';

                // 1. Cliente
                const newClient = {
                    id: guiaRemision.clienteId || 0,
                    nombre: guiaRemision.destinatarioRazonSocial,
                    nroDoc: guiaRemision.destinatarioNumDoc,
                    direccion: guiaRemision.llegadaDireccion || "",
                    departamento: "", distrito: "", provincia: "", persona: "CLIENTE",
                    ubigeo: guiaRemision.llegadaUbigeo || "",
                    email: "", telefono: "", tipoDoc: guiaRemision.destinatarioTipoDoc,
                    estado: "ACTIVO", tipoDocumentoId: parseInt(guiaRemision.destinatarioTipoDoc) || 6,
                    empresaId: auth?.empresa?.id || 0,
                    tipoDocumento: { codigo: guiaRemision.destinatarioTipoDoc, descripcion: "", id: parseInt(guiaRemision.destinatarioTipoDoc) || 6 }
                };
                setSelectedClient(newClient);
                setFormValuesClient(newClient as any);
                setFormValues(prev => ({
                    ...prev,
                    clienteId: newClient.id,
                    clienteNombre: `${newClient.nroDoc}-${newClient.nombre}`
                }));

                // Guía con el destinatario escrito a mano (sin clienteId): la venta salía
                // sin cliente y el servidor la rechazaba ("clienteId es requerido"). Se
                // busca por documento y, si no es cliente todavía, se registra.
                const docGuia = String(guiaRemision.destinatarioNumDoc || '').trim();
                if (!guiaRemision.clienteId && docGuia) {
                    get(`clientes?search=${docGuia}&limit=5`)
                        .then(async (resp: any) => {
                            const lista = resp?.data?.clientes ?? resp?.data?.data ?? [];
                            const existente = Array.isArray(lista) ? lista.find((c: any) => String(c.nroDoc) === docGuia) : null;
                            if (existente) return handleClienteCreado(existente);
                            const alta: any = await post('clientes', {
                                nombre: guiaRemision.destinatarioRazonSocial || '',
                                tipoDoc: docGuia.length === 11 ? 'RUC' : docGuia.length === 8 ? 'DNI' : 'OTRO',
                                nroDoc: docGuia,
                                direccion: guiaRemision.llegadaDireccion || '',
                                ubigeo: guiaRemision.llegadaUbigeo || '',
                                persona: 'CLIENTE',
                            });
                            const creado = alta?.code === 1 && alta?.data?.id ? alta.data : null;
                            if (creado) handleClienteCreado({ ...newClient, ...creado });
                            else useAlertStore.getState().alert('El destinatario de la guía no está registrado como cliente: elígelo o créalo antes de emitir.', 'warning');
                        })
                        .catch(() => undefined);
                }

                // 2. Observaciones (Referencia a la guía)
                const refText = `Guía de Remisión relacionada: ${guiaRemision.serie}-${guiaRemision.correlativo}`;
                setFormValues(prev => ({
                    ...prev,
                    observaciones: prev.observaciones ? `${prev.observaciones}\n${refText}` : refText
                }));

                // 3. Productos (Detalles) — jala precio, imagen y afectación real del
                // catálogo cuando el ítem tiene productoId (igual que al convertir una
                // cotización/nota de venta). Sin match en catálogo (ítem libre de la
                // guía) cae a los valores genéricos de antes.
                if (guiaRemision.detalles && Array.isArray(guiaRemision.detalles)) {
                  // `products` es solo la página cargada del catálogo: lo que falte se pide
                  // por id para no dejar el ítem a S/ 0.
                  const enPagina = (id: number) => Array.isArray(products) ? products.find((p: any) => p.id === id) : undefined;
                  const faltantes = [...new Set<number>(guiaRemision.detalles.map((d: any) => Number(d.productoId)).filter((id: number) => id && !enPagina(id)))];
                  void Promise.all(faltantes.map((id) => get(`productos/${id}`).then((r: any) => r?.data ?? r).catch(() => null))).then((extra) => {
                    resetProductInvoice();
                    let huboSinPrecio = false;
                    guiaRemision.detalles.forEach((d: any) => {
                        const productoEnCatalogo = enPagina(d.productoId) ?? extra.find((p: any) => p?.id === d.productoId) ?? null;
                        // El carrito solo lee `cantidadInicial`: sin ella cada línea de la guía entraba con 1.
                        const cantidad = Number(d.cantidad) || 1;
                        const precioUnitario = Number(productoEnCatalogo?.precioUnitario ?? 0);
                        if (!precioUnitario) huboSinPrecio = true;
                        const categoriaNombre = productoEnCatalogo
                            ? (categories?.find((c: any) => c.id === productoEnCatalogo.categoriaId)?.nombre || "General")
                            : "General";
                        // `products` es la página del catálogo: el producto de la guía puede no
                        // estar ahí. Antes caía a "10" y, con Ley de Amazonía, la factura salía
                        // gravada; el producto de la guía o el default de la empresa va primero.
                        const tipoAfectacionIGV = String(d.producto?.tipoAfectacionIGV || productoEnCatalogo?.tipoAfectacionIGV || afectacionPorDefecto(auth?.empresa as any));
                        addProductsInvoice({
                            productoId: d.productoId || 0,
                            descripcion: d.descripcion,
                            categoriaId: productoEnCatalogo?.categoriaId || 1,
                            precioUnitario,
                            categoriaNombre,
                            afectacionNombre: NOMBRE_AFECTACION[tipoAfectacionIGV] || "Gravado – Operación Onerosa",
                            tipoAfectacionIGV,
                            stock: productoEnCatalogo?.stock ?? 999,
                            codigo: d.codigoProducto,
                            unidadMedidaId: productoEnCatalogo?.unidadMedidaId || 1,
                            unidadMedidaNombre: d.unidadMedida || "NIU",
                            estado: productoEnCatalogo?.estado || "ACTIVO",
                            codigoBarras: productoEnCatalogo?.codigoBarras || "",
                            imagenUrl: productoEnCatalogo?.imagenUrl || null,
                            cantidadToInvoice: cantidad,
                            cantidadInicial: cantidad,
                            discount: 0,
                            cantidad,
                            precioBase: precioUnitario,
                            atributosTecnicos: d.producto?.atributosTecnicos || productoEnCatalogo?.atributosTecnicos || undefined,
                        } as any);
                    });

                    if (huboSinPrecio) {
                        setTimeout(() => {
                            useAlertStore.getState().alert("Guía cargada. Algunos ítems no tienen producto en catálogo — asigna su precio manualmente.", "info");
                        }, 500);
                    }
                  });
                }
            }

            window.history.replaceState({}, document.title);
        } else if (state?.fromPedidoTienda && state?.pedidoTiendaData) {
            const pedido = state.pedidoTiendaData;
            const pedidoKey = `pedido-tienda-${pedido.id}-${state.defaultType || ''}`;

            if (processedPedidoTiendaRef.current !== pedidoKey) {
                processedPedidoTiendaRef.current = pedidoKey;

                pedidoTiendaOrigenRef.current = Number(pedido.id) || null;
                pedidoTiendaSedeRef.current = normalizarSedePedido(pedido).sede;
                // Se avisa al cargar, no recién al cobrar: el backend rechazaría la venta (409).
                const sedePedido = pedidoTiendaSedeRef.current;
                const sedeAhora = useAuthStore.getState().sedeActiva;
                if (sedePedido && esDeOtraSede(sedePedido.id, sedeAhora?.id)) {
                    setTimeout(() => {
                        useAlertStore.getState().alert(mensajeOtraSede(sedePedido.nombre, sedeAhora?.nombre ?? 'otra sede'), 'warning');
                    }, 400);
                }
                // Si el comprador dejó su DNI y ya es cliente, va con su ficha.
                const doc = String(pedido.clienteDocumento || '').replace(/\D/g, '');
                const clienteConDni = doc ? clients?.find((item: any) => String(item.nroDoc) === doc) : null;
                const clienteVarios = clients?.find((item: any) => item.nroDoc === '10000000');
                const cliente = clienteConDni || clienteVarios || {
                    id: 0,
                    nombre: pedido.clienteNombre || 'CLIENTES VARIOS',
                    nroDoc: '10000000',
                    direccion: pedido.clienteDireccion || '',
                    telefono: pedido.clienteTelefono || '',
                    tipoDoc: '1',
                    tipoDocumentoId: 1,
                    estado: 'ACTIVO',
                };

                setSelectedClient(cliente);
                setFormValuesClient(cliente as any);
                setFormValues(prev => ({
                    ...prev,
                    clienteId: Number(cliente.id) || 0,
                    clienteNombre: `${cliente.nroDoc}-${cliente.nombre}`,
                    observaciones: [
                        prev.observaciones,
                        `Pedido tienda: ${pedido.codigoSeguimiento}`,
                        pedido.tipoEntrega === 'ENVIO' ? `Entrega: ${pedido.clienteDireccion || 'por coordinar'}` : 'Recojo en tienda',
                        !clienteConDni && doc ? `Cliente: ${pedido.clienteNombre} · DNI ${doc}` : '',
                        textoCuponPedido(pedido),
                    ].filter(Boolean).join('\n'),
                }));

                // La lista de clientes del POS solo se llena al buscar, así que
                // el DNI se busca aparte: si ya es cliente, la nota sale a su nombre.
                if (!clienteConDni && (doc.length === 8 || doc.length === 11)) {
                    get(`clientes?search=${doc}&limit=5`)
                        .then((resp: any) => {
                            const lista = resp?.data?.clientes ?? resp?.data?.data ?? [];
                            const existente = Array.isArray(lista) ? lista.find((c: any) => String(c.nroDoc) === doc) : null;
                            if (existente) handleClienteCreado(existente);
                        })
                        .catch(() => undefined);
                }

                // Recoge en una agencia de Shalom u Olva: el envío llega armado
                // con la agencia, el destinatario y su DNI, y al emitir se crea
                // el despacho como en cualquier venta con envío.
                if (pedido.tipoEntrega === 'ENVIO' && (pedido.envioCourier === 'SHALOM' || pedido.envioCourier === 'OLVA')) {
                    const esShalom = pedido.envioCourier === 'SHALOM';
                    setEnvioActivo(true);
                    setEnvioData(prev => ({
                        ...prev,
                        transportista: esShalom ? 'SHALOM_PRO' : 'OLVA',
                        tipoEnvio: 'AGENCIA',
                        agenciaDestino: pedido.envioAgenciaNombre || '',
                        shalomAgenciaDestinoId: esShalom ? String(pedido.envioAgenciaId || '') : '',
                        celularDest: String(pedido.clienteTelefono || '').replace(/\D/g, '').slice(-9),
                        nombreDestinatario: pedido.clienteNombre || '',
                        dniDestinatario: doc,
                        costoEnvio: Number(pedido.costoEnvio || 0),
                        // El modal de envío la exige: por defecto sale hoy.
                        fechaEstimada: prev.fechaEstimada || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date()),
                    }));
                }

                if (Array.isArray(pedido.items) && pedido.items.length > 0) {
                    resetProductInvoice();
                    pedido.items.forEach((item: any) => {
                        // El pedido no trae la afectación del producto: se toma del
                        // catálogo. Con '10' fijo un exonerado salía gravado (FRUTA
                        // PURA en mype, 30-10).
                        const enCatalogo = Array.isArray(products)
                            ? products.find((p: any) => p.id === (item.productoId || item.producto?.id))
                            : null;
                        const afectacionPedido = String(item.producto?.tipoAfectacionIGV || enCatalogo?.tipoAfectacionIGV || '10');
                        addProductsInvoice({
                            productoId: item.productoId || item.producto?.id || 0,
                            id: item.productoId || item.producto?.id || 0,
                            descripcion: item.producto?.descripcion || item.descripcion || 'Producto',
                            codigo: item.producto?.codigo || '',
                            cantidad: Number(item.cantidad || 1),
                            cantidadToInvoice: Number(item.cantidad || 1),
                            precioUnitario: Number(item.precioUnit || item.precioUnitario || 0),
                            descuento: 0,
                            unidadMedidaId: 1,
                            unidadMedidaNombre: 'NIU',
                            afectacionNombre: NOMBRE_AFECTACION[afectacionPedido] || 'Gravado – Operación Onerosa',
                            tipoAfectacionIGV: afectacionPedido,
                            stock: 999,
                            estado: 'ACTIVO',
                            atributosTecnicos: item.producto?.atributosTecnicos || undefined,
                            // Precio que la tienda ya le cobró/ofreció al cliente (con IGV):
                            // "Mis precios son sin IGV" no le suma nada (ver preciosSinIgv.ts).
                            igvIncluido: true,
                        } as any);
                    });
                }

                // Cupón de la tienda: entra como el descuento global en soles del
                // POS, que en boleta/factura se reparte en el valor unitario de cada
                // línea (base e IGV rebajados) y en la nota va como descuento global.
                // Así el comprobante cierra en el total que pagó el cliente.
                const descuentoCupon = Number(pedido.descuentoCupon || 0);
                if (descuentoCupon > 0) {
                    setDescuentoModoNV('SOLES');
                    setDescuentoSolesNV(descuentoCupon);
                    setDescuentoPctNV(0);
                }
            }

            window.history.replaceState({}, document.title);
        } else if (state?.fromNotaDeVenta && state?.notaDeVentaData) {
            const { cliente, clienteId, productos: productosGuardados, observaciones, origenComprobanteId, origenComprobanteIds } = state.notaDeVentaData;
            // La nota guarda las líneas con el descuento global ya repartido: se
            // vuelve al precio de lista para no descontarlo dos veces. Varias notas
            // juntas ya vienen así de facturarJuntas.
            const esConjunta = Array.isArray(origenComprobanteIds) && origenComprobanteIds.length > 1;
            const repartido = esConjunta || !Array.isArray(productosGuardados)
                ? { lineas: productosGuardados, descuento: Number(state.notaDeVentaData?.mtoDescuentoGlobal || 0) }
                : preciosAntesDelDescuento(productosGuardados, state.notaDeVentaData?.mtoImpVenta, state.notaDeVentaData?.mtoDescuentoGlobal);
            const productos = repartido.lineas;
            if (origenComprobanteId) setOrigenComprobanteId(Number(origenComprobanteId));
            setOrigenComprobanteIds(Array.isArray(origenComprobanteIds) && origenComprobanteIds.length > 1 ? origenComprobanteIds.map(Number) : null);

            // Modo EDICIÓN de una NV existente (in-place): guardamos el id a editar.
            if (state.isEditNV && state.notaVentaId) {
                setIsEditMode(true);
                setEditNotaVentaId(Number(state.notaVentaId));
                llaveEdicionRef.current = location.key;
                setNotaEnEdicion(state.notaEnEdicion ?? {
                    id: Number(state.notaVentaId), numero: '', fechaEmision: null,
                    total: Number(state.notaDeVentaData?.mtoImpVenta || 0),
                    lineas: lineasDelCarrito(productosGuardados || []),
                });
            }

            // Precarga del COBRO y las condiciones de la nota. Aplica tanto al
            // EDITARLA como al CONVERTIRLA en boleta/factura: convertir no es
            // cobrar de nuevo, es emitir el documento formal de una venta que ya
            // se cobró, así que el POS debe llegar con el mismo pago puesto en vez
            // de preguntarlo otra vez (y de paso conservar el descuento global, la
            // moneda y el crédito de la nota original).
            {
                const nvData = state.notaDeVentaData || {};
                const vcId = nvData.vendedorCampoId;
                if (vcId != null) setVendedorCampoId(Number(vcId));
                setCanalVenta(nvData.canalVenta || null);

                // Restaurar la moneda con la que se emitió la nota (si fue en USD,
                // el editor debe mostrar "$" y no volver a "S/" por defecto).
                if (nvData.tipoMoneda) setQuotationCurrency(nvData.tipoMoneda);

                // Precargar el PAGO que tenía la nota: método (o Pago Mixto) y el monto
                // ya pagado, para que el modal de pago aparezca con lo mismo seleccionado.
                // "IZIPAY LINK" → "Izipay link": el botón del POS. Desconocido = Efectivo.
                const normMetodo = (m?: string) =>
                    (METODOS_BASE as readonly string[]).includes(etiquetaMedio(m)) || medioExtra(m) ? etiquetaMedio(m) : 'Efectivo';
                let pd = nvData.paymentDetails;
                if (typeof pd === 'string') { try { pd = JSON.parse(pd); } catch { pd = null; } }
                const pagado = Math.max(0, Number(nvData.mtoImpVenta || 0) - Number(nvData.saldo || 0));

                // EDITAR una nota ya cobrada (contado): lo cobrado queda como "Ya
                // pagado" y el modal pide solo la diferencia. Antes el campo
                // "recibido" arrancaba con lo ya pagado y el vuelto salía contra el
                // total (DEMENVER: pagó 20.80, nuevo total 45, entrega 50 → mostraba
                // vuelto 5.00 en vez de 25.80). Convertir y las notas a crédito con
                // saldo siguen como antes.
                const notaACreditoConSaldo = String(nvData.formaPagoTipo || '').toUpperCase() === 'CREDITO'
                    && Math.max(0, Number(nvData.saldo || 0)) > 0;
                const previoEdicion = state.isEditNV && state.notaVentaId && !notaACreditoConSaldo
                    ? pagoPrevioDeNota(nvData)
                    : null;
                setPagoPrevioEdicion(previoEdicion && previoEdicion.monto > 0 ? previoEdicion : null);
                const teniaSaldo = Boolean(state.isEditNV && state.notaVentaId && !notaACreditoConSaldo && Number(nvData.saldo || 0) > 0.009);
                setNotaTeniaSaldo(teniaSaldo);
                setNoCobrarAhora(teniaSaldo);

                if (previoEdicion && previoEdicion.monto > 0) {
                    setIsMixedPayment(false);
                    setPaymentMethod(previoEdicion.lineas.length === 1 ? normMetodo(previoEdicion.lineas[0].method) : 'Efectivo');
                    setPay(0);
                } else if (pd && (pd.mode === 'MIXTO' || Array.isArray(pd.splitPayments))) {
                    const lineas = (pd.splitPayments || [])
                        .filter((l: any) => Number(l?.amount || 0) > 0)
                        .map((l: any) => ({
                            method: normMetodo(l.method),
                            amount: Number(l.amount || 0),
                            referencia: l.referencia || undefined,
                            cuentaBancariaId: l.cuentaBancariaId ?? null,
                        }));
                    if (lineas.length > 0) {
                        setIsMixedPayment(true);
                        setSplitPayments(lineas);
                    }
                } else {
                    setIsMixedPayment(false);
                    setPaymentMethod(normMetodo(nvData.medioPago));
                    if (pagado > 0) setPay(pagado);
                }

                // Descuento global (S/) que tenía la nota.
                const descNota = repartido.descuento;
                if (descNota > 0) {
                    setDescuentoModoNV('SOLES');
                    setDescuentoSolesNV(descNota);
                    setDescuentoPctNV(0);
                }

                // Condición de pago: si fue a CRÉDITO, seleccionar Crédito y precargar
                // la fecha de vencimiento, las cuotas y el pago inicial (si hubo).
                if (String(nvData.formaPagoTipo || '').toUpperCase() === 'CREDITO') {
                    setFormValues(prev => ({ ...prev, medioPago: 'Crédito' }));
                    if (nvData.fechaVencimientoCredito) {
                        setFechaVencimientoCredito(String(nvData.fechaVencimientoCredito).slice(0, 10));
                    }
                    let cuotasNota = nvData.cuotas;
                    if (typeof cuotasNota === 'string') { try { cuotasNota = JSON.parse(cuotasNota); } catch { cuotasNota = null; } }
                    if (Array.isArray(cuotasNota) && cuotasNota.length > 0) {
                        setCuotas(cuotasNota.map((c: any) => ({
                            monto: Number(c.monto || 0),
                            fechaVencimiento: String(c.fechaVencimiento || '').slice(0, 10),
                        })));
                    }
                    // Pago inicial ya abonado en un crédito (parcial).
                    if (pagado > 0) {
                        setAdelanto(pagado);
                        setAdelantoMetodo(normMetodo(nvData.medioPago));
                    }
                }

                // Al CONVERTIR, avisar que el cobro ya está hecho: el backend no
                // vuelve a registrarlo en caja (antes se duplicaba el ingreso).
                if (origenComprobanteId && pagado > 0) {
                    const simbolo = String(nvData.tipoMoneda || 'PEN') === 'USD' ? '$' : 'S/';
                    const ref = nvData.origenReferencia ? ` en ${nvData.origenReferencia}` : '';
                    useAlertStore.getState().alert(
                        `Esta venta ya fue cobrada${ref} (${normMetodo(nvData.medioPago)} ${simbolo} ${pagado.toFixed(2)}). El pago queda igual y no se volverá a registrar en caja.`,
                        'warning',
                    );
                }
            }

            if (cliente) {
                // Importante: el ref debe apuntar al comprobante DESTINO (FACTURA/BOLETA
                // vía state.defaultType), no a formValues.comprobante — que todavía tiene
                // el valor previo del render (setFormValues del defaultType aún no se
                // aplicó). Si se usa el valor stale, el effect de reset lo interpreta como
                // "cambió de comprobante" y borra el cliente recién seteado.
                // defaultType para conversión de NV es 'FACTURA' o 'BOLETA' (labels que
                // coinciden con el comprobante final), así que se usa directo.
                // Al EDITAR una NV, defaultType llega como código ('NV', 'TICKET'…) y
                // formValues.comprobante como etiqueta ('NOTA DE VENTA'): si se guarda
                // el código, el effect de reset cree que se cambió de comprobante y
                // pisa el cliente de la nota con "CLIENTES VARIOS" (y al actualizar se
                // guardaba así). Se normaliza a la misma etiqueta que usa formValues.
                const LABEL_POR_CODIGO: Record<string, string> = {
                    NP: 'NOTA DE PEDIDO', NV: 'NOTA DE VENTA', TICKET: 'TICKET',
                    OT: 'ORDEN DE TRABAJO', RH: 'RECIBO POR HONORARIO', CP: 'COMPROBANTE DE PAGO',
                };
                const dt = state?.defaultType as string | undefined;
                fromNVComprobanteRef.current = (dt ? (LABEL_POR_CODIGO[dt] ?? dt) : null) || formValues.comprobante;
                setSelectedClient(cliente);
                setFormValuesClient(cliente as any);
                setFormValues(prev => ({
                    ...prev,
                    clienteId: clienteId || cliente.id || 0,
                    clienteNombre: `${cliente.nroDoc}-${cliente.nombre}`
                }));
            }

            if (productos && Array.isArray(productos) && productos.length > 0) {
                resetProductInvoice();
                productos.forEach((d: any) => {
                    const mapped: any = mapDetalleToInvoiceProduct(d);
                    // Ítem libre (producto externo, sin fila en el catálogo): viaja
                    // con productoId null para que el backend lo emita como línea
                    // libre. Forzar un id acá era lo que tumbaba la conversión.
                    // La de la nota de venta; si no vino, la de la empresa (Amazonía exonera), no '10' fijo.
                    // Con Ley de Amazonía, una línea gravada de un producto exonerado
                    // vuelve a exonerada (afectacionConCandado), igual que emite el backend.
                    const afectacion = String(afectacionConCandado(mapped.tipoAfectacionIGV, mapped.afectacionProducto, auth?.empresa as any) || afectacionPorDefecto(auth?.empresa as any));
                    addProductsInvoice({
                        ...mapped,
                        productoId: mapped.productoId ?? null,
                        descripcion: d.descripcion || mapped.descripcion,
                        cantidadInicial: d.cantidad || mapped.cantidad,
                        precioUnitario: d.precioUnitario || mapped.precioUnitario,
                        descuento: 0,
                        unidadMedidaNombre: d.unidad || mapped.unidadMedidaNombre || 'NIU',
                        // La afectación se hereda de la nota: hardcodear '10' convertía
                        // en gravada una línea exonerada/inafecta y cambiaba el IGV.
                        afectacionNombre: NOMBRE_AFECTACION[afectacion] || 'Gravado – Operación Onerosa',
                        tipoAfectacionIGV: afectacion,
                        stock: mapped.stock || 999,
                        estado: 'ACTIVO',
                        atributosTecnicos: mapped.atributosTecnicos || d.producto?.atributosTecnicos || undefined,
                        // Precio de la nota de venta (ya con IGV): no se le suma nada.
                        igvIncluido: true,
                    });
                });
            }

            if (observaciones) {
                setFormValues(prev => ({ ...prev, observaciones }));
            }

            window.history.replaceState({}, document.title);
        }
    }, [location]);

    // El tipo del documento a modificar se deduce de la serie que se escribe, en
    // vez de depender de que alguien acierte con el selector.
    //
    // El selector arranca en "01" (Factura) y no se mueve solo: si el emisor
    // buscaba la boleta BOA1-16 y lo dejaba como estaba, la nota salía con serie
    // FCA1 (serie de nota sobre factura) apuntando a una boleta. SUNAT rechaza
    // esa contradicción con el error 2116 y la anulación nunca ocurre, aunque el
    // sistema ya haya dado la boleta por anulada.
    useEffect(() => {
        if (!["NOTA DE CREDITO", "NOTA DE DEBITO"].includes(formValues?.comprobante)) return;
        const prefijo = String(serie || '').trim().toUpperCase().charAt(0);
        if (prefijo === 'B' && receiptNoteId !== '03') setReceiptNoteId('03');
        else if (prefijo === 'F' && receiptNoteId !== '01') setReceiptNoteId('01');
    }, [serie, formValues?.comprobante, receiptNoteId]);

    useEffect(() => {
        if (["NOTA DE CREDITO", "NOTA DE DEBITO"].includes(formValues?.comprobante)) {
            getSerieAndCorrelativeByReceipt(auth?.empresa?.id, formValues?.tipoDoc, receiptNoteId);
        } else {
            setSerie("");
            setCorrelative("");
            getSerieAndCorrelativeByReceipt(auth?.empresa?.id, formValues?.tipoDoc);

            const ventaInterna = tiposOperacion.find((op: any) => op.codigo === '0101');
            if (ventaInterna && (formValues.comprobante === "BOLETA" || formValues.comprobante === "NOTA DE PEDIDO")) {
                setFormValues(prev => ({ ...prev, tipoOperacionId: ventaInterna.id }));
            }

            if (fromNVComprobanteRef.current !== null) {
                if (fromNVComprobanteRef.current !== formValues.comprobante) {
                    // User switched comprobante away from the NV one — clear flag and allow normal reset
                    fromNVComprobanteRef.current = null;
                } else {
                    // Still on the same comprobante that came from NV — preserve client, skip reset
                }
            }

            if (fromNVComprobanteRef.current === null) {
                if (LABELS_CLIENTES_VARIOS.includes(formValues?.comprobante)) {
                    const clienteActual = formValues.clienteNombre?.trim() ?? "";
                    const tieneClienteEspecifico = clienteActual !== "" && clienteActual !== "CLIENTES VARIOS";
                    if (!tieneClienteEspecifico) {
                        const clientSelect: any = clientsRef.current?.find((item: any) => "10000000" === item.nroDoc);
                        if (clientSelect) {
                            setSelectedClient(clientSelect)
                            setFormValues(prev => ({ ...prev, clienteId: Number(clientSelect.id) || 0, clienteNombre: "CLIENTES VARIOS" }))
                        } else {
                            setSelectedClient({ nroDoc: "10000000", nombre: "CLIENTES VARIOS" })
                            setFormValues(prev => ({ ...prev, clienteId: 0, clienteNombre: "CLIENTES VARIOS" }))
                        }
                    }
                } else if (formValues?.comprobante === "FACTURA") {
                    setFormValues(prev => ({ ...prev, clienteId: 0, clienteNombre: "" }))
                    setSelectedClient(null);
                }
            }
        }
    }, [formValues.comprobante, receiptNoteId, tiposOperacion]);

    let comprobantesGenerar = isQuotationRoute
        ? tiposCotizacion
        : (tipoEmpresa === "INFORMAL" ? tiposComprobantesInformales : tipoEmpresa === "FORMAL" ? tiposComprobanteFormales : tiposComprobanteFormales.concat(tiposComprobantesInformales))

    if (soloNotasPedido && !isQuotationRoute) {
        comprobantesGenerar = comprobantesGenerar.filter((t: any) => t.id === "NP");
        if (comprobantesGenerar.length === 0) comprobantesGenerar = [{ id: "NP", value: "NOTA DE PEDIDO" }];
    }

    useEffect(() => {
        if (!formValues.currencyCode) setFormValues({ ...formValues, currencyCode: "PEN" })
    }, [])

    useEffect(() => {
        if (isQuotationRoute && !hasOpenedConfigModal) {
            setIsQuotationConfigModalOpen(true);
            setHasOpenedConfigModal(true);
        }
    }, [isQuotationRoute, hasOpenedConfigModal]);

    // Product Adding logic

    // Tipo de cambio del día (venta). Se usa para convertir a soles los productos en dólares
    // al agregarlos al carrito. El comprobante siempre se emite en soles (PEN).
    const [tcVenta, setTcVenta] = useState<number | null>(null);
    // Moneda a la que el usuario intentó cambiar mientras el TC del día no estaba listo
    // (ver handleChangeQuotationCurrency más abajo).
    const pendingCurrencyRef = useRef<string | null>(null);
    useEffect(() => {
        tipoCambioService
            .consultar()
            .then((tc) => setTcVenta(Number(tc?.venta) || null))
            .catch(() => setTcVenta(null));
    }, []);

    // La regla de escalas vive en mayoristaMezcla.ts: el carrito, la mezcla y
    // el modal de edición tienen que calcular exactamente lo mismo.
    const getApplicablePrice = (item: any, qty: number): number =>
        precioPorCantidad(Number(item.precioBase ?? item.precioUnitario ?? 0), item.preciosMayorista, qty);

    const calculateLineItem = (item: any, newQuantity: number) => {
        const price = getApplicablePrice(item, newQuantity);
        const subtotal = price * newQuantity;
        return {
            cantidad: newQuantity,
            cantidadOriginal: newQuantity,
            precioUnitario: price,
            total: subtotal.toFixed(2),
            sale: (subtotal / 1.18).toFixed(2),
            igv: (subtotal - subtotal / 1.18).toFixed(2),
            // Cambiar la cantidad vuelve a poner el precio que toca: un precio
            // escrito a mano antes ya no manda (igual que siempre).
            precioManual: false,
        };
    };

    // Precio por mayor mezclando productos (ver mayoristaMezcla.ts). Cada
    // cambio del carrito —sumar, quitar, editar, cambiar de lista— puede
    // cruzar o deshacer una escala en OTRAS líneas: en vez de tocar cada
    // camino que modifica el carrito, se recalcula acá después de cada cambio.
    // Solo actualiza las líneas cuyo precio no corresponde, así no hay bucle.
    const empresaMezcla: any = auth?.empresa;
    const configMezcla = useMemo(
        () => configMezclaDe(empresaMezcla),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [empresaMezcla?.mayoristaMezclaActivo, JSON.stringify(empresaMezcla?.mayoristaMezclaCategoriaIds ?? [])],
    );
    useEffect(() => {
        if (!configMezcla.activo) return;
        for (const c of reprecioPorMezcla(productsInvoice || [], configMezcla)) {
            updateProductInvoice(c.index, c.patch);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [productsInvoice, configMezcla]);
    const avisoMezclaCarrito = useMemo(
        () => avisoMezcla(productsInvoice || [], configMezcla),
        [productsInvoice, configMezcla],
    );
    /** Unidades mezcladas de las OTRAS líneas (para el modal de edición). */
    const cantidadMezclaSinLinea = (index: number): number =>
        configMezcla.activo && sumaALaMezcla(productsInvoice?.[index], configMezcla)
            ? cantidadEnMezcla(productsInvoice || [], configMezcla, index)
            : 0;

    const getCartQtyByProductId = (productoId: number) =>
        productsInvoice
            .filter((item: any) => Number(item?.productoId || item?.id) === productoId)
            .reduce((acc: number, item: any) => acc + Number(item?.cantidad || 0), 0);

    const mergeOrAddProductToCart = (product: any, quantityToAdd: number, unitPrice: number, origin: string) => {
        if (carritoBloqueadoPorTicket()) return;
        const existingIndex = productsInvoice.findIndex((p: any) => Number(p?.productoId || p?.id) === Number(product.id));

        if (existingIndex >= 0) {
            const currentItem = productsInvoice[existingIndex];
            const currentQty = Number(currentItem?.cantidad || 0);
            const newQty = currentQty + quantityToAdd;
            // El precio que llega es del catálogo: a la escala de la línea (× 1.18
            // si ya entró con IGV sumado; si no, igual).
            const unitPriceLinea = precioALinea(unitPrice, currentItem);
            const weightedUnitPrice = Number((((Number(currentItem?.precioUnitario || 0) * currentQty) + (unitPriceLinea * quantityToAdd)) / newQty).toFixed(6));
            const subtotal = weightedUnitPrice * newQty;

            updateProductInvoice(existingIndex, {
                cantidad: newQty,
                cantidadOriginal: newQty,
                precioUnitario: weightedUnitPrice,
                precioBase: weightedUnitPrice,
                preciosMayorista: [],
                precioOrigen: origin,
                total: subtotal.toFixed(2),
                sale: (subtotal / 1.18).toFixed(2),
                igv: (subtotal - subtotal / 1.18).toFixed(2),
            });
            return;
        }

        addProductsInvoice({
            ...product,
            productoId: product.id,
            precioBase: unitPrice,
            precioUnitario: unitPrice,
            precioOrigen: origin,
            preciosMayorista: [],
            cantidadInicial: quantityToAdd,
            unidadMedida: product?.unidadMedida?.nombre || product?.unidadMedida || 'NIU',
        });
    };

    const distribuirPrecioCombo = (combo: any) => {
        const comboItems = Array.isArray(combo?.items) ? combo.items : [];
        const totalCombo = Number(combo?.precioCombo || 0);
        const totalBase = comboItems.reduce((sum: number, item: any) => {
            const base = Number(item?.producto?.precioUnitario || 0);
            const qty = Number(item?.cantidad || 0);
            return sum + (base * qty);
        }, 0);

        let acumulado = 0;
        return comboItems.map((item: any, index: number) => {
            const qty = Number(item?.cantidad || 0);
            const producto = item?.producto;
            const valorBaseLinea = Number(producto?.precioUnitario || 0) * qty;

            let targetLineTotal = 0;
            if (index === comboItems.length - 1) {
                targetLineTotal = Number((totalCombo - acumulado).toFixed(2));
            } else if (totalBase > 0) {
                targetLineTotal = Number(((valorBaseLinea / totalBase) * totalCombo).toFixed(2));
                acumulado += targetLineTotal;
            } else {
                targetLineTotal = Number((totalCombo / Math.max(comboItems.length, 1)).toFixed(2));
                acumulado += targetLineTotal;
            }

            const unitPrice = qty > 0 ? Number((targetLineTotal / qty).toFixed(6)) : 0;
            return { producto, qty, unitPrice };
        });
    };

    const handleComboClick = (combo: any) => {
        if (!combo?.items?.length) {
            return useAlertStore.getState().alert("El kit no tiene productos configurados", "warning");
        }

        for (const comboItem of combo.items) {
            const producto = comboItem?.producto;
            const qtyRequerida = Number(comboItem?.cantidad || 0);
            if (!producto || qtyRequerida <= 0) {
                return useAlertStore.getState().alert("El kit tiene productos inválidos", "warning");
            }

            const qtyActualEnCarrito = getCartQtyByProductId(Number(producto.id));
            const stockDisponible = Number(producto?.stock || 0);
            // Los servicios no tienen stock: solo se valida stock para productos físicos.
            if (!permitirVentaSinStock && !esServicioTecnico(producto) && qtyActualEnCarrito + qtyRequerida > stockDisponible) {
                return useAlertStore.getState().alert(
                    `Stock insuficiente para ${String(producto.descripcion || "producto").toUpperCase()} al agregar el kit` +
                        (preventaActiva ? `. ${MENSAJE_KIT_SIN_PREVENTA}` : ''),
                    "warning",
                );
            }
        }

        const lineasDistribuidas = distribuirPrecioCombo(combo);
        lineasDistribuidas.forEach((linea: any) => {
            mergeOrAddProductToCart(
                linea.producto,
                Number(linea.qty),
                Number(linea.unitPrice),
                `KIT:${String(combo?.nombre || "").toUpperCase()}`,
            );
        });

        useAlertStore.getState().alert(`Kit "${String(combo?.nombre || "").toUpperCase()}" agregado al comprobante`, "success");
    };

    const handleProductClick = (product: any) => {
        // Escanear un producto que ya está en el carrito no pasa por
        // addProductsInvoice: suma +1 con updateProductInvoice. Así pasó en
        // DEMENVER (2 adornos → 11 con el comprobante emitido en pantalla).
        if (carritoBloqueadoPorTicket()) return;
        // ── Variantes (talla/color) ───────────────────────────────────────────
        // Si el producto tiene variantes activas y aún no se eligió una, abrir el
        // selector. Al elegir, handleSelectVariante re-inyecta la variante (que es
        // un producto real) por este mismo flujo, reutilizando toda la lógica.
        if (
            !product?.__esVariante &&
            Array.isArray(product?.variantes) &&
            product.variantes.some(
                (v: any) => String(v?.estado || 'ACTIVO').toUpperCase() === 'ACTIVO',
            )
        ) {
            setVarianteModalProduct(product);
            return;
        }

        const esServicio = esServicioTecnico(product);
        // Farmacia: el stock siempre viene de lotes activos (FEFO/trazabilidad)
        if (!esServicio && usaLotesFarmacia) {
            const loteFefo = product?.loteFefo;
            if (!loteFefo) {
                if (product?.tieneLotesVencidos) {
                    return useAlertStore.getState().alert(
                        `${String(product?.descripcion || 'Este producto').toUpperCase()} solo tiene lotes VENCIDOS. No se puede vender medicación vencida — registra un lote vigente en Kardex.`,
                        "error",
                    );
                }
                return useAlertStore.getState().alert("Este producto no tiene lotes registrados. Ingresa un lote en Kardex antes de vender.", "warning");
            }
            if (loteFefo.diasAlVencimiento !== null && loteFefo.diasAlVencimiento < 0) {
                return useAlertStore.getState().alert(`El lote ${loteFefo.loteNumero} está vencido`, "error");
            }
        }

        // Fraccionamiento
        const factorConversion = Number(product?.factorConversion ?? 1);
        const tieneFraccionamiento = isFarmaciaRetail && factorConversion > 1;
        const modoActual = tieneFraccionamiento
            ? (modoFraccionPorProducto[product.id] ?? 'CAJA')
            : 'CAJA';
        const vendePorUnidad = tieneFraccionamiento && modoActual === 'UNIDAD';

        const fraccionExtra = tieneFraccionamiento
            ? {
                unidadSeleccionada: modoActual,
                unidadVentaNombre: vendePorUnidad
                    ? (product?.unidadVenta || 'UNIDAD')
                    : (product?.unidadCompra || product?.unidadMedida?.nombre || 'UNIDAD'),
                factorConversion,
            }
            : {};
        const unidadMedidaNombre = (fraccionExtra as any).unidadVentaNombre ?? (product?.unidadMedida?.nombre ?? product?.unidadCodigo);

        // ── Multi-lote FEFO: una línea de carrito por lote ─────────────────────
        // Cuando usarPrecioLoteFefo está activo y el producto tiene lotes con costoUnitario,
        // cada lote genera su propia línea en el comprobante con su precio real.
        if (!esServicio && usarPrecioLoteFefo && (product?.lotesDisponibles?.length ?? 0) > 0) {
            type LoteDisponible = { loteId: number; loteNumero: string; stockActual: number; costoUnitario: number | null; fechaVencimiento: string };
            const lotesActivos = [...(product.lotesDisponibles as LoteDisponible[])]
                .filter((l) => l.stockActual > 0)
                .sort((a, b) => new Date(a.fechaVencimiento).getTime() - new Date(b.fechaVencimiento).getTime());

            if (!lotesActivos.length) {
                return useAlertStore.getState().alert("Sin stock en lotes activos", "warning");
            }

            for (const lote of lotesActivos) {
                const existingLoteIdx = productsInvoice.findIndex(
                    (p: any) => Number(p?.productoId || p?.id) === product.id && p.loteId === lote.loteId,
                );

                if (existingLoteIdx >= 0) {
                    const currentItem = productsInvoice[existingLoteIdx];
                    const currentQty = Number(currentItem.cantidad);
                    if (currentQty < lote.stockActual) {
                        updateProductInvoice(existingLoteIdx, calculateLineItem(currentItem, currentQty + 1));
                        return;
                    }
                    continue; // este lote está lleno, intentar el siguiente
                }

                // Nueva línea para este lote
                const costoBase = lote.costoUnitario ?? Number(product?.precioUnitario ?? 0);
                const lotPrice = vendePorUnidad ? costoBase / factorConversion : costoBase;
                addProductsInvoice({
                    ...product,
                    descripcion: `${String(product.descripcion || '')} [${lote.loteNumero}]`,
                    precioBase: lotPrice,
                    precioUnitario: lotPrice,
                    precioOrigen: 'FEFO',
                    stock: lote.stockActual,
                    unidadMedida: unidadMedidaNombre,
                    lotesDisponibles: product?.lotesDisponibles ?? [],
                    loteId: lote.loteId,
                    loteNumero: lote.loteNumero,
                    pendienteReceta: habilitaRecetaMedica && (product.requiereReceta || product.controlado),
                    requiereReceta: product.requiereReceta ?? false,
                    controlado: product.controlado ?? false,
                    refrigerado: product.refrigerado ?? false,
                    ...fraccionExtra,
                });
                return;
            }

            return useAlertStore.getState().alert("Stock insuficiente en todos los lotes activos", "warning");
        }
        // ── Fin multi-lote ──────────────────────────────────────────────────────

        // Moneda del producto vs. moneda del documento.
        // Solo convertimos un producto en USD a soles cuando el documento NO es en dólares
        // (facturación, o cotización en soles). Si la cotización es en dólares, el producto
        // en USD conserva su precio original ($472 sigue siendo $472, sin multiplicar por TC).
        const esUSD = String(product?.moneda || 'PEN').toUpperCase() === 'USD';
        const docEnDolares = String(quotationCurrency).toUpperCase() === 'USD';
        const convertirUSD = esUSD && !docEnDolares;
        const tc = convertirUSD ? Number(tcVenta) : 1;
        if (convertirUSD && (!Number.isFinite(tc) || tc <= 0)) {
            // Aún no cargó el tipo de cambio: lo pedimos y avisamos que reintente.
            tipoCambioService
                .consultar()
                .then((r) => setTcVenta(Number(r?.venta) || null))
                .catch(() => setTcVenta(null));
            return useAlertStore.getState().alert(
                "Obteniendo el tipo de cambio del día para el producto en dólares. Intenta agregarlo de nuevo en un momento.",
                "warning",
            );
        }
        const preciosMayoristaConv = convertirUSD && Array.isArray(product?.preciosMayorista)
            ? product.preciosMayorista.map((r: any) => ({
                ...r,
                precio: Number(r?.precio ?? 0) * tc,
            }))
            : product?.preciosMayorista;

        const precioDesdeLoteFefo = Number(product?.loteFefoCostoUnitario ?? 0);
        const precioBaseProducto = Number(product?.precioUnitario ?? 0) * tc;
        const precioBaseCaja = usarPrecioLoteFefo && precioDesdeLoteFefo > 0
            ? precioDesdeLoteFefo
            : precioBaseProducto;
        const precioBaseSeleccionado = vendePorUnidad ? precioBaseCaja / factorConversion : precioBaseCaja;
        const origenPrecio = vendePorUnidad ? "UNIDAD" : usarPrecioLoteFefo && precioDesdeLoteFefo > 0 ? "FEFO" : "LISTA";
        // Código de PAQUETE escaneado (ej. six-pack): vende/descuenta N unidades del
        // mismo producto de una sola pasada, en vez de 1 (ver ProductoCodigoBarras.unidadesPorPaquete).
        const unidadesPorPaquete = Math.max(1, Number(product?.unidadesPorPaquete ?? 1) || 1);
        // Precio TOTAL propio del paquete (los packs suelen ser más baratos que
        // unidades × precio unitario). Se reparte como precio unitario de la línea
        // para que cantidad × precio = precio del paquete. Las líneas de paquete
        // van SEPARADAS de las unidades sueltas (precios distintos).
        const esPaqueteConPrecio =
            unidadesPorPaquete > 1 && Number(product?.precioPaquete) > 0;
        const precioUnitarioPaquete = esPaqueteConPrecio
            ? (Number(product.precioPaquete) / unidadesPorPaquete) * tc
            : null;
        // Nombre propio del paquete (si se configuró): reemplaza la descripción
        // de la línea para que el comprobante diga "SIX PACK ..." en vez del
        // nombre del producto suelto.
        const aliasPaquete =
            unidadesPorPaquete > 1 && String(product?.aliasPaquete || '').trim()
                ? String(product.aliasPaquete).trim()
                : null;
        // Imagen propia del paquete: la línea del carrito muestra la foto del
        // pack (ej. six-pack) en vez de la del producto suelto.
        const imagenPaquete =
            unidadesPorPaquete > 1 && String(product?.imagenPaquete || '').trim()
                ? String(product.imagenPaquete).trim()
                : null;
        // Paquete con precio propio y unidades sueltas del mismo producto se
        // manejan como líneas distintas (precios distintos): cada escaneo se
        // fusiona solo con líneas de su mismo tipo. Dos tamaños de paquete
        // distintos del mismo producto (ej. x50 a S/8 y x100 a S/15) tampoco
        // deben fusionarse entre sí: si compartieran línea, el precio unitario
        // fijo del primer paquete agregado se aplicaría a TODA la cantidad
        // combinada (ej. 150 und al precio del x100 = S/22.50 en vez de los
        // S/23 reales = 1 caja x100 + 1 caja x50).
        const existingIndex = productsInvoice.findIndex(
            (p: any) =>
                p.id === product.id &&
                Boolean(p.esPaquete) === esPaqueteConPrecio &&
                (!esPaqueteConPrecio || (Number(p.unidadesPorPaquete) || 1) === unidadesPorPaquete),
        );

        const farmaciaExtra = usaLotesFarmacia && product?.loteFefo
            ? {
                loteId: product.loteFefo.loteId,
                loteNumero: product.loteFefo.loteNumero,
                pendienteReceta: habilitaRecetaMedica && (product.requiereReceta || product.controlado),
                requiereReceta: product.requiereReceta ?? false,
                controlado: product.controlado ?? false,
                refrigerado: product.refrigerado ?? false,
            }
            : {};

        if (existingIndex >= 0) {
            const currentItem = productsInvoice[existingIndex];
            const newQty = Number(currentItem.cantidad) + unidadesPorPaquete;
            const stockDisponible = usaLotesFarmacia
                ? (product?.loteFefo?.stockDisponibleVenta ?? 0)
                : preventaActiva ? libreParaVender(product) : product.stock;
            if (!esServicio && stockDisponible < newQty) {
                if (!sinLimiteStock) {
                    return useAlertStore.getState().alert(`Solo hay ${stockDisponible} disponibles de ${String(product.descripcion || 'este producto').toUpperCase()}`, "warning");
                }
                // Preventa: no se bloquea, la línea queda marcada y se avisa.
                if (!permitirVentaSinStock && preventaActiva) useAlertStore.getState().alert(avisoPreventa(product.descripcion, stockDisponible, newQty), "warning");
                // Sobreventa activa: se permite, pero SIEMPRE con advertencia visible.
                else useAlertStore.getState().alert(`Ojo: estás vendiendo por encima del stock (${stockDisponible} disponibles de ${String(product.descripcion || 'este producto').toUpperCase()})`, "warning");
            }
            updateProductInvoice(existingIndex, calculateLineItem(currentItem, newQty));
        } else {
            const stockDisponible = usaLotesFarmacia
                ? (product?.loteFefo?.stockDisponibleVenta ?? 0)
                : preventaActiva ? libreParaVender(product) : product.stock;
            if (!esServicio && stockDisponible < unidadesPorPaquete) {
                if (!sinLimiteStock) {
                    return useAlertStore.getState().alert(`Solo hay ${stockDisponible} disponibles de ${String(product.descripcion || 'este producto').toUpperCase()}`, "warning");
                }
                // Preventa: no se bloquea, la línea queda marcada y se avisa.
                if (!permitirVentaSinStock && preventaActiva) useAlertStore.getState().alert(avisoPreventa(product.descripcion, stockDisponible, unidadesPorPaquete), "warning");
                // Sobreventa activa: se permite, pero SIEMPRE con advertencia visible.
                else useAlertStore.getState().alert(`Ojo: estás vendiendo por encima del stock (${stockDisponible} disponibles de ${String(product.descripcion || 'este producto').toUpperCase()})`, "warning");
            }
            // Paquete con precio propio: el precio unitario de la línea es
            // precioPaquete / unidades (cantidad × precio = precio del paquete),
            // sin pasar por precios mayoristas.
            const base = precioUnitarioPaquete ?? precioBaseSeleccionado;
            addProductsInvoice({
                ...product,
                // Precio ya convertido a soles (si era USD). El carrito trabaja en soles.
                moneda: 'PEN',
                preciosMayorista: preciosMayoristaConv,
                precioBase: base,
                precioUnitario:
                    precioUnitarioPaquete ??
                    getApplicablePrice({ precioBase: base, preciosMayorista: preciosMayoristaConv }, 1),
                precioOrigen: esPaqueteConPrecio ? 'PAQUETE' : origenPrecio,
                unidadMedida: unidadMedidaNombre,
                // Trazabilidad del precio original en dólares. tipoCambio = 1 cuando el
                // producto se agrega a una cotización en dólares (no se convirtió); = TC del
                // día cuando se convirtió a soles. Permite reconvertir al cambiar de moneda.
                ...(esUSD ? { monedaOriginal: 'USD', precioOriginalUSD: Number(product?.precioUnitario ?? 0), tipoCambio: tc } : {}),
                ...farmaciaExtra,
                ...fraccionExtra,
                // Código de paquete escaneado (ej. six-pack): agrega directo con la cantidad
                // de unidades que representa (ver unidadesPorPaquete arriba).
                cantidadInicial: unidadesPorPaquete,
                ...(esPaqueteConPrecio ? { esPaquete: true } : {}),
                ...(aliasPaquete ? { descripcion: aliasPaquete } : {}),
                ...(imagenPaquete ? { imagenUrl: imagenPaquete } : {}),
            });
        }
    }

    // Se elige una variante en el modal: se fusiona con el padre (unidad, categoría,
    // afectación vienen del padre; id, código, precio, stock, moneda de la variante)
    // y se re-inyecta al flujo normal de agregar producto.
    const handleSelectVariante = (padre: any, variante: any) => {
        setVarianteModalProduct(null);
        const valores = variante?.valoresAtributos && typeof variante.valoresAtributos === 'object'
            ? Object.values(variante.valoresAtributos).filter(Boolean).join(' / ')
            : '';
        handleProductClick({
            ...padre,
            ...variante,
            id: variante.id,
            codigo: variante.codigo ?? padre.codigo,
            descripcion: `${padre.descripcion}${valores ? ' - ' + valores : ''}`,
            variantes: undefined,
            __esVariante: true,
        });
    };

    const handleAddFreeQuoteItem = () => {
        const descripcion = cleanText(freeQuoteItem.descripcion);
        const cantidad = Number(freeQuoteItem.cantidad);
        const precioUnitario = Number(freeQuoteItem.precioUnitario);

        if (!descripcion) {
            return useAlertStore.getState().alert("Describe el producto o servicio a cotizar", "warning");
        }
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return useAlertStore.getState().alert("La cantidad debe ser mayor a cero", "warning");
        }
        if (!Number.isFinite(precioUnitario) || precioUnitario < 0) {
            return useAlertStore.getState().alert("El precio debe ser válido", "warning");
        }

        addProductsInvoice({
            productoId: null,
            id: null,
            descripcion,
            cantidadInicial: cantidad,
            precioUnitario,
            precioBase: precioUnitario,
            descuento: 0,
            stock: 999999,
            unidadMedida: freeQuoteItem.tipo === 'SERVICIO' ? 'SERVICIO' : 'UNIDAD',
            unidadMedidaNombre: freeQuoteItem.tipo === 'SERVICIO' ? 'SERVICIO' : 'UNIDAD',
            unidadMedidaCodigo: freeQuoteItem.tipo === 'SERVICIO' ? 'ZZ' : 'NIU',
            tipoAfectacionIGV: freeQuoteItem.afectacion || '10',
            afectacionNombre: NOMBRE_AFECTACION[freeQuoteItem.afectacion] || 'Gravado – Operación Onerosa',
            estado: 'ACTIVO',
            esItemLibre: true,
            ...detalleAdicionalParaPayload(freeQuoteItem.detalleAdicional),
            // requiereSerie habilita el campo de series del carrito también para ítem
            // libre (producto externo). Solo aplica a productos, no a servicios.
            atributosTecnicos: {
                tipoProducto: freeQuoteItem.tipo,
                requiereSerie: freeQuoteItem.tipo === 'PRODUCTO' && freeQuoteItem.requiereSerie === true,
            },
        } as any);

        setFreeQuoteItem(crearEstadoItemLibre(auth?.empresa as any));
    };

    // Farmacia: confirmar datos de receta para un ítem del carrito
    const handleConfirmarReceta = (itemIndex: number, datos: IDatosReceta) => {
        const item = productsInvoice[itemIndex];
        if (!item) return;
        updateProductInvoice(itemIndex, { ...item, pendienteReceta: false, datosReceta: datos });
        setIsRecetaModalOpen(false);
        setRecetaModalItemIndex(null);
    };

    const handleAbrirRecetaModal = (itemIndex: number) => {
        setRecetaModalItemIndex(itemIndex);
        setIsRecetaModalOpen(true);
    };

    const handleBarcodeScan = async (codigo: string) => {
        const trimmed = codigo.trim();
        if (!trimmed) return;
        if (carritoBloqueadoPorTicket()) {
            setBarcodeInput('');
            return;
        }
        
        setBarcodeLoading(true);
        setBarcodeError(false);
        
        try {
            // incluirCombos: si el código es la etiqueta de un combo / pack, viene el combo.
            const queryParams = `?incluirCombos=1${sedeActiva?.id ? `&sedeId=${sedeActiva.id}` : ''}`;
            const resp: any = await get(`productos/barcode/${encodeURIComponent(trimmed)}${queryParams}`);
            const producto = resp?.data ?? resp;
            if (producto?.esCombo && producto?.combo?.id) {
                // Etiqueta de un combo / pack: entra igual que al tocarlo en el
                // catálogo (mismo precio, mismo control de stock, mismo descuento de
                // cada producto al emitir). Se prefiere el combo ya cargado en el POS.
                const cargado = (combos || []).find((c: any) => Number(c?.id) === Number(producto.combo.id));
                handleComboClick(cargado ?? producto.combo);
                setBarcodeInput('');
            } else if (producto?.multipleMatches) {
                // Prefijo (4+) coincide con varios productos: no se agrega ninguno para
                // no facturar el equivocado; se pide precisar más caracteres.
                useAlertStore.getState().alert(
                    `Hay ${producto.count} productos cuyo código empieza con "${trimmed}". Escribe más caracteres para identificarlo.`,
                    'warning',
                );
                setBarcodeInput('');
                setBarcodeError(true);
                setTimeout(() => setBarcodeError(false), 2000);
            } else if (producto?.id && producto?.disponibleEnSede === false) {
                // Existe en la empresa pero NO está asignado a esta sede: no se
                // vende desde aquí (catálogo por sede). Se asigna desde Inventario.
                useAlertStore.getState().alert(
                    `"${producto.descripcion}" no está asignado a ${sedeActiva?.nombre ?? 'esta sede'}. Asígnalo desde Inventario → Asignar a sede para venderlo aquí.`,
                    'warning',
                );
                setBarcodeInput('');
                setBarcodeError(true);
                setTimeout(() => setBarcodeError(false), 2000);
            } else if (producto?.id) {
                handleProductClick(producto);
                setBarcodeInput('');
            } else {
                handleBarcodeNotFound(trimmed);
            }
        } catch (error: any) {
            console.error('Error scanning barcode:', error);
            handleBarcodeNotFound(trimmed);
        } finally {
            setBarcodeLoading(false);
            setTimeout(() => barcodeRef.current?.focus(), 50);
        }
    };

    const handleBarcodeNotFound = (barcode: string) => {
        setBarcodeError(true);
        setBarcodeInput('');
        
        // Alerta con opción de creación rápida
        useAlertStore.getState().alert(
            `Código ${barcode} no encontrado. ¿Deseas crear el producto?`, 
            'warning'
        );
        
        // Pre-configurar el formulario de producto con el código escaneado
        setFormValuesProduct({
            ...initialFormProduct,
            codigoBarras: barcode,
            // Intentar generar un código correlativo para el SKU
            codigo: "" 
        });

        // Opcional: Podríamos abrir el modal automáticamente después de un delay
        // o dejar que el usuario haga clic en el botón de "Producto"
        // Por ahora, lo dejaremos listo en el formValuesProduct.
        
        setTimeout(() => setBarcodeError(false), 2000);
    };

    const handleSelectWholesaleTier = (index: number, tier: { cantidadMinima: number; precio: number } | null) => {
        const item = productsInvoice[index];
        const qty = Number(item.cantidad);
        const price = tier ? Number(tier.precio) : Number(item.precioBase ?? item.precioUnitario);
        const subtotal = price * qty;
        updateProductInvoice(index, {
            precioUnitario: price,
            total: subtotal.toFixed(2),
            sale: (subtotal / 1.18).toFixed(2),
            igv: (subtotal - subtotal / 1.18).toFixed(2),
            _tierOverride: tier ? tier.cantidadMinima : null,
        });
    };

    const handleSaveEdit = (newItem: any) => {
        if (editingIndex === -1) return;
        const qty = Number(newItem.cantidad);
        const price = Number(newItem.precioUnitario);
        const subtotal = price * qty;
        const descuento = Number(newItem.descuento || 0);
        const totalConDescuento = subtotal * (1 - descuento / 100);

        updateProductInvoice(editingIndex, {
            ...newItem,
            precioUnitario: price,
            total: totalConDescuento.toFixed(2),
            sale: (totalConDescuento / 1.18).toFixed(2),
            igv: (totalConDescuento - totalConDescuento / 1.18).toFixed(2)
        });
        setEditingIndex(-1);
    };

    // Si cambian el tipo de documento después de elegir una fecha, el plazo
    // puede achicarse —una nota de venta admite 5 días y la factura 3—. La fecha
    // vieja quedaría fuera del plazo de SUNAT sin que nadie lo note, así que
    // vuelve a hoy: se ve en pantalla y obliga a elegirla de nuevo, en vez de
    // emitir un comprobante fuera de plazo en silencio.
    useEffect(() => {
        if (fechaFueraDePlazo(fechaEmisionManual, (formValues as any)?.tipoDoc)) {
            fechaElegidaAManoRef.current = false;
            setFechaEmisionManual(todayStr);
        }
    }, [(formValues as any)?.tipoDoc]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleSaveRetencion = (data: any) => {
        // `manual` evita que el recálculo automático pise lo que el usuario puso.
        setRetencionData({ ...data, manual: true });
        const formaPagoUpper = data.formaPago?.toUpperCase() || 'CONTADO';
        setFormValues(prev => ({
            ...prev,
            medioPago: formaPagoUpper,
            cuotas: data.cuotas ? data.cuotas.map((c: any) => ({
                monto: c.monto,
                fechaVencimiento: c.fechaVencimiento
            })) : []
        }));
    };

    const handleSaveDetraccion = (data: DetraccionData) => {
        setTipoDetraccionId(data.tipoDetraccionId);
        setMedioPagoDetraccionId(data.medioPagoDetraccionId);
        setCuentaBancoNacion(data.cuentaBancoNacion);
        setPorcentajeDetraccion(data.porcentajeDetraccion);
        setMontoDetraccion(data.montoDetraccion);
        setCuotas(data.cuotas || []);
        if (data.formaPago) {
            setFormValues(prev => ({ ...prev, medioPago: data.formaPago || 'Contado' }));
        }
    };

    // Autocompleta Términos/Observaciones con los predeterminados de la empresa al
    // iniciar una cotización NUEVA (no en edición y solo si el campo está vacío).
    // Depende de los VALORES del default (no de un latch de una-sola-vez) para que,
    // si auth.empresa llega primero cacheada sin el default y luego el refresh en
    // background (me()) lo trae, el prefill se aplique igual. Un ref por campo evita
    // volver a escribir si el usuario ya lo dejó vacío a propósito en este montaje.
    const termsPrefilledRef = useRef(false);
    const obsPrefilledRef = useRef(false);
    useEffect(() => {
        if (!isQuotationRoute || isEditMode) return;
        const emp: any = auth?.empresa;
        if (!emp) return;
        if (emp.cotizTerminosDefault && !quotationTerms && !termsPrefilledRef.current) {
            setQuotationTerms(emp.cotizTerminosDefault);
            termsPrefilledRef.current = true;
        }
        if (emp.cotizObservacionesDefault && !formValues.observaciones && !obsPrefilledRef.current) {
            setFormValues(prev => ({ ...prev, observaciones: emp.cotizObservacionesDefault }));
            obsPrefilledRef.current = true;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [auth?.empresa?.cotizTerminosDefault, auth?.empresa?.cotizObservacionesDefault, isQuotationRoute, isEditMode]);

    // Observaciones de la venta con autoguardado (por empresa, en el navegador): al
    // abrir una venta nueva se propone lo último que el usuario escribió, y cada
    // edición suya en el campo se recuerda para la siguiente. Solo se guarda lo que
    // tipea el usuario: los textos que agrega el sistema (guía relacionada, pedido
    // de tienda, conversión de cotización) no se recuerdan. La cotización tiene su
    // propio predeterminado (cotizObservacionesDefault) y no entra acá.
    const empresaIdObs = auth?.empresa?.id;
    // Texto por defecto de la empresa (Perfil → Configuración): aplica en todas
    // las cajas y sedes cuando el navegador no tiene uno propio recordado.
    const obsVentaDefaultEmpresa = String((auth as any)?.empresa?.ventaObservacionesDefault || '').trim();
    const obsVentaInicial = () => leerObservacionesRecordadas(empresaIdObs) || obsVentaDefaultEmpresa;
    const obsVentaPrefilledRef = useRef(false);
    useEffect(() => {
        if (isQuotationRoute || isEditMode || !empresaIdObs || obsVentaPrefilledRef.current) return;
        obsVentaPrefilledRef.current = true;
        if (formValues.observaciones) return;
        const recordadas = obsVentaInicial();
        if (recordadas) setFormValues(prev => ({ ...prev, observaciones: recordadas }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isQuotationRoute, isEditMode, empresaIdObs]);
    const recuerdaObservaciones = !isQuotationRoute && !isEditMode;
    // Recordar es OPT-IN: antes cualquier observación escrita se autoguardaba y
    // reaparecía en todas las ventas siguientes ("LICENCIA 1 AÑO" salía en
    // tickets de otros clientes sin que nadie lo pidiera). Ahora solo se recuerda
    // si el usuario marca la casilla; arranca marcada cuando la venta se abrió
    // con un texto ya recordado en este navegador.
    const [recordarObservaciones, setRecordarObservacionesState] = useState<boolean>(
        () => Boolean(leerObservacionesRecordadas(empresaIdObs)),
    );
    const setObservacionesVenta = (texto: string) => {
        setFormValues(prev => ({ ...prev, observaciones: texto }));
        if (recuerdaObservaciones && recordarObservaciones) guardarObservacionesRecordadas(empresaIdObs, texto);
    };
    const setRecordarObservaciones = (activo: boolean) => {
        setRecordarObservacionesState(activo);
        if (!recuerdaObservaciones) return;
        // Al marcar se guarda lo que hay escrito; al desmarcar deja de proponerse
        // (el texto actual se queda solo en esta venta).
        guardarObservacionesRecordadas(empresaIdObs, activo ? String(formValues?.observaciones ?? '') : '');
    };
    const limpiarObservacionesVenta = () => {
        setFormValues(prev => ({ ...prev, observaciones: '' }));
        if (recuerdaObservaciones) guardarObservacionesRecordadas(empresaIdObs, '');
    };

    const handleSaveQuotationConfig = (config: QuotationConfig) => {
        setIncludeProductImages(config.includeProductImages);
        setQuotationDiscount(config.quotationDiscount);
        setQuotationValidity(config.quotationValidity);
        setQuotationSignature(config.quotationSignature);
        setQuotationTerms(config.quotationTerms);
        setQuotationPaymentType(config.quotationPaymentType);
        setQuotationAdvance(config.quotationAdvance);
        handleChangeQuotationCurrency(config.quotationCurrency);
        setFormValues(prev => ({
            ...prev,
            observaciones: config.observaciones
        }));

        // Guardar como predeterminado de la empresa si el usuario marcó el check.
        // Se persiste a nivel empresa para autocompletar próximas cotizaciones.
        const defaultsPayload: Record<string, string> = {};
        if (config.saveTermsAsDefault) defaultsPayload.cotizTerminosDefault = config.quotationTerms || '';
        if (config.saveObsAsDefault) defaultsPayload.cotizObservacionesDefault = config.observaciones || '';
        if (Object.keys(defaultsPayload).length > 0) {
            useEmpresasStore.getState().actualizarMiEmpresa(defaultsPayload as any)
                .then(() => {
                    useAuthStore.getState().me();
                    useAlertStore.getState().alert('Guardado como predeterminado para próximas cotizaciones', 'success');
                })
                .catch(() => {
                    useAlertStore.getState().alert('No se pudo guardar el predeterminado de la cotización', 'error');
                });
        }
    };

    // Reconvierte los ítems del carrito con origen USD al cambiar la moneda de la cotización.
    // Los productos en soles no se tocan; solo los USD-origen: al pasar a dólares vuelven a su
    // precio original ($472) y al pasar a soles se multiplican por el tipo de cambio del día.
    const convertirCarritoAMoneda = (targetUSD: boolean) => {
        const tc = Number(tcVenta);
        productsInvoice.forEach((it: any, idx: number) => {
            if (String(it?.monedaOriginal || '').toUpperCase() !== 'USD') return;
            const factor = targetUSD ? 1 : (Number.isFinite(tc) && tc > 0 ? tc : Number(it.tipoCambio) || 1);
            const currentFactor = Number(it.tipoCambio) || 1;
            if (factor === currentFactor) return;
            const ratio = factor / currentFactor;
            const nuevoBase = Number(it.precioBase ?? it.precioUnitario ?? 0) * ratio;
            const nuevosMayorista = Array.isArray(it.preciosMayorista)
                ? it.preciosMayorista.map((r: any) => ({ ...r, precio: Number(r?.precio ?? 0) * ratio }))
                : it.preciosMayorista;
            const patched = { ...it, precioBase: nuevoBase, preciosMayorista: nuevosMayorista, tipoCambio: factor };
            updateProductInvoice(idx, { ...patched, ...calculateLineItem(patched, Number(it.cantidad) || 1) });
        });
    };

    const handleChangeQuotationCurrency = (next: string) => {
        const nxt = String(next).toUpperCase();
        const cur = String(quotationCurrency).toUpperCase();
        if (nxt === cur) { pendingCurrencyRef.current = null; return; }
        const targetUSD = nxt === 'USD';
        const hayUSDOrigen = productsInvoice.some(
            (it: any) => String(it?.monedaOriginal || '').toUpperCase() === 'USD',
        );
        const tc = Number(tcVenta);
        // Solo necesitamos el tipo de cambio si hay ítems USD-origen que reconvertir.
        if (hayUSDOrigen && (!Number.isFinite(tc) || tc <= 0)) {
            // El click "no hacía nada" cuando el TC del día aún no había llegado: la
            // moneda se quedaba en Soles sin avisar de forma persistente. Se guarda la
            // intención y se reintenta sola en cuanto llegue el TC.
            pendingCurrencyRef.current = nxt;
            tipoCambioService
                .consultar()
                .then((r) => setTcVenta(Number(r?.venta) || null))
                .catch(() => setTcVenta(null));
            useAlertStore.getState().alert(
                "Obteniendo el tipo de cambio del día. La moneda se aplicará automáticamente en un momento.",
                "warning",
            );
            return;
        }
        pendingCurrencyRef.current = null;
        convertirCarritoAMoneda(targetUSD);
        // Reiniciamos el descuento manual para evitar montos ambiguos entre monedas.
        setDescuentoSolesNV(0);
        setDescuentoPctNV(0);
        setQuotationCurrency(nxt);
    };

    // Reintento automático del cambio de moneda pendiente (ver comentario arriba):
    // en cuanto el tipo de cambio del día esté disponible, se aplica solo, sin que
    // el usuario tenga que volver a tocar el botón Soles/Dólares.
    useEffect(() => {
        if (!pendingCurrencyRef.current) return;
        if (!Number.isFinite(Number(tcVenta)) || Number(tcVenta) <= 0) return;
        const nxt = pendingCurrencyRef.current;
        pendingCurrencyRef.current = null;
        handleChangeQuotationCurrency(nxt);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tcVenta]);

    const handleChangeSelect = (idValue: any, value: any, name: any, id: any) => {
        const clientSelect = clients?.find((item: any) => value.split("-")[0] === item.nroDoc);
        if (clientSelect !== undefined) {
            setSelectedClient(clientSelect);
        }

        const updatedFormValues: any = {
            ...formValues,
            [name]: value,
            [id]: idValue
        };

        if (id === 'motivoId' || name === 'motivo') {
            const motivo: any = tiposOperacion.find((item: any) => Number(item.id) === Number(idValue));
            updatedFormValues.motivoId = motivo?.id;
        }

        if (name === 'comprobante') {
            setFechaVencimientoCredito('');
        }

        setFormValues(updatedFormValues);
    };

    useEffect(() => {
        if (selectedProduct !== null && selectedProduct !== undefined) {
            addProductsInvoice({
                ...selectedProduct,
                unidadMedida: selectedProduct?.unidadMedida?.nombre
            })
            setSelectProduct(null);
        }
    }, [selectedProduct]);

    const handleGetDataClient = (query: string, callback: Function) => {
        if (query.length > 2) {
            getAllClients({ search: query }, callback, true)
        }
    };

    // Búsqueda directa por documento en el POS: escribe DNI/RUC + Enter y el
    // cliente queda seteado. Si no existe en la empresa, se consulta el padrón
    // (RENIEC/SUNAT) y se crea automáticamente.
    const [clienteDocLookupLoading, setClienteDocLookupLoading] = useState(false);
    const handleClienteDocLookup = async (docRaw: string): Promise<boolean> => {
        const doc = String(docRaw || '').replace(/\D/g, '');
        if (doc.length !== 8 && doc.length !== 11) {
            useAlertStore.getState().alert('Ingresa un DNI (8 dígitos) o un RUC (11 dígitos)', 'warning');
            return false;
        }
        const tipo = doc.length === 11 ? 'RUC' : 'DNI';
        setClienteDocLookupLoading(true);
        try {
            // 1) ¿Ya está registrado en la empresa?
            const resp: any = await get(`clientes?search=${doc}&limit=5`);
            const lista = (resp as any)?.data?.clientes ?? (resp as any)?.data?.data ?? [];
            const existente = Array.isArray(lista) ? lista.find((c: any) => String(c.nroDoc) === doc) : null;
            if (existente) {
                handleClienteCreado(existente);
                useAlertStore.getState().alert(`Cliente: ${existente.nombre}`, 'success');
                return true;
            }
            // 2) Consultar padrón y crear automáticamente
            const info: any = await getClientFromDoc(doc, tipo);
            if (!info) {
                useAlertStore.getState().alert('No encontramos información para ese documento', 'warning');
                return false;
            }
            const nombre = info.nombre_completo || info.nombre_o_razon_social || '';
            if (!nombre) {
                useAlertStore.getState().alert('El padrón no devolvió el nombre; regístralo manualmente', 'warning');
                return false;
            }
            setPendingClientLookup({
                tipoDoc: tipo,
                nroDoc: doc,
                nombre,
                direccion: info.direccion || info.direccion_completa || '',
                departamento: info.departamento || '',
                provincia: info.provincia || '',
                distrito: info.distrito || '',
                ubigeo: info.ubigeo_sunat || '',
                persona: 'CLIENTE',
                estado: 'ACTIVO',
            } as any);
            setIsOpenClientLookupConfirm(true);
            return false;
        } finally {
            setClienteDocLookupLoading(false);
        }
    };

    // Alta rápida solo con celular (ventas por WhatsApp): el backend lo registra
    // como "WSP <celular>" (tipo Otro, sin documento) o devuelve el existente con
    // ese celular; el cliente queda seleccionado en la venta.
    const [crearClienteCelularLoading, setCrearClienteCelularLoading] = useState(false);
    const handleCrearClienteCelular = async (celularRaw: string): Promise<boolean> => {
        const celular = String(celularRaw || '').replace(/\D/g, '');
        if (!/^9\d{8}$/.test(celular)) {
            useAlertStore.getState().alert('Ingresa un celular válido de 9 dígitos', 'warning');
            return false;
        }
        if (crearClienteCelularLoading) return false;
        setCrearClienteCelularLoading(true);
        try {
            const payload = {
                nombre: '',
                tipoDoc: 'OTRO',
                // "0" = sin documento (igual que ModalClient).
                nroDoc: '0',
                telefono: celular,
                persona: 'CLIENTE',
                direccion: '',
                email: '',
                ubigeo: '',
                departamento: '',
                provincia: '',
                distrito: '',
            };
            const resp: any = await post('clientes', payload);
            const data = resp?.data && typeof resp.data === 'object' ? resp.data : {};
            if (!(resp?.code === 1) || !data?.id) {
                useAlertStore.getState().alert(resp?.message || 'No se pudo crear el cliente', 'error');
                return false;
            }
            const creado = {
                ...payload,
                ...data,
                nombre: data.nombre || `WSP ${celular}`,
                nroDoc: data.nroDoc ?? '0',
                tipoDoc: data.tipoDocumento?.codigo === '0' ? 'OTRO' : payload.tipoDoc,
            };
            useClientsStore.setState((state) => ({
                clients: [creado, ...(state.clients || []).filter((c: any) => c.id !== creado.id)],
            }));
            handleClienteCreado(creado);
            useAlertStore.getState().alert(`Cliente ${creado.nombre} creado`, 'success');
            return true;
        } catch (error: any) {
            const msg = error?.response?.data?.message || error?.message || 'No se pudo crear el cliente';
            useAlertStore.getState().alert(Array.isArray(msg) ? msg.join('. ') : msg, 'error');
            return false;
        } finally {
            setCrearClienteCelularLoading(false);
        }
    };

    // Al crear un cliente nuevo desde "Configurar venta", queda auto-seleccionado
    // (sin tener que buscarlo). Funciona igual para DNI o RUC.
    const openClientModal = () => {
        setFormValuesClient({ ...initialFormClient });
        setErrorsClient({ ...initialErrorsClient });
        setIsOpenModalClient(true);
    };
    // Cambiar de cliente con el envío ya cargado: lo que vino del anterior se
    // reemplaza y lo escrito a mano se conserva, avisando para que lo revisen.
    useEffect(() => {
        if (!selectedClient) return;
        const anterior = clienteDelEnvioRef.current;
        clienteDelEnvioRef.current = selectedClient;
        const mismoCliente = anterior && (anterior.id != null && selectedClient.id != null
            ? anterior.id === selectedClient.id
            : anterior.nroDoc === selectedClient.nroDoc);
        if (!anterior || mismoCliente || !envioTieneDestino(envioData)) return;
        const { envio, quedoAMano } = envioAlCambiarCliente(envioData, anterior, selectedClient);
        setEnvioData(envio);
        if (quedoAMano) {
            useAlertStore.getState().alert('Cambiaste de cliente: revisa los datos de envío. Lo que escribiste a mano se conservó.', 'warning');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedClient?.id, selectedClient?.nroDoc]);

    const handleClienteCreado = (client: any) => {
        if (!client) return;
        setSelectedClient(client);
        setFormValuesClient(client as any);
        setFormValues((prev: any) => ({
            ...prev,
            clienteId: Number(client.id) || 0,
            clienteNombre: `${client.nroDoc}-${client.nombre}`,
        }));
    };

    const handleConfirmPendingClientLookup = async () => {
        if (!pendingClientLookup || clientLookupConfirmLoading) return false;
        setClientLookupConfirmLoading(true);
        try {
            const creado: any = await addClients({
                ...pendingClientLookup,
                estado: 'ACTIVO',
            } as any);
            if (creado) {
                handleClienteCreado({ ...creado, ...pendingClientLookup });
                setPendingClientLookup(null);
                setIsOpenClientLookupConfirm(false);
                return true;
            }
            useAlertStore.getState().alert('No se pudo guardar el cliente', 'error');
            return false;
        } finally {
            setClientLookupConfirmLoading(false);
        }
    };

    const handleCancelPendingClientLookup = () => {
        setPendingClientLookup(null);
        setIsOpenClientLookupConfirm(false);
    };

    const handleDeleteProduct = (row: any) => {
        deleteProductInvoice(row);
    };

    // Borra la línea exacta por índice (evita el bug de borrar por descripción).
    const handleDeleteProductByIndex = (index: number) => {
        deleteProductInvoiceByIndex(index);
    };

    const { total, discount: productDiscount, hasDiscount } = useMemo(() => calculateTotals(productsInvoice), [productsInvoice]);
    const esInformal = tiposInformales.includes(formValues.tipoDoc);
    // Símbolo de moneda del documento (cotización, factura o boleta): US$ cuando se emite
    // en dólares (p. ej. factura de exportación); S/ en caso contrario.
    const monedaSimbolo =
        String(quotationCurrency).toUpperCase() === 'USD' ? 'US$' : 'S/';
    // Factura (01) o Boleta (03): habilita el toggle de moneda del comprobante y el envío
    // de tipoMoneda/tipoCambio en dólares (requerido para facturas de exportación).
    const esFacturaOBoleta = formValues.tipoDoc === '01' || formValues.tipoDoc === '03';
    const isDiscountGlobalApplicable = formValues.motivoId === 6;
    // Las líneas gratuitas no se cobran: se excluyen del total a pagar (el backend también
    // las excluye del importe del comprobante; aquí se refleja en el preview del POS).
    const totalGratuitas = productsInvoice.reduce(
        (s: number, p: any) => (esAfectacionGratuita(p.tipoAfectacionIGV) ? s + (parseFloat(p.total) || 0) : s),
        0,
    );
    const totalOriginal = Math.max(0, Number(total) - totalGratuitas);
    // Descuento global (%, S/ o $): aplica a todos los comprobantes (formales e informales).
    const montoDescuentoNV = descuentoModoNV === 'SOLES'
        ? Math.min(descuentoSolesNV, totalOriginal)
        : descuentoPctNV > 0
            ? parseFloat((totalOriginal * descuentoPctNV / 100).toFixed(2))
            : 0;
    const totalAdjusted = isDiscountGlobalApplicable
        ? Math.max(totalOriginal - descountGlobal, 0)
        : Math.max(totalOriginal - montoDescuentoNV, 0);
    const normalizePaymentMethod = (value?: string) => String(value ?? '').trim().toUpperCase();
    const isCashPayment = normalizePaymentMethod(paymentMethod) === 'EFECTIVO';
    const splitPaymentTotal = splitPayments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const esCreditoNV = formValues.medioPago === 'Crédito';
    // Editando una nota ya cobrada (y no a crédito): se cobra solo el saldo.
    const pagoPrevio = isEditMode && editNotaVentaId != null && !esCreditoNV && pagoPrevioEdicion
        ? pagoPrevioEdicion.monto
        : 0;
    // Efectivo simple con un monto recibido MENOR al saldo: lo que aún falta cobrar
    // (`faltanteEfectivo`). Si se cobra de menos, antes se registraba como pagada
    // completa. Para mixto, el propio panel de líneas ya muestra "Falta S/ ...".
    const sinCobrarAhora = notaTeniaSaldo && noCobrarAhora && !esCreditoNV;
    // Nota de pedido / OT al contado con adelanto (PUNTO FERRETERO 03-12): ahora
    // se cobra SOLO el adelanto; el resto queda de saldo. Antes el cobro se medía
    // contra el total: en efectivo pedía el total y el ticket salía "pagado".
    // Editando una nota ya cobrada manda el saldo (pagoPrevio), no el adelanto.
    const adelantoNotaContado = esInformal && (formValues.tipoDoc === "NP" || formValues.tipoDoc === "OT") && !esCreditoNV && pagoPrevio <= 0 && Number(adelanto) > 0
        ? Math.min(Number(adelanto), totalAdjusted)
        : 0;
    const cobro = calcularCobro({
        total: adelantoNotaContado > 0 ? adelantoNotaContado : totalAdjusted,
        pagoPrevio,
        esMixto: isMixedPayment,
        esEfectivo: isCashPayment,
        pay,
        splitTotal: splitPaymentTotal,
        sinCobrar: sinCobrarAhora,
    });
    const { montoRecibido, faltante: faltanteEfectivo, aCobrar: montoACobrar, aDevolver: montoADevolver } = cobro;
    const vueltoCalculado = cobro.vuelto;
    // Pago inicial del crédito: si es mixto, la suma de las líneas; si es simple, el campo adelanto.
    const inicialCreditoMonto = esCreditoNV
        ? (isMixedPayment ? Number(splitPaymentTotal.toFixed(2)) : Number(adelanto))
        : 0;
    const adelantoBruto = esCreditoNV
        ? inicialCreditoMonto
        : (esInformal && (formValues.tipoDoc === "NP" || formValues.tipoDoc === "OT") ? Number(adelanto) : 0);
    // El envío cobrado al cliente también va al crédito: ver montoACredito.
    const { inicial: adelantoCreditoCalculado, totalCredito } = montoACredito({
        totalProductos: totalAdjusted,
        envioActivo,
        costoEnvio: envioData.costoEnvio,
        aplicacionGuardada: envioData.aplicacionMontoCliente,
        esInformal,
        esPropio: envioData.transportista === 'PROPIOS',
        inicial: adelantoBruto,
    });
    const buildPaymentDetails = () => {
        const normalizeLine = (line: PaymentLine): PaymentLine => {
            const method = normalizePaymentMethod(line.method);
            const isTarjeta = method === 'TARJETA';
            return {
                method,
                amount: Number(line.amount || 0),
                referencia: cleanText(line.referencia) || undefined,
                cuentaBancariaId: line.cuentaBancariaId ? Number(line.cuentaBancariaId) : null,
                cuentaBancariaLabel: cleanText(line.cuentaBancariaLabel) || undefined,
                tarjetaMarca: isTarjeta ? (cleanText(line.tarjetaMarca) || undefined) : undefined,
                tarjetaTipo: isTarjeta ? (cleanText(line.tarjetaTipo) || undefined) : undefined,
                tarjetaUltimos4: isTarjeta ? (cleanText(line.tarjetaUltimos4).replace(/\D/g, '').slice(-4) || undefined) : undefined,
            };
        };

        const pagoNuevo = isMixedPayment && !sinCobrarAhora
            ? {
                mode: 'MIXTO',
                splitPayments: splitPayments
                    .map(normalizeLine)
                    .filter((line) => Number(line.amount || 0) > 0),
            }
            : {
                mode: 'SIMPLE',
                ...normalizeLine({
                    ...paymentDetail,
                    method: paymentMethod,
                    amount: montoRecibido,
                }),
            };
        if (pagoEdicion) return pagoEdicion.paymentDetails as any;
        return pagoNuevo as any;
    };

    // Pago completo de la nota editada (lo previo + lo de ahora). El backend
    // reemplaza los pagos con lo que recibe, así que se le manda todo.
    // Corrigieron el método con la edición abierta: sin esto, ACTUALIZAR volvía a
    // guardar el método viejo, porque el pago de la nota se reemplaza con lo de acá.
    const alCorregirMedioPago = (nota: any) => {
        if (!nota) return;
        const previo = pagoPrevioDeNota(nota);
        setPagoPrevioEdicion(previo.monto > 0 ? previo : null);
        if (previo.lineas.length === 1) {
            const m = previo.lineas[0].method;
            setPaymentMethod(m.charAt(0) + m.slice(1).toLowerCase());
        }
    };
    const pagoEdicion = pagoPrevio > 0 && pagoPrevioEdicion
        ? armarPagoEdicion({
            total: totalAdjusted,
            previas: pagoPrevioEdicion.lineas,
            nuevas: montoACobrar <= 0 || sinCobrarAhora
                ? []
                : isMixedPayment
                    ? splitPayments.map((l) => ({ ...l, method: normalizePaymentMethod(l.method), amount: Number(l.amount || 0) }))
                    : [{ ...paymentDetail, method: normalizePaymentMethod(paymentMethod), amount: montoRecibido }],
        })
        : null;

    // Pagos por Yape/Plin/Transferencia/Tarjeta exigen Boleta/Factura (Perfil →
    // Configuración → posExigirCpeMedioPago). Solo mira el medio que se registra
    // en este momento: en una venta a crédito, el del pago inicial (si lo hay).
    const exigeCpePorMedioPago = Boolean((auth?.empresa as any)?.posExigirCpeMedioPago);
    const esComprobanteElectronico = ['01', '03', '07', '08'].includes(String(formValues?.tipoDoc || ''));
    // Izipay, Niubiz, Mercado Pago y BBVA QR también pasan por el banco.
    const MEDIOS_BANCARIZADOS = ['YAPE', 'PLIN', 'TRANSFERENCIA', 'TARJETA', ...MEDIOS_PAGO_EXTRA.map((m) => m.codigo)];
    const mediosBancarizadosDelCobro = ((): string[] => {
        if (isQuotationRoute) return [];
        const esCredito = formValues?.medioPago === 'Crédito';
        if (esCredito && !isMixedPayment) {
            return Number(adelanto || 0) > 0 && MEDIOS_BANCARIZADOS.includes(normalizePaymentMethod(adelantoMetodo)) ? [normalizePaymentMethod(adelantoMetodo)] : [];
        }
        if (isMixedPayment) {
            return Array.from(new Set(
                (splitPayments || [])
                    .filter((l: any) => Number(l?.amount || 0) > 0)
                    .map((l: any) => normalizePaymentMethod(l?.method))
                    .filter((m: string) => MEDIOS_BANCARIZADOS.includes(m)),
            ));
        }
        const m = normalizePaymentMethod(paymentMethod);
        return MEDIOS_BANCARIZADOS.includes(m) ? [m] : [];
    })();
    // Editando una nota (NV/ticket/…) pero con Boleta o Factura elegida: al
    // guardar se actualiza la nota Y se emite el comprobante formal desde ella.
    const editaHaciaFormal = isEditMode && editNotaVentaId != null && ['01', '03'].includes(String(formValues?.tipoDoc || ''));
    const cpeRequeridoPorMedioPago = exigeCpePorMedioPago && !esComprobanteElectronico && !isEditMode && mediosBancarizadosDelCobro.length > 0;
    const cpeRequeridoMedios = mediosBancarizadosDelCobro.map((m) => etiquetaMedio(m)).join(' y ');
    const cpeRequeridoMensaje = cpeRequeridoPorMedioPago
        ? `Pago por ${cpeRequeridoMedios}: tu empresa exige emitir Boleta o Factura electrónica (no ${String(formValues?.comprobante || 'comprobante interno').toLowerCase()}). Cambia el comprobante o cobra en efectivo.`
        : '';
    // Cambia el comprobante desde el aviso sin perder el carrito ni el cobro. La
    // serie/correlativo se recalculan solos (efecto sobre formValues.comprobante).
    const cambiarComprobanteA = (tipo: 'BOLETA' | 'FACTURA') => {
        if (tipo === 'FACTURA' && selectedClient?.nroDoc?.length !== 11) {
            useAlertStore.getState().alert('Para Factura el cliente debe tener RUC (11 dígitos). Elige el cliente con RUC o emite Boleta.', 'error');
            return;
        }
        setFormValues(prev => ({ ...prev, comprobante: tipo, tipoDoc: tipo === 'BOLETA' ? '03' : '01' }));
        setFechaVencimientoCredito('');
    };

    // Factura desde la ventana de pago: se escribe el RUC ahí mismo y queda
    // lista para emitir, sin cerrar la venta (pedido DEMENVER: el cliente pide
    // boleta y a último momento cambia a factura). Busca el cliente en la
    // empresa; si no existe lo trae del padrón SUNAT y lo registra.
    const [rucFacturaLoading, setRucFacturaLoading] = useState(false);
    const facturarConRuc = async (rucRaw: string): Promise<boolean> => {
        const ruc = String(rucRaw || '').replace(/\D/g, '');
        if (ruc.length !== 11) {
            useAlertStore.getState().alert('El RUC tiene 11 dígitos', 'warning');
            return false;
        }
        if (rucFacturaLoading) return false;
        setRucFacturaLoading(true);
        try {
            const resp: any = await get(`clientes?search=${ruc}&limit=5`);
            const lista = resp?.data?.clientes ?? resp?.data?.data ?? [];
            let cliente: any = Array.isArray(lista) ? lista.find((c: any) => String(c.nroDoc) === ruc) : null;
            if (!cliente) {
                const info: any = await getClientFromDoc(ruc, 'RUC');
                const nombre = info?.nombre_o_razon_social || info?.nombre_completo || '';
                if (!nombre) {
                    useAlertStore.getState().alert('SUNAT no devolvió datos para ese RUC. Revisa el número.', 'warning');
                    return false;
                }
                const datos = {
                    tipoDoc: 'RUC',
                    nroDoc: ruc,
                    nombre,
                    direccion: info.direccion || info.direccion_completa || '',
                    departamento: info.departamento || '',
                    provincia: info.provincia || '',
                    distrito: info.distrito || '',
                    ubigeo: info.ubigeo_sunat || '',
                    persona: 'CLIENTE',
                    estado: 'ACTIVO',
                };
                const creado: any = await addClients(datos as any);
                if (!creado) {
                    useAlertStore.getState().alert('No se pudo registrar el cliente', 'error');
                    return false;
                }
                cliente = { ...creado, ...datos };
            }
            // El efecto que limpia el cliente al pasar a FACTURA respeta esta marca
            // (mismo blindaje que al cargar una guía o una nota de venta).
            fromNVComprobanteRef.current = 'FACTURA';
            setFormValues(prev => ({ ...prev, comprobante: 'FACTURA', tipoDoc: '01' }));
            setFechaVencimientoCredito('');
            handleClienteCreado(cliente);
            useAlertStore.getState().alert(`Factura para ${cliente.nombre}`, 'success');
            return true;
        } finally {
            setRucFacturaLoading(false);
        }
    };

    const validatePaymentDetails = () => {
        if (isQuotationRoute) return true;
        if (cpeRequeridoPorMedioPago) {
            useAlertStore.getState().alert(cpeRequeridoMensaje, "error");
            return false;
        }
        if (formValues.medioPago === 'Crédito') return true;
        // El N° de operación/voucher es opcional: no bloquea la emisión (se puede
        // registrar después). Solo se exige la cuenta bancaria para transferencias,
        // y solo si la empresa tiene alguna cuenta bancaria registrada — si no
        // registró ninguna (no quiere llevar ese control), no la bloqueamos: no hay
        // nada que seleccionar (el selector tampoco se muestra en ese caso).
        const tieneCuentasBancarias = ((auth?.empresa?.cuentasBancarias as any[]) || []).length > 0;
        const requiresAccount = (method?: string) => tieneCuentasBancarias && normalizePaymentMethod(method) === 'TRANSFERENCIA';
        const details = buildPaymentDetails();
        const lines: PaymentLine[] = details.mode === 'MIXTO' ? (details.splitPayments ?? []) : [details as PaymentLine];

        for (const line of lines) {
            if (Number(line.amount || 0) <= 0) continue;
            if (requiresAccount(line.method) && !line.cuentaBancariaId) {
                useAlertStore.getState().alert("Selecciona la cuenta bancaria donde ingresó la transferencia.", "error");
                return false;
            }
        }
        return true;
    };

    useEffect(() => {
        if (porcentajeDetraccion > 0 && totalAdjusted > 0) {
            setMontoDetraccion(Number((totalAdjusted * porcentajeDetraccion / 100).toFixed(2)));
        } else {
            setMontoDetraccion(0);
        }
    }, [porcentajeDetraccion, totalAdjusted]);

    const igvRate = 0.18;

    // Operación de exportación (Catálogo 51): fuerza todas las líneas a exportación
    // (afectación 40, sin IGV) para que el preview cuadre con el XML.
    const operacionActual = tiposOperacion.find((op: any) => op.id === formValues.tipoOperacionId);
    const esOperacionExportacion = esCodigoExportacion(operacionActual?.codigo);

    // "Mis precios son sin IGV": contexto con el que se escalan las líneas.
    ctxIgvRef.current = {
        activo: sumaIgvEnVenta,
        exportacion: esOperacionExportacion,
        tipoDoc: formValues.tipoDoc,
    };
    // Si cambia la operación (exportación), el documento (NC/ND) o el interruptor
    // de la venta ("Sumar IGV a mis precios"), las líneas ya cargadas pasan al
    // factor que les toca (las traídas de NV/COT no se tocan). Con la opción de la
    // empresa apagada ninguna línea tiene factor y no hay nada que hacer.
    useEffect(() => {
        if (!preciosSinIgvActivo) return;
        for (const c of lineasPorReescalar(useInvoiceStore.getState().productsInvoice || [], ctxIgvRef.current)) {
            updateProductInvoiceStore(c.index, c.linea);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preciosSinIgvActivo, sumaIgvEnVenta, esOperacionExportacion, formValues.tipoDoc]);

    let sumGravadas = 0;
    let sumExoneradas = 0;
    let sumInafectas = 0;
    let sumExportacion = 0;

    productsInvoice.forEach((p: any) => {
        // Gratuitas: no forman parte de la base gravable ni del importe a pagar.
        if (esAfectacionGratuita(p.tipoAfectacionIGV)) return;
        const lineTotal = parseFloat(p.total) || 0;
        const type = esOperacionExportacion ? '40' : String(p.tipoAfectacionIGV || '10');
        if (type.startsWith('4')) sumExportacion += lineTotal;
        else if (type.startsWith('2')) sumExoneradas += lineTotal;
        else if (type.startsWith('3')) sumInafectas += lineTotal;
        else sumGravadas += lineTotal;
    });

    const sumTotalLines = sumGravadas + sumExoneradas + sumInafectas + sumExportacion;
    const discountRatio = (sumTotalLines > 0 && totalAdjusted < sumTotalLines) 
        ? totalAdjusted / sumTotalLines 
        : 1;

    const opGravadaAdjusted = (sumGravadas * discountRatio) / (1 + igvRate);
    const igvAdjusted = (sumGravadas * discountRatio) - opGravadaAdjusted;
    const opExoneradaAdjusted = sumExoneradas * discountRatio;
    const opInafectaAdjusted = sumInafectas * discountRatio;
    const finalDiscount = isDiscountGlobalApplicable
        ? Number(productDiscount) + descountGlobal
        : Number(productDiscount) + montoDescuentoNV;

    const motivoNota = motivoPorId(creditDebitNoteTypes as any, formValues.motivoId);
    const totalDescount = productsInvoice.length > 0 && esMontoGlobalNC(motivoNota) && productsInvoice
        ?.map((d: any) => d?.precioUnitario)
        ?.reduce((sum: any, x: any) => sum + x);

    const totalInteres = productsInvoice.length > 0 && esMontoSueltoND(motivoNota) && productsInvoice
        ?.map((d: any) => d?.precioUnitario)
        ?.reduce((sum: any, x: any) => sum + x);

    const monedaLeyenda = String(quotationCurrency).toUpperCase() === 'USD' ? 'DÓLARES AMERICANOS' : 'SOLES';
    const totalInWords = numberToWords(parseFloat(totalAdjusted.toFixed(2))) + " " + monedaLeyenda;

    useEffect(() => {
        setFormValues((prev) => ({
            ...prev,
            vuelto: vueltoCalculado,
        }));
    }, [vueltoCalculado]);

    const validateForm = () => {
        const newErrors: any = {
            observaciones: formValues.motivoId === 2 ? (formValues.observaciones.trim() !== "" ? "" : "Escriba la observación") : "",
        };
        setErrors(newErrors);
        return Object.values(newErrors).every((error) => !error);
    };

    // Una sola emisión a la vez. Clic en EMITIR y luego Enter (el foco queda en
    // el botón) mandaba la misma venta dos o tres veces mientras la primera
    // seguía en camino: DEMENVER NV01-8514/8515, B0A1-1951/52/53 (31-10). Los
    // estados de React no alcanzan a bloquear porque se actualizan después.
    const emitiendoRef = useRef(false);
    const ventaPendienteRef = useRef<{ firma: string; clave: string } | null>(null);
    const addInvoiceReceipt = async () => {
        if (emitiendoRef.current) return;
        // Guardar una cotización en edición con OTRO cliente la reemplaza (SITEMIM
        // COT2-165): se pregunta si es la misma o una nueva.
        if (isEditMode && editQuotationId != null && !clienteCotConfirmadoRef.current
            && cambiaElCliente(cotizacionEnEdicion, selectedClient?.id ?? formValues?.clienteId)) {
            setConfirmarClienteCotAbierto(true);
            return;
        }
        clienteCotConfirmadoRef.current = false;
        // Editar una nota ya emitida reemplaza esa venta: lo que tenía vuelve al
        // stock y lo cobrado se descuenta del cobro nuevo. Antes de hacerlo se
        // muestra qué nota es y qué cambia; ahí también se puede pasar a venta nueva.
        if (isEditMode && editNotaVentaId != null && productsInvoice.length > 0 && !edicionConfirmadaRef.current) {
            setConfirmarEdicionAbierto(true);
            return;
        }
        edicionConfirmadaRef.current = false;
        emitiendoRef.current = true;
        try {
            return await emitirComprobante();
        } finally {
            emitiendoRef.current = false;
        }
    };

    const emitirComprobante = async () => {
        if (!validateForm()) return;
        const selectedOperacion = tiposOperacion.find(op => op.id === formValues.tipoOperacionId);
        // Operaciones de exportación (Catálogo 51: 0102/0113/0200/0201/0202…): el receptor
        // es NO domiciliado (pasaporte/otros), así que NO se exige RUC de 11 dígitos.
        if (formValues?.comprobante === "FACTURA" && selectedClient?.nroDoc?.length !== 11 && !esOperacionExportacion) {
            return useAlertStore.getState().alert("El cliente debe tener RUC (11 dígitos) para generar una factura. Para exportación a no domiciliados, elige un Tipo de operación de exportación (0102/0113/0200/0201/0202).", "error");
        }
        if ((serie === "" || correlative === "") && formValues?.comprobante === "NOTA DE CREDITO") {
            return useAlertStore.getState().alert("Serie y correlativo son obligatorios para nota de credito", "error")
        }
        if (formValues?.clienteNombre === "") {
            return useAlertStore.getState().alert("El cliente es obligatorio", "error")
        }
        if (productsInvoice.length === 0) {
            return useAlertStore.getState().alert("Debe agregar al menos un producto", "error")
        }
        if (formValues?.comprobante === "NOTA DE CREDITO" && esCorreccionCuotas(motivoNota)
            && !cuotasNota13.some((c) => Number(c.monto) > 0 && c.fechaVencimiento)) {
            return useAlertStore.getState().alert("Agrega el cronograma nuevo: al menos una cuota con monto y fecha.", "error")
        }
        if (!validatePaymentDetails()) return;

        // Farmacia/droguería: bloquear emisión si hay ítems con receta pendiente
        if (habilitaRecetaMedica) {
            const pendientes = productsInvoice.filter((p: any) => p.pendienteReceta);
            if (pendientes.length > 0) {
                return useAlertStore.getState().alert(
                    `Hay ${pendientes.length} producto(s) que requieren datos de receta médica antes de cobrar.`,
                    "error"
                );
            }
        }

        // Series y garantía: validar que cada ítem con controlSeries tenga las series ingresadas
        const itemsConSerieFaltante = productsInvoice.filter((item: any) => {
            const attrs = item?.atributosTecnicos || {};
            const control = String(attrs.controlSeries ?? attrs.requiereSerie ?? '').toLowerCase();
            const requiere = attrs.controlSeries === true || attrs.requiereSerie === true || ['true', 'si', 'sí', '1'].includes(control);
            if (!requiere) return false;
            const cantidad = Number(item.cantidad || 1);
            const series = String(item.numerosSerie || '').split(/[\n,]+/).map((s: string) => s.trim()).filter(Boolean);
            return series.length < cantidad;
        });
        if (itemsConSerieFaltante.length > 0) {
            const nombres = itemsConSerieFaltante.map((i: any) => i.descripcion).join(', ');
            return useAlertStore.getState().alert(
                `Debes ingresar los números de serie para: ${nombres}. Se requiere una serie por unidad.`,
                "error"
            );
        }

        // Fecha de emisión: usar la fecha seleccionada por el usuario (con hora Lima actual)
        const [fyear, fmonth, fday] = fechaAlEmitir(fechaEmisionManual, fechaElegidaAManoRef.current).split('-').map(Number);
        const fechaEmisionDate = new Date(fyear, fmonth - 1, fday, new Date().getHours(), new Date().getMinutes(), new Date().getSeconds());
        const fechaEmision = formatISO(fechaEmisionDate, { representation: 'complete' });

        if (esOperacionDetraccion(selectedOperacion?.codigo)) {
            if (!tipoDetraccionId || !cuentaBancoNacion || !porcentajeDetraccion || !montoDetraccion) {
                return useAlertStore.getState().alert("Para operación sujeta a detracción, DEBE configurar la detracción (Cuenta, % y Monto).", "error");
            }
            if (totalAdjusted < 700) {
                return useAlertStore.getState().alert("La detracción solo aplica para montos mayores a S/ 700.00", "error");
            }
        }

        if (retencionData) {
            if (!retencionData.montoDetraccion || retencionData.montoDetraccion <= 0) {
                return useAlertStore.getState().alert("Para operación sujeta a retención, DEBE configurar el monto de retención.", "error");
            }
        }

        if ((formValues.tipoDoc === "NP" || formValues.tipoDoc === "OT") && adelanto > totalAdjusted) {
            return useAlertStore.getState().alert("El adelanto no puede ser mayor al total", "error");
        }

        let fechaRecojoFinal = null;
        if (formValues.tipoDoc === "NP" && fechaRecojo) {
            try {
                const parsed = parse(fechaRecojo, 'dd/MM/yyyy', new Date());
                fechaRecojoFinal = formatISO(parsed, { representation: 'complete' });
            } catch (e) {
                console.error('Error parseando fechaRecojo:', e);
            }
        }

        let observacionesFinal = formValues?.observaciones || formValues?.motivo;
        if (retencionData) {
            observacionesFinal = `${observacionesFinal} | Operación sujeta a Retención del 3% del IGV`.replace(/^ \| /, '');
        }

        const effectiveMedioPago = pagoEdicion
            ? pagoEdicion.medioPago
            : isMixedPayment && !sinCobrarAhora
                ? 'MIXTO'
                : paymentMethod;
        const paymentDetails = buildPaymentDetails();
        const esPagoCredito = formValues.medioPago === 'Crédito';
        const esDocumentoInformal = esInformal;
        // Efectivo con un monto recibido menor a lo que se cobra: no se registra
        // como pagado completo. Si el cliente no va a pagar todo, debe ir por
        // Crédito (queda saldo) o pago mixto.
        if (!esPagoCredito && faltanteEfectivo > 0.009) {
            return useAlertStore.getState().alert(
                `El monto recibido (S/ ${montoRecibido.toFixed(2)}) es menor al ${pagoPrevio > 0 ? 'saldo' : 'total'} (S/ ${montoACobrar.toFixed(2)}). Falta cobrar S/ ${faltanteEfectivo.toFixed(2)}.`,
                "error",
            );
        }
        // Crédito con pago inicial: el inicial se registra con su método real y el
        // resto queda a crédito. Para el resto de casos, se usan los valores normales.
        const creditoConInicial = esPagoCredito && adelantoCreditoCalculado > 0;
        const medioPagoFinal = creditoConInicial
            ? (isMixedPayment ? 'MIXTO' : adelantoMetodo)
            : effectiveMedioPago;
        const paymentDetailsFinal = creditoConInicial
            ? (isMixedPayment
                ? paymentDetails
                : { mode: 'SIMPLE', method: normalizePaymentMethod(adelantoMetodo), amount: adelantoCreditoCalculado, referencia: String(adelantoReferencia || '').trim() || undefined })
            : paymentDetails;
        // Usuarios → "Exigir N° de operación en adelantos": cada cobro que no es en
        // efectivo lleva su número. El servidor lo exige igual. Al editar se manda
        // también lo ya cobrado, que no se vuelve a pedir.
        if (exigeNroOperacion(auth as any) && !pagoEdicion && !isQuotationRoute && (!esPagoCredito || creditoConInicial)) {
            const pd: any = paymentDetailsFinal;
            const lineas: any[] = pd?.mode === 'MIXTO' ? (pd.splitPayments ?? []) : [pd];
            if (lineas.some((l) => faltaOperacion(auth as any, l ?? {}))) {
                return useAlertStore.getState().alert(AVISO_OPERACION, "error");
            }
        }
        // Cuota única (0 o 1 cuota): su monto SIEMPRE es el total a financiar, para que
        // no quede obsoleto al cambiar el pago inicial. Con 2+ cuotas, se respeta el
        // cronograma configurado por el usuario (debe sumar el total a crédito).
        const cuotasCredito = esPagoCredito
            ? (cuotas.length > 1
                ? cuotas
                : ((fechaVencimientoCredito || cuotas[0]?.fechaVencimiento)
                    ? [{ monto: totalCredito, fechaVencimiento: cuotas[0]?.fechaVencimiento || fechaVencimientoCredito }]
                    : []))
            : [];

        // Nota al crédito sin vencimiento (opción de la empresa): sin cuotas va
        // como una sola deuda abierta; el servidor ya lo acepta en las notas.
        const creditoAbierto = cuotasCredito.length === 0 && creditoSinVencimientoPermitido(auth, formValues.tipoDoc);
        if (esPagoCredito && totalCredito > 0 && !creditoAbierto) {
            if (cuotasCredito.length === 0) {
                return useAlertStore.getState().alert("Configura la fecha de vencimiento o el cronograma de cuotas para la venta al crédito.", "error");
            }
            const sumaCuotas = cuotasCredito.reduce((sum, cuota) => sum + Number(cuota.monto || 0), 0);
            if (Math.abs(sumaCuotas - totalCredito) > 0.01) {
                return useAlertStore.getState().alert(`La suma de cuotas (S/ ${sumaCuotas.toFixed(2)}) debe ser igual al monto a crédito (S/ ${totalCredito.toFixed(2)}).`, "error");
            }
        }

        // Misma regla que muestra el modal, para que lo que se ve y lo que se
        // emite no puedan discrepar. Antes, un ADELANTO en documento formal se
        // convertía acá en ITEM_ENVIO y se le cobraba al cliente plata que ya
        // había pagado (boleta B0A1-269 de IMPORTEMOS JUNTOS).
        const aplicacionMontoEnvio = aplicacionEfectiva(envioData.aplicacionMontoCliente, {
            esInformal: esDocumentoInformal,
            esPropio: envioData.transportista === 'PROPIOS',
        });

        // Descuento global en comprobantes FORMALES: se prorratea en las líneas de producto
        // (el backend recalcula desde nuevoValorUnitario) para que el neto enviado a SUNAT
        // coincida con el total mostrado. En informales se envía como montoDescuentoGlobal.
        const aplicarDescuentoProrrateado = !esInformal && montoDescuentoNV > 0 && totalOriginal > 0;
        const ratioDescuentoGlobal = aplicarDescuentoProrrateado ? (totalAdjusted / totalOriginal) : 1;

        const baseData = {
            tipoOperacionId: formValues.tipoOperacionId || 1,
            fechaEmision,
            medioPago: medioPagoFinal,
            paymentDetails: paymentDetailsFinal,
            splitPayments: pagoEdicion ? pagoEdicion.splitPayments : (isMixedPayment ? paymentDetails.splitPayments : undefined),
            ...(origenComprobanteId != null ? { comprobanteOrigenId: origenComprobanteId } : {}),
            ...(origenComprobanteId != null && origenComprobanteIds ? { comprobanteOrigenIds: origenComprobanteIds } : {}),
            vuelto: vueltoCalculado,
            clienteId: Number(formValues?.clienteId) || invoiceData?.cliente?.id,
            clienteName: selectedClient?.nombre,
            tipoDoc: formValues?.tipoDoc,
            // Cobranza en campo: atribuir la venta al vendedor de campo elegido.
            ...(cobranzaCampo && vendedorCampoId
                ? {
                    vendedorCampoId,
                    vendedorCampoNombre: usuarios.find((u: any) => u.id === vendedorCampoId)?.nombre,
                }
                : {}),
            ...(canalVenta ? { canalVenta } : {}),
            detalles: [
                ...(productsInvoice?.map((item: any) => ({
                    productoId: Number(item?.productoId || item?.id) || null,
                    // Línea de PAQUETE (ej. six-pack): la cantidad va en unidades
                    // (así el kardex descuenta el stock real), pero la descripción
                    // aclara la equivalencia en packs para el cliente:
                    // "30 SIX PACK... (5 pack x6)".
                    descripcion: (() => {
                        const u = Number(item?.unidadesPorPaquete) || 1;
                        if (item?.esPaquete && u > 1) {
                            const packs = Number(item.cantidad) / u;
                            if (packs >= 1 && Number.isInteger(packs)) return `${item.descripcion} (${packs} pack x${u})`;
                        }
                        return item.descripcion;
                    })(),
                    cantidad: Number(item.cantidad),
                    // Preventa (nota de pedido con Empresa.preventaEnPedidos): la línea
                    // que no alcanza con el stock viaja marcada; el backend le aparta
                    // el stock cuando llega. En otro documento no se manda nada.
                    ...camposPreventa(item, preventaActiva),
                    // Afectación IGV por línea (Catálogo 07). Necesario para ítems libres
                    // como "ANTICIPO/ADELANTO DEL PEDIDO" que van sin IGV (exportación/exonerado).
                    ...(item.tipoAfectacionIGV ? { tipoAfectacionIGV: String(item.tipoAfectacionIGV) } : {}),
                    // El backend recalcula base/IGV/total desde nuevoValorUnitario y NO lee el
                    // campo `descuento` por línea, por lo que el descuento por ítem debe quedar
                    // plegado dentro del precio unitario (igual que el descuento global vía
                    // ratioDescuentoGlobal). Así la lista y la reimpresión persisten el total
                    // con descuento y no el precio de lista.
                    nuevoValorUnitario: Number((
                        Number(item.precioUnitario) *
                        (1 - Number(item.descuento || 0) / 100) *
                        ratioDescuentoGlobal
                    ).toFixed(6)),
                    descuento: Number(item.descuento ?? 0),
                    // Precio de lista (sin descuento) para que el ticket guardado muestre el
                    // precio original y el ahorro, igual que el ticket de creación.
                    precioUnitarioOriginal: Number(item.precioUnitario),
                    // Farmacia: trazabilidad de lote y receta médica
                    ...(item.loteId != null ? { loteId: item.loteId } : {}),
                    ...(item.datosReceta?.numeroReceta ? { numeroReceta: item.datosReceta.numeroReceta } : {}),
                    ...(item.datosReceta?.dniPaciente ? { dniPaciente: item.datosReceta.dniPaciente } : {}),
                    ...(item.datosReceta?.nombrePaciente ? { nombrePaciente: item.datosReceta.nombrePaciente } : {}),
                    ...(item.datosReceta?.medicoNombre ? { medicoNombre: item.datosReceta.medicoNombre } : {}),
                    ...(item.numerosSerie ? { numerosSerie: item.numerosSerie } : {}),
                    // Fraccionamiento: unidad de venta cuando difiere de la unidad base
                    ...(item.unidadSeleccionada === 'UNIDAD' && item.unidadVentaNombre ? { unidadVenta: item.unidadVentaNombre } : {}),
                    ...(item.esItemLibre && item.unidadMedidaCodigo ? { unidadVenta: item.unidadMedidaCodigo } : {}),
                    // Detalle multilínea de la línea (solo PDF; no va al XML de SUNAT).
                    ...detalleAdicionalParaPayload(item.detalleAdicional),
                })) ?? []),
                // Monto cobrado como item de envío: aumenta el total del comprobante.
                ...lineasDeEnvio({
                    envioActivo,
                    costoEnvio: envioData.costoEnvio,
                    aplicacion: aplicacionMontoEnvio,
                    // Otra agencia: "Servicio de envío (Cavassa Cargo)", no "(Otra agencia)".
                    etiquetaTransportista: envioData.transportista === 'OTRA_AGENCIA'
                        ? String((envioData as { agenciaTransporte?: string }).agenciaTransporte || 'Otra agencia')
                        : envioData.transportista
                            ? (COURIERS.find((c) => c.value === envioData.transportista)?.label ?? envioData.transportista)
                            : '',
                }),
            ],
            formaPagoTipo: esPagoCredito ? 'Credito' : (formValues.medioPago || 'Contado'),
            // Moneda del comprobante (PEN por defecto; USD si se eligió el toggle de moneda,
            // p. ej. en facturas de exportación). tipoCambio = TC del día cuando es USD.
            formaPagoMoneda: String(quotationCurrency).toUpperCase() === 'USD' ? 'USD' : 'PEN',
            tipoMoneda: String(quotationCurrency).toUpperCase() === 'USD' ? 'USD' : 'PEN',
            tipoCambio: String(quotationCurrency).toUpperCase() === 'USD' ? (Number(tcVenta) || undefined) : 1,
            descuento: finalDiscount,
            ...(esInformal && montoDescuentoNV > 0 ? { montoDescuentoGlobal: montoDescuentoNV } : {}),
            // Anticipos previos a regularizar (solo facturas): el backend arma el UBL de
            // regularización (AdditionalDocumentReference + PrepaidPayment + descuento).
            ...(anticipos.length > 0 && formValues?.comprobante === "FACTURA" ? { anticipos } : {}),
            leyenda: totalInWords,
            observaciones: observacionesFinal,
            ...(formValues?.ordenCompraCliente?.trim() ? { ordenCompraCliente: formValues.ordenCompraCliente.trim() } : {}),
            ...(esPagoCredito && fechaVencimientoCredito ? { fechaVencimientoCredito } : {}),
            ...(esPagoCredito && cuotasCredito.length > 0 ? { cuotas: cuotasCredito } : {}),
            adelanto: (() => {
                const envioAdelanto = esDocumentoInformal && envioActivo && Number(envioData.costoEnvio) > 0 && aplicacionMontoEnvio === 'ADELANTO'
                    ? Number(envioData.costoEnvio)
                    : 0;
                if (esPagoCredito) return adelantoCreditoCalculado > 0 ? adelantoCreditoCalculado : undefined;
                const manualAdelanto = (formValues.tipoDoc === "NP" || formValues.tipoDoc === "OT") && adelanto > 0 ? adelanto : 0;
                const adelantoFinal = envioAdelanto > 0 ? envioAdelanto : manualAdelanto;
                return adelantoFinal > 0 ? adelantoFinal : undefined;
            })(),
            fechaRecojo: (formValues.tipoDoc === "NP" || formValues.tipoDoc === "OT") && fechaRecojoFinal ? fechaRecojoFinal : undefined,
            descontarStock: formValues.tipoDoc === "NP" && puedeDescontarStockNP ? descontarStockNP : undefined,
            cotizIncluirImagenes: isQuotationRoute ? includeProductImages : undefined,
            cotizDescuento: isQuotationRoute ? quotationDiscount : undefined,
            cotizVigencia: isQuotationRoute ? quotationValidity : undefined,
            cotizFirmante: isQuotationRoute ? quotationSignature : undefined,
            cotizTerminos: isQuotationRoute ? quotationTerms : undefined,
            cotizTipoPago: isQuotationRoute ? quotationPaymentType : undefined,
            cotizAdelanto: isQuotationRoute ? quotationAdvance : undefined,
            cotizMoneda: isQuotationRoute ? quotationCurrency : undefined,
            ...(esOperacionDetraccion(selectedOperacion?.codigo) && !retencionData ? {
                tipoDetraccionId: tipoDetraccionId || undefined,
                medioPagoDetraccionId: medioPagoDetraccionId || undefined,
                cuentaBancoNacion: cuentaBancoNacion || undefined,
                porcentajeDetraccion: porcentajeDetraccion > 0 ? porcentajeDetraccion : undefined,
                montoDetraccion: montoDetraccion > 0 ? montoDetraccion : undefined,
                cuotas: cuotasCredito.length > 0 ? cuotasCredito : undefined,
            } : {}),
            ...(retencionData ? {
                retencionMonto: retencionData.montoDetraccion,
                retencionPorcentaje: retencionData.porcentajeDetraccion,
                cuotas: cuotasCredito.length > 0 ? cuotasCredito : undefined,
            } : {}),
        };

        const finalData: any =
            formValues.comprobante === "NOTA DE CREDITO" || formValues.comprobante === "NOTA DE DEBITO"
                ? {
                    ...baseData,
                    motivoId: formValues.motivoId,
                    tipDocAfectado: receiptNoteId,
                    numDocAfectado: `${serie.toUpperCase()}-${correlative}`,
                    montoDescuentoGlobal: Number(totalDescount),
                    montoInteresMora: Number(totalInteres),
                    ...(esCorreccionCuotas(motivoNota) ? { cuotas: cuotasNota13 } : {}),
                }
                : baseData;

        // Venta que documenta un pedido de la tienda: el backend valida su sede
        // (409 si es otra) y respeta "vender sin stock" de la tienda.
        const documentaPedidoTienda = !!pedidoTiendaOrigenRef.current && !isEditMode && !isQuotationRoute
            && formValues.comprobante !== "NOTA DE CREDITO" && formValues.comprobante !== "NOTA DE DEBITO";
        if (documentaPedidoTienda) {
            const sedePedido = pedidoTiendaSedeRef.current;
            if (sedePedido && esDeOtraSede(sedePedido.id, sedeActiva?.id)) {
                return useAlertStore.getState().alert(mensajeOtraSede(sedePedido.nombre, sedeActiva?.nombre ?? 'otra sede'), "error");
            }
            finalData.pedidoTiendaId = pedidoTiendaOrigenRef.current;
        }

        setSnapshotClient(selectedClient ? { ...selectedClient } : null);
        setDespachoCreado(false);
        setIsOpenModalSuccessInvoice(true);
        setIsLoading(true);

        // Código único de esta venta (Idempotency-Key): si la misma venta llega
        // dos veces al servidor, se registra una sola. Un reintento de la MISMA
        // venta (se cortó la red sin respuesta) reusa el código y recibe la
        // primera; si el carrito cambió, es otra venta y lleva otro código.
        const { fechaEmision: _fecha, ...sinFecha } = finalData;
        const firmaVenta = JSON.stringify(sinFecha);
        if (ventaPendienteRef.current?.firma !== firmaVenta) {
            ventaPendienteRef.current = { firma: firmaVenta, clave: nuevaClaveVenta() };
        }
        const claveVenta = ventaPendienteRef.current.clave;

        let result: { success: boolean; error?: string; sinRespuesta?: boolean };
        if (isEditMode && editNotaVentaId) {
            result = await updateNotaVenta(editNotaVentaId, finalData);
            // Editar la nota y elegir Boleta/Factura en "Cambiar" es convertirla.
            // Antes solo se actualizaba la nota (seguía siendo NV01-…) pero el
            // ticket salía como "BOLETA DE VENTA ELECTRÓNICA NV01-…" y el cliente
            // se llevaba una boleta que nunca fue a SUNAT.
            // Primero se guardan los productos nuevos en la nota (kardex y cobro)
            // y luego se emite el formal desde ella, igual que "Hacer Boleta".
            if (result.success && editaHaciaFormal) {
                result = await addInvoice({ ...finalData, comprobanteOrigenId: editNotaVentaId }, claveVenta);
                if (!result.success) {
                    useAlertStore.getState().alert(
                        `La nota se actualizó, pero la ${String(formValues?.comprobante || 'boleta').toLowerCase()} no se emitió: ${result.error || 'error desconocido'}. Emítala desde Notas de venta → "Hacer Boleta".`,
                        'error',
                    );
                }
            }
        } else if (isEditMode && editQuotationId) {
            result = await updateQuotation(editQuotationId, finalData);
        } else if (tiposInformales.includes(formValues.tipoDoc)) {
            result = await addInformalInvoice(finalData, claveVenta);
        } else {
            result = await addInvoice(finalData, claveVenta);
        }
        // Solo se guarda el código si no hubo respuesta: el servidor pudo haberla
        // registrado y el reintento debe recibir esa misma venta.
        if (result.success || !result.sinRespuesta) ventaPendienteRef.current = null;

        if (result.success === true) {
            const r = result as any;
            setIsComprobantePendiente(!!r.pendiente);
            setPendienteMensaje(r.pendiente ? (r.mensajePendiente ?? null) : null);
            if (r.serie != null && r.correlativo != null) {
                // `s3PdfUrl` y `fechaEmision` alimentan el QR de SUNAT del ticket:
                // con el PDF ya disponible el QR lleva el enlace en vez de la cadena.
                setEmittedDataReceipt({ ...dataReceipt, serie: r.serie, correlativo: r.correlativo, id: r.id ?? dataReceipt?.id ?? null, total: r.mtoImpVenta ?? totalAdjusted, s3PdfUrl: r.s3PdfUrl ?? null, fechaEmision: r.fechaEmision ?? null, editadoEn: r.editadoEn ?? null });
            }
            // Auto-crear despacho si se completó la coordinación de envío.
            const comprobanteId = r.id ?? dataReceipt?.id ?? null;
            // Venía de un pedido de la tienda: queda vinculado y confirmado.
            const pedidoOrigen = pedidoTiendaOrigenRef.current;
            if (pedidoOrigen && comprobanteId) {
                pedidoTiendaOrigenRef.current = null;
                pedidoTiendaSedeRef.current = null;
                const vinculo = await patch(`tienda/pedidos/${pedidoOrigen}/comprobante`, { comprobanteId });
                if (vinculo.success === false || vinculo.error) {
                    useAlertStore.getState().alert(
                        `La venta se guardó, pero no se pudo marcar el pedido de la tienda: ${vinculo.error || 'márcalo a mano'}`,
                        'warning',
                    );
                }
            }
            // Voucher del pago: si no sube, la venta igual queda guardada.
            if (pideVoucher && isMixedPayment && comprobanteId) {
                const conFoto = splitPayments
                    .map((l, i) => ({ method: normalizePaymentMethod(l.method), amount: Number(l.amount || 0), referencia: l.referencia ?? null, archivo: vouchersMixto[i] }))
                    .filter((l): l is { method: string; amount: number; referencia: string | null; archivo: File } => Boolean(l.archivo) && l.amount > 0 && l.method !== 'EFECTIVO');
                const fallidos = await subirVouchersMixto(Number(comprobanteId), conFoto).catch(() => conFoto.length);
                if (fallidos > 0) {
                    useAlertStore.getState().alert(
                        `La venta se guardó, pero ${fallidos === 1 ? 'un voucher no se subió' : `${fallidos} vouchers no se subieron`}. Súbelos desde el historial de pagos de la venta.`,
                        'warning',
                    );
                }
            }
            if (pideVoucher && !isMixedPayment && voucherVenta && comprobanteId) {
                const subida = await subirVoucherDeVenta(Number(comprobanteId), voucherVenta);
                if (!subida.ok) {
                    useAlertStore.getState().alert(
                        `La venta se guardó, pero el voucher no se subió${subida.error ? ` (${subida.error})` : ''}. Súbelo desde el historial de pagos de la venta.`,
                        'warning',
                    );
                }
            }
            if (envioActivo && comprobanteId) {
                if (isCompleteEnvioDespacho(envioData)) {
                    const despachoResult = await patch(
                        `envio-despacho/comprobante/${comprobanteId}/upsert`,
                        buildEnvioDespachoPayload({ ...envioData, aplicacionMontoCliente: aplicacionMontoEnvio }, tieneOpcionVenta(auth, 'agenciasPropiasActivo')),
                    );
                    if (despachoResult.success === false || despachoResult.error) {
                        useAlertStore.getState().alert(
                            `La venta se guardó, pero no se pudo crear el despacho: ${despachoResult.error || 'verifique los datos de envío'}`,
                            'warning',
                        );
                    } else {
                        setDespachoCreado(true);
                    }
                } else {
                    useAlertStore.getState().alert(
                        'La venta se guardó, pero el despacho no se creó porque faltan courier, destino, celular o turno de envío.',
                        'warning',
                    );
                }
            }
            setIsLoading(false);
        } else {
            setIsOpenModalSuccessInvoice(false);
            setIsLoading(false);
        }
    };

    const receiptsToNote = [{ id: "01", value: "FACTURA" }, { id: "03", value: "BOLETA" }];
    let replaceToFilter = formValues?.comprobante?.replace("NOTA DE ", "");
    const typesOperation = creditDebitNoteTypes?.filter((item: any) => item?.tipo === replaceToFilter);

    useEffect(() => {
        if (invoiceData !== null) {
            setSelectedClient({
                nombre: invoiceData?.cliente?.nombre,
                direccion: invoiceData?.cliente?.direccion,
                nroDoc: invoiceData?.cliente?.nroDoc
            })
            setFormValues({
                ...formValues,
                clienteNombre: `${invoiceData?.cliente?.nroDoc}-${invoiceData?.cliente?.nombre}`
            })
        }
    }, [invoiceData])

    // Hotel: si el producto de la empresa es HOTEL y el cliente no es RUC, sugerir 0202 (Hospedaje no domiciliados)
    useEffect(() => {
        if (formValues.comprobante !== "FACTURA") return;
        const productoEmpresa = String(auth?.empresa?.producto ?? '').toLowerCase();
        if (productoEmpresa !== 'hotel') return;

        const cliTipoDoc = String((selectedClient as any)?.tipoDocumento?.codigo ?? '').trim();
        if (!cliTipoDoc || cliTipoDoc === '6') return;

        const op0202 = tiposOperacion.find((op: any) => op.codigo === '0202');
        if (!op0202) return;

        const currentOp = tiposOperacion.find((op: any) => op.id === formValues.tipoOperacionId);
        if (!currentOp || currentOp.codigo === '0101') {
            setFormValues(prev => ({ ...prev, tipoOperacionId: op0202.id }));
        }
    }, [auth?.empresa?.producto, formValues.comprobante, formValues.tipoOperacionId, selectedClient, tiposOperacion]);

    const getDocumentInvoice = async () => {
        const motivoIdForNotes = ["NOTA DE CREDITO", "NOTA DE DEBITO"].includes(formValues.comprobante) ? formValues.motivoId : undefined;
        const result = await getInvoiceBySerieCorrelative(debounceSerie.toUpperCase(), debounceCorrelative, motivoIdForNotes);
        if (result.error) return useAlertStore.getState().alert(`${result.error}`, 'error');
    }

    const closeModal = () => {
        setIsOpenModalClient(false);
        setIsOpenModalProduct(false)
    }

    const ruc = auth?.empresa?.ruc || auth?.empresa?.nroDoc || "";
    const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

    useEffect(() => {
        if (!ruc) return;
        const generateQR = async () => {
            try {
                const dataUrl = await QRCode.toDataURL(ruc);
                setQrCodeDataUrl(dataUrl);
            } catch (e) { }
        };
        generateQR();
    }, [ruc]);

    const [dimensions, setDimensions] = useState({ width: 80, height: 297 });

    useEffect(() => {
        switch (printSize) {
            case 'TICKET': setDimensions({ width: 80, height: 297 }); break;
            case 'A5': setDimensions({ width: 148, height: 210 }); break;
            case 'A4': setDimensions({ width: 210, height: 297 }); break;
        }
    }, [printSize]);

    const selectOperation = tiposOperacion.find(op => op.id === formValues.tipoOperacionId);

    useEffect(() => {
        // Quién retiene es el CLIENTE, no la empresa: el agente de retención es
        // el que compra. Antes esto colgaba de un interruptor por empresa y le
        // retenía el 3% a TODA factura, fuera o no el comprador un agente.
        // La regla vive en `retencion.ts` para poder probarla sin montar el POS.
        const corresponde = aplicaRetencion({
            esFactura: formValues.comprobante === 'FACTURA',
            total: totalAdjusted,
            clienteEsAgenteRetencion: (selectedClient as any)?.esAgenteRetencion,
            empresaEsAgenteRetencion: auth?.empresa?.esAgenteRetencion,
            tieneDetraccion: esOperacionDetraccion(selectOperation?.codigo),
        });

        if (!corresponde) {
            if (retencionData) setRetencionData(null);
            return;
        }

        // Un monto editado a mano en el modal no se pisa; el automático sí se
        // mantiene al día si cambia el carrito.
        if (retencionData?.manual) return;
        const monto = calcularRetencion(totalAdjusted);
        if (retencionData?.montoDetraccion !== monto) {
            setRetencionData({
                montoDetraccion: monto,
                porcentajeDetraccion: PORCENTAJE_RETENCION,
            });
        }
    }, [totalAdjusted, retencionData, selectedClient, auth?.empresa?.esAgenteRetencion, selectOperation?.codigo, formValues.comprobante]);

    const [showMobileCart, setShowMobileCart] = useState(false);

    const confirmarEdicion = () => {
        setConfirmarEdicionAbierto(false);
        edicionConfirmadaRef.current = true;
        return addInvoiceReceipt();
    };

    /**
     * "No, es otra venta": el carrito que se armó queda como una venta NUEVA y la
     * nota original no se toca. Se quita todo lo que venía de la nota editada
     * (lo ya pagado, el saldo, el origen) y el cobro arranca de cero.
     */
    const convertirEnVentaNueva = () => {
        setConfirmarEdicionAbierto(false);
        edicionConfirmadaRef.current = false;
        setIsEditMode(false);
        setEditNotaVentaId(null);
        setNotaEnEdicion(null);
        setOrigenComprobanteId(null);
        setOrigenComprobanteIds(null);
        setPagoPrevioEdicion(null);
        setNotaTeniaSaldo(false);
        setNoCobrarAhora(false);
        setPay(0);
        setChange(0);
        setFormValues((prev: any) => ({ ...prev, vuelto: 0 }));
        useAlertStore.getState().alert('Listo: ahora es una venta nueva. La nota anterior no se modificó. Revisa el cobro y pulsa EMITIR.', 'info');
    };

    const confirmarClienteCot = () => {
        setConfirmarClienteCotAbierto(false);
        clienteCotConfirmadoRef.current = true;
        return addInvoiceReceipt();
    };

    /** "No, es otra cotización": lo armado se guarda como cotización NUEVA. */
    const cotizacionNuevaDesdeEdicion = () => {
        setConfirmarClienteCotAbierto(false);
        clienteCotConfirmadoRef.current = false;
        setIsEditMode(false);
        setEditQuotationId(null);
        setCotizacionEnEdicion(null);
        useAlertStore.getState().alert(`Listo: se guardará como cotización nueva. La ${cotizacionEnEdicion?.numero || 'cotización anterior'} no se modificó. Pulsa guardar.`, 'info');
    };

    const closeModalResponse = () => {
        setIsOpenModalSuccessInvoice(false);
        setEmittedDataReceipt(null);
        setSnapshotClient(null);
        setDespachoCreado(false);
        // "Nueva venta" tras EDITAR una nota de venta/cotización: la siguiente es
        // una venta nueva, no otra actualización. Sin esto el POS se quedaba en
        // modo edición (botón "ACTUALIZAR PAGO") y la próxima venta sobreescribía
        // la nota recién editada en vez de crear una.
        setIsEditMode(false);
        setEditNotaVentaId(null);
        setNotaEnEdicion(null);
        edicionConfirmadaRef.current = false;
        llaveEdicionRef.current = null;
        setEditQuotationId(null);
        setCotizacionEnEdicion(null);
        clienteCotConfirmadoRef.current = false;
        setOrigenComprobanteId(null);
        setOrigenComprobanteIds(null);
        const ventaInterna = tiposOperacion.find((op: any) => op.codigo === '0101');
        // Tipo de la siguiente venta: el configurado por la empresa o, si es
        // MANTENER_ULTIMO, el que se acaba de usar.
        const siguienteComprobante = comprobanteInicialConfigurado?.comprobante ?? formValues?.comprobante;
        const siguienteTipoDoc = comprobanteInicialConfigurado?.tipoDoc ?? formValues.tipoDoc;
        setFormValues({
            ...initFormValues,
            comprobante: siguienteComprobante,
            tipoDoc: siguienteTipoDoc,
            vuelto: 0,
            tipoOperacionId: ventaInterna ? ventaInterna.id : initFormValues.tipoOperacionId,
            // La siguiente venta arranca con las observaciones recordadas (autoguardado)
            // o, si no hay, con el texto por defecto de la empresa.
            observaciones: recuerdaObservaciones ? obsVentaInicial() : '',
        });
        setPay(0);
        setPagoPrevioEdicion(null);
        setNotaTeniaSaldo(false);
        setNoCobrarAhora(false);
        setChange(0);
        setPaymentMethod('Efectivo');
        setIsMixedPayment(false);
        setSplitPayments([{ method: 'Efectivo', amount: 0 }, { method: 'Yape', amount: 0 }]);
        resetInvoice();
        resetProductInvoice();
        // "Sumar IGV a mis precios" vuelve al valor de la empresa en la venta siguiente.
        setSumarIgvVenta(preciosSinIgvActivo);
        if (LABELS_CLIENTES_VARIOS.includes(siguienteComprobante)) {
            const clientSelect: any = clients?.find((item: any) => "10000000" === item.nroDoc);
            setSelectedClient(clientSelect ? clientSelect : { nroDoc: "10000000", nombre: "CLIENTES VARIOS" });
            setFormValues(prev => ({ ...prev, clienteNombre: "CLIENTES VARIOS", clienteId: clientSelect ? Number(clientSelect.id) || 0 : 0 }));
        } else {
            setSelectedClient(null);
        }
        setSelectProduct(null);
        setSerie("");
        setCorrelative("");
        setRetencionData(null);
        setTipoDetraccionId(undefined);
        setMedioPagoDetraccionId(undefined);
        setCuentaBancoNacion('');
        setPorcentajeDetraccion(0);
        setMontoDetraccion(0);
        setCuotas([]);
        // Nada de la venta anterior pasa a la siguiente: ni el destinatario del
        // envío, ni la plata, ni las fechas, ni a quién se le atribuye.
        setEnvioActivo(false);
        setEnvioData((prev) => envioParaSiguienteVenta(prev));
        clienteDelEnvioRef.current = null;
        setAdelanto(0);
        setAdelantoMetodo('Efectivo');
        setAdelantoReferencia('');
        setVoucherVenta(null);
        setVouchersMixto([]);
        setFechaRecojo('');
        setDescontarStockNP(false);
        setDescuentoPctNV(0);
        setDescuentoSolesNV(0);
        setDescuentoModoNV('SOLES');
        setFechaVencimientoCredito('');
        fechaElegidaAManoRef.current = false;
        setFechaEmisionManual(comoTexto(new Date()));
        setPaymentDetail(pagoDetalleInicial);
        setAnticipos([]);
        setVendedorCampoId(null);
        setCanalVenta(null);
        setQuotationDiscount(0);
        setQuotationAdvance(0);
        setQuotationPaymentType('CONTADO');
        pedidoTiendaOrigenRef.current = null;
        setTimeout(() => getSerieAndCorrelativeByReceipt(auth?.empresa?.id, siguienteTipoDoc), 1000);
        // Re-fetch products so the POS catalog reflects the updated stock after the sale
        const refreshParams: any = { page, limit };
        if (sedeActiva?.id) refreshParams.sedeId = sedeActiva.id;
        getAllProducts(refreshParams, () => {}, true);
    };

    // "Crear comprobantes" del menú (u otra navegación al POS sin "Editar
    // comprobante") mientras se editaba una nota: es una venta nueva. Se limpia
    // como "Nueva venta"; la nota queda como estaba.
    useEffect(() => {
        if (!llaveEdicionRef.current || location.key === llaveEdicionRef.current) return;
        if ((location.state as any)?.isEditNV) return;
        llaveEdicionRef.current = null;
        closeModalResponse();
        useAlertStore.getState().alert('Saliste de la edición: la nota no se modificó y esta es una venta nueva.', 'info');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.key]);

    const componentRef = null; // Will be bound at view layer by useReactToPrint

    const authWithBranding = useMemo(() => {
        if (!auth?.empresa || !resellerBranding) return auth;
        return { ...auth, empresa: { ...auth.empresa, reseller: resellerBranding } };
    }, [auth, resellerBranding]);

    return {
        // Core State
        auth,
        authWithBranding,
        resellerBranding,
        isMobile,
        zoomLevel,
        isQuotationRoute,
        productsInvoice,
        showFreeQuoteItemForm, setShowFreeQuoteItemForm,
        freeQuoteItem, setFreeQuoteItem,
        anticipos, agregarAnticipo, eliminarAnticipo, totalAnticipos,

        // Cobranza en campo: vendedor de campo atribuido a la venta
        cobranzaCampo,
        vendedoresCampo: usuarios,
        vencimientoOpcional: creditoSinVencimientoPermitido(auth, formValues.tipoDoc),
        vendedorCampoId, setVendedorCampoId,
        canalVenta, setCanalVenta,

        // Form & Selections
        formValues, setFormValues,
        cpeRequeridoPorMedioPago, cpeRequeridoMensaje, cpeRequeridoMedios, cambiarComprobanteA, facturarConRuc, rucFacturaLoading, esRUS, comprobanteInicialConfigurado,
        paymentMethod, setPaymentMethod,
        paymentDetail, setPaymentDetail,
        buildPaymentDetails,
        isMixedPayment, setIsMixedPayment,
        splitPayments, setSplitPayments,
        adelanto, setAdelanto,
        adelantoMetodo, setAdelantoMetodo,
        fechaRecojo, setFechaRecojo,
        descontarStockNP, setDescontarStockNP, puedeDescontarStockNP,
        fechaEmisionManual, setFechaEmisionManual: elegirFechaEmision,
        fechaEmisionMinDate: (() => {
            // Misma regla que `fechaEmisionDiasAtras`. Estaba duplicada a mano:
            // si las dos no coinciden, el campo se muestra pero no deja elegir.
            const diasAtras = sinFechaRetroactiva(auth as any) ? 0 : diasEmisionRetroactiva((formValues as any)?.tipoDoc);
            const d = new Date();
            d.setDate(d.getDate() - diasAtras);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        })(),
        fechaEmisionMaxDate: todayStr,
        // La regla vive en `fechaEmisionRetroactiva.ts`: los plazos de factura y
        // boleta son de SUNAT, los informales no tienen plazo y antes caían a 0.
        // Usuarios → "Sin fechas pasadas": 0 días, el selector no aparece.
        fechaEmisionDiasAtras: sinFechaRetroactiva(auth as any) ? 0 : diasEmisionRetroactiva((formValues as any)?.tipoDoc),
        adelantoReferencia, setAdelantoReferencia,
        pideVoucher, voucherVenta, setVoucherVenta, vouchersMixto, setVoucherMixto, quitarVoucherMixto,
        pideOperacion: exigeNroOperacion(auth as any),
        selectedClient, setSelectedClient,
        snapshotClient,
        selectedProduct, setSelectProduct,

        // Masters
        tiposOperacion, typesOperation,
        cuotasNota13, setCuotasNota13, esCorreccionCuotasNota: esCorreccionCuotas(motivoNota),
        tiposDetraccion, mediosPagoDetraccion,
        comprobantesGenerar, receiptsToNote,
        categories, clients,
        filteredProducts: usaLotesFarmacia ? farmaciaProductos : products,
        filteredCombos,
        catalogItems,
        // Con preventa activa el carrito y los modales no bloquean por stock.
        permitirVentaSinStock: sinLimiteStock,
        // El aviso de "estás vendiendo por encima del stock" es de la venta sin
        // stock, no de la preventa (esa línea queda marcada y ya).
        avisarSobreventa: permitirVentaSinStock,
        // Preventas: el carrito marca las líneas que no alcanzan con el stock.
        preventaActiva,
        totalProducts: usaLotesFarmacia ? farmaciaTotal : totalProducts,
        farmaciaLoading,

        // Farmacia flags
        isFarmaciaRetail,
        esDrogueria,
        habilitaRecetaMedica,
        usaLotesFarmacia,
        usarPrecioLoteFefo,
        togglePrecioLoteFefo,
        togglingPrecioLote,

        // Fraccionamiento
        modoFraccionPorProducto,
        setModoFraccionProducto,

        // Modal triggers
        isOpenModalClient, setIsOpenModalClient,
        handleCrearClienteCelular, crearClienteCelularLoading,
        openClientModal,
        isOpenClientLookupConfirm,
        pendingClientLookup,
        clientLookupConfirmLoading,
        handleConfirmPendingClientLookup,
        handleCancelPendingClientLookup,
        isOpenModalProduct, setIsOpenModalProduct,
        isModalDetraccionOpen, setIsModalDetraccionOpen,
        isModalCuotasOpen, setIsModalCuotasOpen,
        isModalRetencionOpen, setIsModalRetencionOpen,
        isQuotationConfigModalOpen, setIsQuotationConfigModalOpen,
        IsOpenModalSuccessInvoice, setIsOpenModalSuccessInvoice,
        isComprobantePendiente,
        pendienteMensaje,
        despachoCreado,
        showMobileCart, setShowMobileCart,
        editingIndex, setEditingIndex,

        // Barcode scanner
        barcodeInput, setBarcodeInput,
        barcodeLoading, barcodeRef,
        searchInputRef, mantenerBusquedaAlAgregar,
        handleBarcodeScan,

        // Envío nacional
        envioActivo, setEnvioActivo,
        envioData, setEnvioData,
        paquetePuestoRef,
        // Descuento % y condición de pago para informales
        descuentoPctNV, setDescuentoPctNV,
        descuentoSolesNV, setDescuentoSolesNV,
        descuentoModoNV, setDescuentoModoNV,
        fechaVencimientoCredito, setFechaVencimientoCredito,
        esInformal,
        esFacturaOBoleta,

        // Farmacia: receta modal
        isRecetaModalOpen, setIsRecetaModalOpen,
        recetaModalItemIndex,
        handleConfirmarReceta,
        handleAbrirRecetaModal,

        // Handlers
        handleProductClick,
        varianteModalProduct, setVarianteModalProduct, handleSelectVariante,
        handleAddFreeQuoteItem,
        handleComboClick,
        handleDeleteProduct,
        handleDeleteProductByIndex,
        handleSaveEdit,
        handleSelectWholesaleTier,
        configMezcla,
        avisoMezclaCarrito,
        preciosSinIgvActivo,
        sumarIgvVenta,
        setSumarIgvVenta,
        sumaIgvEnVenta,
        cantidadMezclaSinLinea,
        getApplicablePrice,
        updateProductInvoice,
        handleChangeSelect,
        handleGetDataClient,
        handleClienteCreado,
        handleClienteDocLookup,
        clienteDocLookupLoading,
        addInvoiceReceipt,
        closeModal,
        closeModalResponse,
        calculateLineItem,
        handleSaveDetraccion,
        handleSaveRetencion,
        handleSaveQuotationConfig,
        setObservacionesVenta,
        limpiarObservacionesVenta,
        recuerdaObservaciones,
        recordarObservaciones,
        setRecordarObservaciones,
        getDocumentInvoice,
        getInvoiceBySerieCorrelative,

        // Search & Pagination
        searchTerm, setSearchTerm,
        selectedCategoryId, setSelectedCategoryId,
        page, setPage,
        limit, setLimit,
        pages, indexOfFirstItem, indexOfLastItem,

        // Derived Logic
        totalAdjusted, totalCredito, total, productDiscount, hasDiscount,
        opGravadaAdjusted, igvAdjusted, opExoneradaAdjusted, opInafectaAdjusted, finalDiscount, totalInWords,
        montoRecibido, vueltoCalculado, faltanteEfectivo, isCashPayment,
        pagoPrevio, montoACobrar, montoADevolver, pagoEdicion, adelantoNotaContado,
        notaTeniaSaldo, noCobrarAhora, setNoCobrarAhora, sinCobrarAhora,

        // References & Inputs
        serie, setSerie,
        correlative, setCorrelative,
        receiptNoteId, setReceiptNoteId,
        dataReceipt: emittedDataReceipt ?? dataReceipt, invoiceData,
        pay, setPay,
        qrCodeDataUrl,

        // Note/Quotation Fields
        includeProductImages, setIncludeProductImages,
        quotationDiscount, quotationValidity,
        quotationSignature, quotationTerms,
        quotationPaymentType, quotationAdvance,
        quotationCurrency, setQuotationCurrency, handleChangeQuotationCurrency,
        monedaSimbolo,

        // Sub-states
        tipoDetraccionId, montoDetraccion, cuentaBancoNacion, cuotas, retencionData,
        medioPagoDetraccionId, setMedioPagoDetraccionId,
        setTipoDetraccionId, setMontoDetraccion, setCuentaBancoNacion, setCuotas, setRetencionData,
        porcentajeDetraccion, setPorcentajeDetraccion,

        // Printing (ref and sizes extracted partially to view)
        printSize, setPrintSize, dimensions,

        // Global Errors & others
        errors, errorsProduct, errorsClient,
        setErrorsProduct, setErrorsClient,
        formValuesProduct, setFormValuesProduct,
        formValuesClient, setFormValuesClient,
        initialFormProduct, initialFormClient,
        isLoading,
        isEditMode,
        isEditNotaVenta: editNotaVentaId != null,
        notaEnEdicion, confirmarEdicionAbierto, setConfirmarEdicionAbierto,
        confirmarEdicion, convertirEnVentaNueva,
        // "Salir y hacer una venta nueva": deja el POS limpio, como "Nueva venta".
        salirDeEdicion: () => {
            const eraCotizacion = editQuotationId != null;
            closeModalResponse();
            useAlertStore.getState().alert(`Saliste de la edición. La ${eraCotizacion ? 'cotización' : 'nota'} no se modificó.`, 'info');
        },
        cotizacionEnEdicion, confirmarClienteCotAbierto, setConfirmarClienteCotAbierto,
        confirmarClienteCot, cotizacionNuevaDesdeEdicion,
        editNotaVentaId,
        alCorregirMedioPago,
        editaHaciaFormal,
    };
};
