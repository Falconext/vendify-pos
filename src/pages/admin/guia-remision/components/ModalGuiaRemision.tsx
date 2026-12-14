import { useState, useEffect } from "react";
import { format } from "date-fns";
import moment from "moment";
import { Icon } from "@iconify/react";
import Modal from "@/components/Modal";
import InputPro from "@/components/InputPro";
import { Calendar } from "@/components/Date";


import Select from "@/components/Select";
import Button from "@/components/Button";
import SelectUbigeo from "@/components/Select/SelectUbigeo";
import TrasladoTypeSelect from "@/components/Select/TrasladoTypeSelect";
import DataTable from "@/components/Datatable";
import { useGuiaRemisionStore, IGuiaRemision, IDetalleGuiaRemision, ISugerenciasGuia } from "@/zustand/guia-remision";
import { direccionesCliente, type DireccionCliente } from '@/components/DireccionesAdicionales';
import { aplicarConductor, aplicarVehiculo, buscarTransporte } from "./transporteGuardado";
import { useExtentionsStore } from "@/zustand/extentions";
import { useAuthStore } from "@/zustand/auth";
import { useSedesStore } from "@/zustand/sedes";
import { useClientsStore } from "@/zustand/clients";
import { useProductsStore } from "@/zustand/products";
import useAlertStore from "@/zustand/alert";
import ComprobanteSearchModal from "./ComprobanteSearchModal";
import { EditarDespachoModal } from "@/pages/admin/despacho/EditarDespachoModal";
import { mensajeErrorShalom, shalomService } from "@/services/shalom.service";
import { faltaDatoDelConductor, limpiarLicencia } from "./datosConductor";
import { faltantesGuiaSunat } from "./reglasSunatGuia";
import { errorPlacaGuia, MENSAJE_PLACA_INVALIDA, normalizarPlaca, PLACA_VALIDA } from "./placaGuia";
import CampoPlaca from "./CampoPlaca";
import { avisoFaltantes, faltantesPaso1, faltantesPaso2, faltantesPaso3 } from "./faltantesPasoGuia";
import { bultosSugeridos, codigoUnidad, pesoEnUnidad, pesoSugeridoKg, UNIDADES_BIEN } from "./pesoGuia";
import { datosDestinatario, MIN_BUSQUEDA_CLIENTE, sirveComoDestinatario, type ClienteBuscado } from "./clienteGuia";
import { get } from "@/utils/fetch";
import { useDebounce } from "@/hooks/useDebounce";

const MODO_TRANSPORTE_OPTIONS = [
    { id: "01", value: "TRANSPORTE PÚBLICO" },
    { id: "02", value: "TRANSPORTE PRIVADO" },
];

const UNIDAD_PESO_OPTIONS = [
    { id: "KGM", value: "KILOGRAMOS" },
    { id: "TNE", value: "TONELADAS" },
];

const TIPO_DOC_OPTIONS = [
    { id: "6", value: "RUC" },
    { id: "1", value: "DNI" },
    { id: "4", value: "CARNET EXTRANJERÍA" },
    { id: "7", value: "PASAPORTE" },
];

interface ModalGuiaRemisionProps {
    isOpen: boolean;
    /** Comprobante (Factura/Boleta) desde el que se genera la guía: se importa
     *  automáticamente al abrir (destinatario, dirección de llegada y bienes). */
    prefillComprobante?: { id: number; serie?: string; correlativo?: number } | null;
    onClose: () => void;
    onSuccess?: () => void;
    guiaToEdit?: any;
}

const TIPO_GUIA_OPTIONS = [
    { id: "REMITENTE", value: "GUÍA DE REMISIÓN REMITENTE" },
    { id: "TRANSPORTISTA", value: "GUÍA DE REMISIÓN TRANSPORTISTA" },
];

const MOTIVO_HELP: Record<string, { title: string; description: string; tip: string }> = {
    "01": {
        title: "Venta",
        description: "Usa este motivo cuando entregas bienes por una venta realizada.",
        tip: "Verifica que el destinatario y la dirección de llegada correspondan al cliente receptor.",
    },
    "02": {
        title: "Compra",
        description: "Usa este motivo cuando trasladas bienes comprados a un proveedor.",
        tip: "Registra al proveedor en destinatario y recuerda que SUNAT considera destinatario final a tu empresa.",
    },
    "04": {
        title: "Traslado entre establecimientos",
        description: "Usa este motivo para mover stock entre sedes de la misma empresa.",
        tip: "Completa códigos de establecimiento en partida y llegada para evitar observaciones.",
    },
    "05": {
        title: "Consignación",
        description: "Usa este motivo cuando entregas bienes en consignación (el cliente aún no los compra).",
        tip: "El destinatario es el consignatario; la venta se sustenta después con su comprobante.",
    },
    "14": {
        title: "Venta sujeta a confirmación",
        description: "Usa este motivo cuando la venta será confirmada por el comprador.",
        tip: "Verifica destinatario, dirección de llegada y transportista antes de enviar.",
    },
    "18": {
        title: "Emisor itinerante CP",
        description: "Usa este motivo para operaciones con emisión itinerante.",
        tip: "Este caso no envía código de establecimiento en partida ni llegada.",
    },
    "13": {
        title: "Otros",
        description: "Usa este motivo cuando no aplica una causal específica del catálogo.",
        tip: "Detalla claramente la razón del traslado en observaciones.",
    },
};

const MODO_HELP: Record<string, { title: string; required: string[]; tip: string }> = {
    "01": {
        title: "Transporte público",
        required: ["RUC transportista", "Razón social transportista"],
        tip: "Si la guía es tipo TRANSPORTISTA también debes registrar el número MTC.",
    },
    "02": {
        title: "Transporte privado",
        required: ["Placa de vehículo", "Documento del conductor"],
        tip: "Completa también nombre y licencia del conductor para reducir rechazos.",
    },
};

/**
 * Catálogo 61 de SUNAT — documento relacionado al traslado. Es el que SUNAT
 * imprime como "Documentos Relacionados" en la guía.
 */
const TIPOS_DOC_RELACIONADO = [
    { id: '01', label: 'Factura' },
    { id: '03', label: 'Boleta de venta' },
    { id: '04', label: 'Liquidación de compra' },
    { id: '09', label: 'Guía remitente' },
    { id: '12', label: 'Ticket máquina registradora' },
    { id: '31', label: 'Guía transportista' },
    { id: '48', label: 'Comprobante Ley 29972' },
    { id: '49', label: 'Constancia IVAP' },
    { id: '50', label: 'DAM (aduanas)' },
    { id: '52', label: 'Declaración Simplificada' },
    { id: '80', label: 'Constancia de detracción' },
    { id: '81', label: 'Autorización SCOP' },
    { id: '82', label: 'Declaración jurada de mudanza' },
];

const ModalGuiaRemision = ({ isOpen, onClose, onSuccess, guiaToEdit, prefillComprobante }: ModalGuiaRemisionProps) => {
    const { auth, sedeActiva } = useAuthStore();
    const { sedes, listarSedes } = useSedesStore();
    const { createGuiaRemision, updateGuiaRemision, enviarSunat, getSiguienteCorrelativo, siguienteCorrelativo, siguienteSerie, prefillDesdeComprobante, importarItemsExcel, descargarPlantillaItems, getSugerencias } = useGuiaRemisionStore();
    const { getUbigeos, ubigeos } = useExtentionsStore();
    const { getClientFromDoc } = useClientsStore();
    const { getAllProducts, products, resetProducts } = useProductsStore();

    const [productOptions, setProductOptions] = useState<any[]>([]);

    const [formValues, setFormValues] = useState<IGuiaRemision>({
        tipoGuia: "REMITENTE",
        serie: "T001",
        correlativo: 0,
        fechaEmision: format(new Date(), "yyyy-MM-dd"),
        horaEmision: format(new Date(), "HH:mm:ss"),
        tipoDocumento: "09",
        remitenteRuc: auth?.empresa?.ruc || "",
        remitenteRazonSocial: auth?.empresa?.razonSocial || "",
        remitenteDireccion: auth?.empresa?.direccion || "",
        destinatarioTipoDoc: "6",
        destinatarioNumDoc: "",
        destinatarioRazonSocial: "",
        tipoTraslado: "01",
        modoTransporte: "02",
        pesoTotal: 0,
        unidadPeso: "KGM",
        partidaUbigeo: auth?.empresa?.ubicacion?.codigo || "",
        partidaDireccion: auth?.empresa?.direccion || "",
        partidaCodigoEstablecimiento: "0000",
        llegadaUbigeo: "",
        llegadaDireccion: "",
        llegadaCodigoEstablecimiento: "0000",
        fechaInicioTraslado: format(new Date(), "yyyy-MM-dd"),
        retornoVehiculoVacio: false,
        retornoEnvasesVacios: false,
        transbordoProgramado: false,
        trasladoTotal: false,
        vehiculoM1oL: false,
        datosTransportista: false,
        transporteSubcontratado: false,
        subcontratadorNumDoc: "",
        subcontratadorRazonSocial: "",
        pagadorFlete: "REMITENTE",
        detalles: []
    });

    const isGuiaTransportista = formValues.tipoGuia === "TRANSPORTISTA";
    const isCompra = formValues.tipoTraslado === "02";
    const isTrasladoMismaEmpresa = formValues.tipoTraslado === "04";

    // ── Traslado entre sedes propias (motivo 04) ─────────────────────────────
    // Con sede de origen y de destino, al guardar la guía el stock pasa de una
    // a la otra (y vuelve si se elimina). Sin destino, la guía no toca stock.
    const sedesActivas = (sedes || []).filter((x: any) => x.activo !== false);
    const puntoDesdeSede = (punto: 'partida' | 'llegada', sede: any) => {
        const updates: any = { [punto === 'partida' ? 'sedeOrigenId' : 'sedeDestinoId']: sede.id };
        if (sede.direccion) updates[`${punto}Direccion`] = sede.direccion;
        if (sede.ubigeo) updates[`${punto}Ubigeo`] = String(sede.ubigeo).padStart(6, '0');
        if (/^\d{4}$/.test(String(sede.codigo || '').trim())) updates[`${punto}CodigoEstablecimiento`] = String(sede.codigo).trim();
        return updates;
    };
    const elegirSede = (punto: 'partida' | 'llegada', idTexto: string) => {
        const id = Number(idTexto);
        const sede = sedesActivas.find(x => x.id === id);
        setFormValues(prev => ({
            ...prev,
            ...(sede
                ? puntoDesdeSede(punto, sede)
                : { [punto === 'partida' ? 'sedeOrigenId' : 'sedeDestinoId']: null }),
        }));
    };
    const sedeOrigenSel = sedesActivas.find(x => x.id === Number(formValues.sedeOrigenId));
    const sedeDestinoSel = sedesActivas.find(x => x.id === Number(formValues.sedeDestinoId));
    const mueveStock = isTrasladoMismaEmpresa && !!sedeOrigenSel && !!sedeDestinoSel;
    const editandoTrasladoHecho = !!guiaToEdit?.id && !!(guiaToEdit as any)?.stockTrasladado;

    const selectedMotivoHelp = MOTIVO_HELP[formValues.tipoTraslado] || {
        title: "Motivo seleccionado",
        description: "Completa los datos del traslado según el motivo elegido.",
        tip: "Revisa destinatario, puntos de partida/llegada y transporte antes de guardar.",
    };
    const selectedModoHelp = (formValues.modoTransporte === "02" && formValues.vehiculoM1oL)
        ? {
            title: "Transporte privado (M1/L)",
            required: [] as string[],
            tip: "No se exige placa ni datos del conductor: vehículo categoría M1 o L.",
        }
        : MODO_HELP[formValues.modoTransporte] || {
            title: "Modo de transporte",
            required: [],
            tip: "Completa todos los datos del traslado según corresponda.",
        };
    const destinatarioDocHint =
        formValues.destinatarioTipoDoc === "6"
            ? "RUC: 11 dígitos"
            : formValues.destinatarioTipoDoc === "1"
                ? "DNI: 8 dígitos"
                : "Documento válido según tipo seleccionado";

    const [newItem, setNewItem] = useState<Partial<IDetalleGuiaRemision>>({
        cantidad: 1,
        unidadMedida: "NIU"
    });
    const [selectedProductValue, setSelectedProductValue] = useState<string>("");
    // Ítem libre: lo que no está en el inventario (un servicio, un equipo del
    // cliente que se traslada). Pedido 24-11: solo se podía elegir del catálogo.
    const [modoLibre, setModoLibre] = useState(false);
    // Un traslado entre sedes mueve stock: ahí todo ítem sale del catálogo.
    useEffect(() => {
        if (mueveStock && modoLibre) {
            setModoLibre(false);
            setNewItem({ cantidad: 1, unidadMedida: "NIU" });
        }
    }, [mueveStock, modoLibre]);
    const [isComprobanteModalOpen, setIsComprobanteModalOpen] = useState(false);
    // Referencia del comprobante importado (p.ej. "F001-00000333") para feedback visual
    const [importedRef, setImportedRef] = useState<string | null>(null);
    // Documento del que sale la guía. Desde una nota de pedido el backend
    // descuenta el stock con la guía (PUNTO FERRETERO 19-11).
    const [origenId, setOrigenId] = useState<number | null>(null);
    // "Generar también la guía Shalom": usa el envío coordinado del documento;
    // si no tiene, se abre Editar despacho para completarlo.
    const [shalomDisponible, setShalomDisponible] = useState(false);
    const [generarShalom, setGenerarShalom] = useState(false);
    const [despachoShalomId, setDespachoShalomId] = useState<number | null>(null);

    // ── Datos de guías anteriores (GONBAQUI 16-11) ──
    // Transportistas ya usados para elegirlos al escribir, y puntos de partida
    // usados: el más usado de esta sede se propone en vez del domicilio fiscal
    // (no el último: un envío desde otro lado no debe cambiar el de siempre).
    const [sugerencias, setSugerencias] = useState<ISugerenciasGuia>({ transportistas: [], partidas: [] });
    const [verSugTransportista, setVerSugTransportista] = useState(false);
    useEffect(() => {
        if (!isOpen) return;
        let vigente = true;
        void getSugerencias().then((s) => {
            if (!vigente) return;
            setSugerencias(s);
            if (guiaToEdit) return;
            const fiscal = String(auth?.empresa?.direccion || '').trim();
            const sede: any = sedeActiva;
            const propuesta = s.partidas.find(x => x.deEstaSede)
                || (sede?.direccion && sede?.ubigeo && String(sede.direccion).trim() !== fiscal
                    ? { direccion: sede.direccion, ubigeo: String(sede.ubigeo).padStart(6, '0'), codigoEstablecimiento: /^\d{4}$/.test(String(sede.codigo || '')) ? String(sede.codigo) : '0000' }
                    : null);
            if (!propuesta) return;
            // Solo si el usuario no tocó la partida y no es un traslado entre sedes.
            setFormValues(prev => (prev.tipoTraslado === '04' || String(prev.partidaDireccion || '').trim() !== fiscal)
                ? prev
                : {
                    ...prev,
                    partidaDireccion: propuesta.direccion,
                    partidaUbigeo: propuesta.ubigeo,
                    partidaCodigoEstablecimiento: propuesta.codigoEstablecimiento || '0000',
                });
        });
        return () => { vigente = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, guiaToEdit?.id]);

    const usarPartida = (p: ISugerenciasGuia['partidas'][number]) => {
        setFormValues(prev => ({
            ...prev,
            partidaDireccion: p.direccion,
            partidaUbigeo: p.ubigeo,
            partidaCodigoEstablecimiento: p.codigoEstablecimiento || '0000',
        }));
    };
    const usarLlegada = (l: NonNullable<ISugerenciasGuia['llegadas']>[number]) => {
        setFormValues(prev => ({
            ...prev,
            llegadaDireccion: l.direccion,
            llegadaUbigeo: l.ubigeo,
            llegadaCodigoEstablecimiento: l.codigoEstablecimiento || prev.llegadaCodigoEstablecimiento,
        }));
    };
    // Direcciones guardadas del destinatario (fiscal + otras: almacén, obra…).
    const [dirsDestinatario, setDirsDestinatario] = useState<DireccionCliente[]>([]);
    useEffect(() => {
        const id = Number((formValues as any).clienteId);
        if (!isOpen || !(id > 0)) { setDirsDestinatario([]); return; }
        let vigente = true;
        direccionesCliente.listar(id).then((l) => { if (vigente) setDirsDestinatario(l); }).catch(() => { if (vigente) setDirsDestinatario([]); });
        return () => { vigente = false; };
    }, [isOpen, (formValues as any).clienteId]);
    const usarDireccionCliente = (d: DireccionCliente) => {
        setFormValues(prev => ({
            ...prev,
            llegadaDireccion: d.direccion,
            ...(d.ubigeo ? { llegadaUbigeo: d.ubigeo } : {}),
        }));
    };
    // Buscar al destinatario entre los clientes (o proveedores, en una compra)
    // por nombre, alias o documento, en vez de tener que saberse el RUC.
    const [busquedaCliente, setBusquedaCliente] = useState('');
    const [verSugClientes, setVerSugClientes] = useState(false);
    const [clientesEncontrados, setClientesEncontrados] = useState<ClienteBuscado[]>([]);
    const [buscandoClientes, setBuscandoClientes] = useState(false);
    const busquedaClienteDebounced = useDebounce(busquedaCliente.trim(), 300);
    useEffect(() => {
        const q = busquedaClienteDebounced;
        if (!isOpen || q.length < MIN_BUSQUEDA_CLIENTE) { setClientesEncontrados([]); return; }
        let vigente = true;
        setBuscandoClientes(true);
        const params = new URLSearchParams({ search: q, limit: '8', sort: 'nombre', order: 'asc', persona: isCompra ? 'PROVEEDOR' : 'CLIENTE' });
        get(`clientes?${params.toString()}`)
            .then((resp: any) => {
                if (!vigente) return;
                const lista: ClienteBuscado[] = resp?.code === 1 ? (resp.data?.clientes ?? []) : [];
                setClientesEncontrados(lista.filter(sirveComoDestinatario));
            })
            .catch(() => { if (vigente) setClientesEncontrados([]); })
            .finally(() => { if (vigente) setBuscandoClientes(false); });
        return () => { vigente = false; };
    }, [isOpen, busquedaClienteDebounced, isCompra]);
    const elegirCliente = (c: ClienteBuscado) => {
        setFormValues(prev => ({ ...prev, ...datosDestinatario(c, { conLlegada: !isCompra }) }));
        setBusquedaCliente('');
        setVerSugClientes(false);
    };
    // Llegadas usadas antes: primero las de este destinatario (pedido 22-11: el
    // mismo destino se repite y había que escribirlo cada vez).
    const llegadasSugeridas = (() => {
        const doc = String(formValues.destinatarioNumDoc || '').trim();
        const todas = sugerencias.llegadas ?? [];
        const suyas = doc ? todas.filter((l) => l.destinatarios.includes(doc)) : [];
        const otras = todas.filter((l) => !suyas.includes(l));
        return [...suyas, ...otras].slice(0, 6);
    })();
    const transportistasFiltrados = (() => {
        const q = String(formValues.transportistaRuc || '').trim().toUpperCase();
        const lista = sugerencias.transportistas;
        if (!q) return lista.slice(0, 8);
        return lista.filter(t => t.ruc.includes(q) || t.razonSocial.toUpperCase().includes(q)).slice(0, 8);
    })();
    // Vehículos y conductores ya usados o registrados en Logística (19-11).
    const [busquedaTransporte, setBusquedaTransporte] = useState('');
    const [verSugTransporte, setVerSugTransporte] = useState(false);
    const transporteFiltrado = buscarTransporte(sugerencias.vehiculos, sugerencias.conductores, busquedaTransporte);
    const hayTransporteGuardado = (sugerencias.vehiculos?.length ?? 0) + (sugerencias.conductores?.length ?? 0) > 0;
    const elegirVehiculo = (v: NonNullable<ISugerenciasGuia['vehiculos']>[number]) => {
        setFormValues(prev => aplicarVehiculo(prev, v, sugerencias.conductores) as typeof prev);
        setBusquedaTransporte('');
        setVerSugTransporte(false);
    };
    const elegirConductor = (c: NonNullable<ISugerenciasGuia['conductores']>[number]) => {
        setFormValues(prev => aplicarConductor(prev, c) as typeof prev);
        setBusquedaTransporte('');
        setVerSugTransporte(false);
    };

    const elegirTransportista = (t: ISugerenciasGuia['transportistas'][number]) => {
        setFormValues(prev => ({
            ...prev,
            transportistaRuc: t.ruc,
            transportistaRazonSocial: t.razonSocial || prev.transportistaRazonSocial,
            transportistaMTC: t.mtc || prev.transportistaMTC,
        }));
        setVerSugTransportista(false);
    };

    // ── Peso bruto y bultos desde los bienes ──
    // Se calculan solos mientras el usuario no los escriba a mano.
    const [pesoManual, setPesoManual] = useState(false);
    const [bultosManual, setBultosManual] = useState(false);
    const pesoBienesKg = pesoSugeridoKg(formValues.detalles || []);
    const bultosBienes = bultosSugeridos(formValues.detalles || []);
    useEffect(() => {
        setFormValues(prev => {
            let next = prev;
            const peso = pesoEnUnidad(pesoBienesKg, prev.unidadPeso);
            if (!pesoManual && peso > 0 && Number(prev.pesoTotal) !== peso) next = { ...next, pesoTotal: peso };
            if (!bultosManual && bultosBienes > 0 && Number(prev.numeroBultos) !== bultosBienes) next = { ...next, numeroBultos: bultosBienes };
            return next;
        });
    }, [pesoBienesKg, bultosBienes, pesoManual, bultosManual, formValues.unidadPeso]);

    // Flujo "desde la factura": si el modal se abre con un comprobante origen,
    // importar sus datos automáticamente (destinatario, llegada y bienes).
    useEffect(() => {
        if (isOpen && !guiaToEdit?.id && prefillComprobante?.id) {
            void handleImportComprobante(prefillComprobante);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, prefillComprobante?.id]);
    const [isEditQtyModalOpen, setIsEditQtyModalOpen] = useState(false);
    const [editingQtyIndex, setEditingQtyIndex] = useState<number | null>(null);
    const [editingQtyValue, setEditingQtyValue] = useState<number>(1);
    const [editingUnidad, setEditingUnidad] = useState<string>("NIU");

    // Cargar datos al abrir modal
    useEffect(() => {
        if (isOpen) {
            getUbigeos();
            listarSedes();
            resetProducts();
            setCurrentStep(1);
            setImportedRef(null);
            setOrigenId(guiaToEdit?.id ? (guiaToEdit as any)?.comprobanteOrigenId ?? null : null);
            setGenerarShalom(false);
            setDespachoShalomId(null);
            shalomService.getInstancia()
                .then((i) => setShalomDisponible(!!(i?.habilitadoPorPlan && i?.conectada)))
                .catch(() => setShalomDisponible(false));
            setVerSugTransportista(false);
            // Una guía guardada conserva su peso y bultos; una nueva los calcula.
            setPesoManual(!!guiaToEdit?.id);
            setBultosManual(!!guiaToEdit?.id);

            if (guiaToEdit?.id) {
                // Modo Edición
                loadGuiaData(guiaToEdit);
            } else if (guiaToEdit) {
                const initialSerie = guiaToEdit.serie || "T001";
                getSiguienteCorrelativo(initialSerie);
                setFormValues(prev => ({
                    ...prev,
                    ...guiaToEdit,
                    serie: initialSerie,
                    correlativo: 0,
                    fechaEmision: format(new Date(), "yyyy-MM-dd"),
                    horaEmision: format(new Date(), "HH:mm:ss"),
                    remitenteRuc: auth?.empresa?.ruc || prev.remitenteRuc,
                    remitenteRazonSocial: auth?.empresa?.razonSocial || prev.remitenteRazonSocial,
                    remitenteDireccion: auth?.empresa?.direccion || prev.remitenteDireccion,
                    partidaUbigeo: auth?.empresa?.ubigeo || prev.partidaUbigeo,
                    partidaDireccion: auth?.empresa?.direccion || prev.partidaDireccion,
                    detalles: (guiaToEdit.detalles || []).map((d: any) => ({
                        ...d,
                        cantidad: Number(d.cantidad || 1),
                    })),
                }));
                setNewItem({
                    cantidad: 1,
                    unidadMedida: "NIU"
                });
                setSelectedProductValue("");
                setIsEditQtyModalOpen(false);
                setEditingQtyIndex(null);
                setEditingQtyValue(1);
            } else {
                // Modo Creación
                const initialSerie = "T001";
                getSiguienteCorrelativo(initialSerie);

                setFormValues({
                    tipoGuia: "REMITENTE",
                    serie: initialSerie,
                    correlativo: 0,
                    fechaEmision: format(new Date(), "yyyy-MM-dd"),
                    horaEmision: format(new Date(), "HH:mm:ss"),
                    tipoDocumento: "09",
                    remitenteRuc: auth?.empresa?.ruc || "",
                    remitenteRazonSocial: auth?.empresa?.razonSocial || "",
                    remitenteDireccion: auth?.empresa?.direccion || "",
                    destinatarioTipoDoc: "6",
                    destinatarioNumDoc: "",
                    destinatarioRazonSocial: "",
                    tipoTraslado: "01",
                    modoTransporte: "01",
                    pesoTotal: 0,
                    unidadPeso: "KGM",
                    // Transportista
                    transportistaRuc: "",
                    transportistaRazonSocial: "",
                    transportistaMTC: "",
                    // Remitente de bienes (solo GRE-T)
                    greTRemitenteNumDoc: "",
                    greTRemitenteRazonSocial: "",
                    // Conductor
                    conductorTipoDoc: "",
                    conductorNumDoc: "",
                    conductorNombre: "",
                    conductorApellidos: "",
                    conductorLicencia: "",
                    vehiculoPlaca: "",
                    vehiculoAutorizacion: "",
                    // Bloque 2 + documentos relacionados
                    documentosRelacionados: [],
                    vehiculosSecundarios: [],
                    conductoresSecundarios: [],
                    fechaEntregaBienes: "",
                    vehiculoNroAutorizacion: "",
                    vehiculoEntidadEmisora: "",
                    // Ubicaciones
                    partidaUbigeo: auth?.empresa?.ubigeo || "",
                    partidaDireccion: auth?.empresa?.direccion || "",
                    partidaCodigoEstablecimiento: "0000",
                    llegadaUbigeo: "",
                    llegadaDireccion: "",
                    llegadaCodigoEstablecimiento: "0000",
                    // Fechas
                    fechaInicioTraslado: format(new Date(), "yyyy-MM-dd"),
                    // Indicadores
                    retornoVehiculoVacio: false,
                    retornoEnvasesVacios: false,
                    transbordoProgramado: false,
                    trasladoTotal: false,
                    vehiculoM1oL: false,
                    datosTransportista: false,
                    transporteSubcontratado: false,
                    subcontratadorNumDoc: "",
                    subcontratadorRazonSocial: "",
                    pagadorFlete: "REMITENTE",
                    detalles: []
                });
                setNewItem({
                    cantidad: 1,
                    unidadMedida: "NIU"
                });
                setSelectedProductValue("");
                setIsEditQtyModalOpen(false);
                setEditingQtyIndex(null);
                setEditingQtyValue(1);
            }
        }
    }, [isOpen, guiaToEdit]);

    const loadGuiaData = async (guia: any) => {
        // Obtenemos data fresca del backend para asegurar detalles completos
        const { getGuiaRemision } = useGuiaRemisionStore.getState();
        await getGuiaRemision(guia.id);
        const fullGuiaResponse = useGuiaRemisionStore.getState().guiaRemisionActual || guia;

        // Unwrap data if nested
        const fullGuia = fullGuiaResponse.data || fullGuiaResponse;

        // Mapeo seguro de datos
        const esTrasladoMismaEmpresa = fullGuia.tipoTraslado === '04';
        const empresa = auth?.empresa;

        setFormValues(prev => ({
            ...prev, // Mantener defaults
            ...fullGuia,
            // Ensure booleans and other specific fields are correctly mapped if they are missing/null in fullGuia
            pesoTotal: Number(fullGuia.pesoTotal) || 0,
            // En BD son JSON y pueden venir null: el formulario trabaja con arrays.
            documentosRelacionados: Array.isArray(fullGuia.documentosRelacionados) ? fullGuia.documentosRelacionados : [],
            vehiculosSecundarios: Array.isArray(fullGuia.vehiculosSecundarios) ? fullGuia.vehiculosSecundarios : [],
            conductoresSecundarios: Array.isArray(fullGuia.conductoresSecundarios) ? fullGuia.conductoresSecundarios : [],
            fechaEntregaBienes: fullGuia.fechaEntregaBienes ? moment.utc(fullGuia.fechaEntregaBienes).format("YYYY-MM-DD") : "",
            // Si es traslado entre establecimientos, forzar destinatario = empresa propia
            destinatarioTipoDoc: esTrasladoMismaEmpresa ? '6' : (fullGuia.destinatarioTipoDoc || prev.destinatarioTipoDoc),
            destinatarioNumDoc: esTrasladoMismaEmpresa ? (empresa?.ruc || '') : (fullGuia.destinatarioNumDoc || ''),
            destinatarioRazonSocial: esTrasladoMismaEmpresa ? (empresa?.razonSocial || '') : (fullGuia.destinatarioRazonSocial || ''),
            // Asegurar fechas con UTC
            fechaEmision: fullGuia.fechaEmision ? moment.utc(fullGuia.fechaEmision).format("YYYY-MM-DD") : prev.fechaEmision,
            fechaInicioTraslado: fullGuia.fechaInicioTraslado ? moment.utc(fullGuia.fechaInicioTraslado).format("YYYY-MM-DD") : prev.fechaInicioTraslado,
            // 0000 es un anexo válido (el del local principal): solo si la guía
            // no trae código se usa el 0700 de siempre para el motivo 04.
            partidaCodigoEstablecimiento: esTrasladoMismaEmpresa
                ? (fullGuia.partidaCodigoEstablecimiento || '0700')
                : (fullGuia.partidaCodigoEstablecimiento || prev.partidaCodigoEstablecimiento || "0000"),
            llegadaCodigoEstablecimiento: esTrasladoMismaEmpresa
                ? (fullGuia.llegadaCodigoEstablecimiento || '0700')
                : (fullGuia.llegadaCodigoEstablecimiento || prev.llegadaCodigoEstablecimiento || "0000"),
            detalles: (fullGuia.detalles || []).map((d: any) => ({
                ...d,
                cantidad: Number(d.cantidad)
            }))
        }));
    };

    useEffect(() => {
        // Solo al crear: una guía guardada ya tiene su número, y el backend
        // ignora el correlativo al editar. El endpoint responde `{ data: N }`;
        // leer `.correlativo` daba 0 y la guía salía como T001-00000000.
        if (siguienteCorrelativo && !guiaToEdit?.id) {
            const correlativoValue = typeof siguienteCorrelativo === 'object'
                ? Number((siguienteCorrelativo as any).data ?? (siguienteCorrelativo as any).correlativo ?? 0)
                : siguienteCorrelativo;
            // La serie también viene del backend: es la configurada de la empresa
            // (WAWA emite con T004), que es con la que de verdad sale la guía.
            setFormValues(prev => ({ ...prev, correlativo: correlativoValue, ...(siguienteSerie ? { serie: siguienteSerie } : {}) }));
        }
    }, [siguienteCorrelativo, siguienteSerie]);

    // Update product options when store changes
    useEffect(() => {
        setProductOptions((products || []).map(p => ({
            id: p.id,
            value: `${p.codigo} - ${p.descripcion}`,
            data: p
        })));
    }, [products]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
        setFormValues(prev => ({ ...prev, [name]: val }));
    };

    const handleBuscarDocumento = (tipo: 'destinatario' | 'transportista' | 'greTRemitente' | 'comprador' | 'subcontratador') => {
        const doc = tipo === 'destinatario'
            ? formValues.destinatarioNumDoc
            : tipo === 'transportista'
                ? formValues.transportistaRuc
                : tipo === 'comprador'
                    ? formValues.compradorNumDoc
                    : tipo === 'subcontratador'
                        ? formValues.subcontratadorNumDoc
                        : formValues.greTRemitenteNumDoc;
        const cleanDoc = String(doc || '').trim();
        if (![8, 11].includes(cleanDoc.length)) {
            useAlertStore.getState().alert('Ingresa un DNI de 8 dígitos o RUC de 11 dígitos para buscar.', 'warning');
            return;
        }
        void handleReniecLookup(cleanDoc, tipo);
    };

    const handleReniecLookup = async (doc: string, tipo: 'destinatario' | 'transportista' | 'greTRemitente' | 'comprador' | 'subcontratador') => {
        const result = await getClientFromDoc(doc);
        if (result) {
            if (tipo === 'destinatario') {
                setFormValues(prev => ({
                    ...prev,
                    destinatarioRazonSocial: result.nombre_completo || result.nombre_o_razon_social || "",
                    llegadaDireccion: isCompra ? prev.llegadaDireccion : (result.direccion || prev.llegadaDireccion),
                    llegadaUbigeo: isCompra ? prev.llegadaUbigeo : (result.ubigeo_sunat || prev.llegadaUbigeo),
                    destinatarioTipoDoc: doc.length === 8 ? "1" : "6"
                }));
            } else if (tipo === 'transportista') {
                setFormValues(prev => ({
                    ...prev,
                    transportistaRazonSocial: result.nombre_completo || result.nombre_o_razon_social || ""
                }));
            } else if (tipo === 'comprador') {
                setFormValues(prev => ({
                    ...prev,
                    compradorRazonSocial: result.nombre_completo || result.nombre_o_razon_social || "",
                    compradorTipoDoc: doc.length === 8 ? "1" : "6"
                }));
            } else if (tipo === 'subcontratador') {
                setFormValues(prev => ({
                    ...prev,
                    subcontratadorRazonSocial: result.nombre_completo || result.nombre_o_razon_social || ""
                }));
            } else if (tipo === 'greTRemitente') {
                setFormValues(prev => ({
                    ...prev,
                    greTRemitenteRazonSocial: result.nombre_completo || result.nombre_o_razon_social || ""
                }));
            }
        }
    };

    const handleSelectChange = (_idValue: any, value: any, name: any, id: any) => {
        if (name === 'tipoTraslado') {
            const updates: any = { tipoTraslado: _idValue };
            if (_idValue === '04') {
                updates.destinatarioTipoDoc = '6';
                updates.destinatarioNumDoc = auth?.empresa?.ruc || '';
                updates.destinatarioRazonSocial = auth?.empresa?.razonSocial || '';
                updates.partidaCodigoEstablecimiento = '0700';
                updates.llegadaCodigoEstablecimiento = '0700';
                // Por defecto sale de la sede en la que estás trabajando.
                const origen = sedesActivas.find(x => x.id === sedeActiva?.id);
                if (origen) Object.assign(updates, puntoDesdeSede('partida', origen));
            } else if (formValues.tipoTraslado === '04') {
                updates.destinatarioNumDoc = '';
                updates.destinatarioRazonSocial = '';
                updates.partidaCodigoEstablecimiento = '0000';
                updates.llegadaCodigoEstablecimiento = '0000';
                updates.sedeOrigenId = null;
                updates.sedeDestinoId = null;
            }
            setFormValues(prev => ({ ...prev, ...updates }));
            return;
        }
        setFormValues(prev => ({ ...prev, [name]: _idValue }));
    };

    const handleTipoGuiaChange = (id: any, value: string) => {
        const tipoGuia = String(id) as "REMITENTE" | "TRANSPORTISTA";
        const nuevaSerie = tipoGuia === "REMITENTE" ? "T001" : "V001";
        setFormValues(prev => ({ 
            ...prev, 
            tipoGuia,
            serie: nuevaSerie,
            tipoDocumento: tipoGuia === "TRANSPORTISTA" ? "31" : "09",
        }));
        // Obtener nuevo correlativo para la nueva serie
        getSiguienteCorrelativo(nuevaSerie);
    };

    const handleDateChange = (value: any, name: string) => {
        // Calendar returns DD/MM/YYYY, convert to yyyy-MM-dd for state
        // Check if value is valid before formatting to avoid invalid date errors
        if (value) {
            const date = moment(value, "DD/MM/YYYY").format("YYYY-MM-DD");
            // Validar que sea una fecha válida antes de setear
            if (date !== "Invalid date") {
                setFormValues(prev => ({ ...prev, [name]: date }));
            }
        }
    };

    const handleProductSearch = (query: string, cb: () => void) => {
        getAllProducts({ search: query, limit: 20 }, cb);
    };

    const handleProductChange = (id: any, value: string) => {
        setSelectedProductValue(value || "");
        const prod = products.find(p => p.id === Number(id));
        if (prod) {
            setNewItem({
                productoId: prod.id,
                codigoProducto: prod.codigo,
                descripcion: prod.descripcion,
                unidadMedida: codigoUnidad(prod.unidadMedida),
                pesoGramos: (prod as any).pesoGramos != null ? Number((prod as any).pesoGramos) : null,
                cantidad: 1
            });
        }
    };

    // ── Listas repetibles del bloque 2 (vehículos y conductores secundarios) ──
    const setListaItem = (campo: string, index: number, sub: string, valor: string) => {
        setFormValues((prev: any) => {
            const lista = [...(prev[campo] || [])];
            lista[index] = { ...lista[index], [sub]: valor };
            return { ...prev, [campo]: lista };
        });
    };
    const agregarALista = (campo: string, vacio: any) => {
        setFormValues((prev: any) => ({ ...prev, [campo]: [...(prev[campo] || []), vacio] }));
    };
    const quitarDeLista = (campo: string, index: number) => {
        setFormValues((prev: any) => ({ ...prev, [campo]: (prev[campo] || []).filter((_: any, i: number) => i !== index) }));
    };

    // ── Documentos relacionados (Catálogo 61) ──
    const setDocRelacionado = (index: number, campo: string, valor: string) => {
        setFormValues((prev: any) => {
            const lista = [...(prev.documentosRelacionados || [])];
            lista[index] = { ...lista[index], [campo]: valor };
            return { ...prev, documentosRelacionados: lista };
        });
    };
    const agregarDocRelacionado = () => {
        setFormValues((prev: any) => ({
            ...prev,
            documentosRelacionados: [
                ...(prev.documentosRelacionados || []),
                // Por defecto la factura de la propia empresa, que es el caso normal.
                { tipo: '01', numero: '', emisorNumDoc: auth?.empresa?.ruc || '' },
            ],
        }));
    };
    const quitarDocRelacionado = (index: number) => {
        setFormValues((prev: any) => ({
            ...prev,
            documentosRelacionados: (prev.documentosRelacionados || []).filter((_: any, i: number) => i !== index),
        }));
    };

    // ── Importar datos desde una Factura/Boleta emitida ──
    const handleImportComprobante = async (comprobante: any) => {
        if (!comprobante?.id) return;
        const res = await prefillDesdeComprobante(comprobante.id);
        if (!res.success || !res.data) return;
        const d = res.data;
        setFormValues(prev => {
            // En COMPRA/traslado misma empresa el destinatario está bloqueado a la
            // propia empresa; no lo sobre-escribimos con el cliente del comprobante.
            const bloquearDestinatario = prev.tipoTraslado === "02" || prev.tipoTraslado === "04";
            return {
                ...prev,
                ...(bloquearDestinatario ? {} : {
                    destinatarioTipoDoc: d.destinatarioTipoDoc || prev.destinatarioTipoDoc,
                    destinatarioNumDoc: d.destinatarioNumDoc || prev.destinatarioNumDoc,
                    destinatarioRazonSocial: d.destinatarioRazonSocial || prev.destinatarioRazonSocial,
                    clienteId: d.clienteId ?? prev.clienteId,
                    llegadaDireccion: d.llegadaDireccion || prev.llegadaDireccion,
                    llegadaUbigeo: d.llegadaUbigeo || prev.llegadaUbigeo,
                }),
                observaciones: d.observaciones || prev.observaciones,
                // Documento relacionado (Catálogo 61): el backend sugiere la
                // factura/boleta que origina el traslado; es lo que SUNAT
                // imprime como "Documentos Relacionados" en la guía.
                documentosRelacionados: (d.documentosRelacionados || []).length
                    ? d.documentosRelacionados
                    : prev.documentosRelacionados,
                detalles: (d.detalles || []).map((it: any) => ({
                    productoId: it.productoId,
                    codigoProducto: it.codigoProducto || "",
                    descripcion: it.descripcion,
                    cantidad: Number(it.cantidad) || 1,
                    unidadMedida: it.unidadMedida || "NIU",
                    pesoGramos: it.pesoGramos ?? null,
                })),
            };
        });
        // El peso y los bultos vuelven a salir de los bienes importados.
        setPesoManual(false);
        setBultosManual(false);
        setOrigenId(Number(comprobante.id));
        if (/shalom/i.test(String(d?.transportista ?? d?.envio?.transportista ?? ''))) setGenerarShalom(true);
        if (comprobante.serie && comprobante.correlativo != null) {
            setImportedRef(`${comprobante.serie}-${String(comprobante.correlativo).padStart(8, '0')}`);
            useAlertStore.getState().alert(`Datos importados de ${comprobante.serie}-${comprobante.correlativo}`, "success");
        } else {
            setImportedRef('comprobante');
            useAlertStore.getState().alert('Datos del comprobante importados', 'success');
        }
    };

    // ── Importar ítems desde un archivo Excel/CSV ──
    const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // permite re-subir el mismo archivo
        if (!file) return;
        const base64: string = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
        const res = await importarItemsExcel(base64);
        if (!res.success || !res.items) return;
        setFormValues(prev => ({
            ...prev,
            detalles: [...prev.detalles, ...res.items!.map((it: any) => ({
                productoId: it.productoId,
                codigoProducto: it.codigoProducto || "",
                descripcion: it.descripcion,
                cantidad: Number(it.cantidad) || 1,
                unidadMedida: it.unidadMedida || "NIU",
            }))],
        }));
        const nErr = res.errores?.length || 0;
        useAlertStore.getState().alert(
            `${res.items.length} ítem(s) importado(s)${nErr ? ` · ${nErr} fila(s) con error` : ""}`,
            nErr ? "warning" : "success",
        );
    };

    const addItem = () => {
        const descripcion = String(newItem.descripcion || "").trim();
        if (!descripcion || !(Number(newItem.cantidad) > 0)) {
            useAlertStore.getState().alert(
                modoLibre ? "Escribe la descripción y la cantidad del ítem" : "Complete los datos del producto",
                "warning",
            );
            return;
        }

        const item: IDetalleGuiaRemision = modoLibre
            ? {
                  // Sin producto: no mueve stock. El código lo pide SUNAT; si no
                  // escriben uno, S/C-n como en el resto del sistema.
                  codigoProducto: String(newItem.codigoProducto || "").trim() || `S/C-${formValues.detalles.length + 1}`,
                  descripcion: descripcion.toUpperCase(),
                  cantidad: Number(newItem.cantidad),
                  unidadMedida: newItem.unidadMedida || "NIU",
              }
            : (newItem as IDetalleGuiaRemision);

        setFormValues(prev => ({
            ...prev,
            detalles: [...prev.detalles, item]
        }));

        setNewItem({ cantidad: 1, unidadMedida: modoLibre ? newItem.unidadMedida || "NIU" : "NIU" });
        setSelectedProductValue("");
    };

    const updateItemQuantity = (index: number, cantidad: number) => {
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            useAlertStore.getState().alert("La cantidad debe ser mayor a 0", "warning");
            return;
        }

        setFormValues(prev => ({
            ...prev,
            detalles: prev.detalles.map((detalle, i) =>
                i === index ? { ...detalle, cantidad } : detalle
            )
        }));
    };

    const handleEditCantidad = (row: any) => {
        const index = Number(row.__index);
        if (index < 0 || Number.isNaN(index)) return;
        const currentQty = Number(row.cantidad) || 1;
        setEditingQtyIndex(index);
        setEditingQtyValue(currentQty);
        setEditingUnidad(String(formValues.detalles[index]?.unidadMedida || "NIU").toUpperCase());
        setIsEditQtyModalOpen(true);
    };

    const handleSaveEditCantidad = () => {
        if (editingQtyIndex === null) return;
        const cantidad = Number(editingQtyValue);
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            useAlertStore.getState().alert("La cantidad debe ser mayor a 0", "warning");
            return;
        }
        // La unidad se puede corregir: una factura en NIU de un producto que se
        // vende por kilo debe trasladarse en KGM (GONBAQUI 16-11).
        setFormValues(prev => ({
            ...prev,
            detalles: prev.detalles.map((detalle, i) =>
                i === editingQtyIndex ? { ...detalle, cantidad, unidadMedida: editingUnidad || "NIU" } : detalle
            )
        }));
        setIsEditQtyModalOpen(false);
        setEditingQtyIndex(null);
    };

    const removeItem = (index: number) => {
        setFormValues(prev => ({
            ...prev,
            detalles: prev.detalles.filter((_, i) => i !== index)
        }));
    };

    const detallesTableData = (formValues.detalles || []).map((item: any, index: number) => ({
        nro: index + 1,
        codigo: item.codigoProducto,
        descripcion: item.descripcion,
        unidad: item.unidadMedida,
        cantidad: item.cantidad,
        __index: index,
    }));

    const detallesTableColumns = [
        { label: '#', key: 'nro' },
        { label: 'Código', key: 'codigo' },
        { label: 'Descripción', key: 'descripcion' },
        { label: 'Unidad', key: 'unidad' },
        { label: 'Cantidad', key: 'cantidad' },
    ];

    const detallesTableActions = [
        {
            tooltip: 'Editar cantidad y unidad',
            icon: <Icon icon="solar:pen-bold" className="text-blue-500" />,
            onClick: (row: any) => handleEditCantidad(row),
        },
        {
            tooltip: 'Eliminar',
            icon: <Icon icon="solar:trash-bin-trash-bold" className="text-red-500" />,
            onClick: (row: any) => removeItem(Number(row.__index)),
        },
    ];

    // Guía nueva que llega con sedes (desde Kardex → Traslados): en cuanto
    // cargan las sedes, partida y llegada toman sus datos. Va después del
    // efecto que precarga `guiaToEdit` para no ser pisado por la dirección fiscal.
    useEffect(() => {
        if (!isOpen || guiaToEdit?.id || !sedesActivas.length) return;
        const o = sedesActivas.find(x => x.id === Number((guiaToEdit as any)?.sedeOrigenId));
        const d = sedesActivas.find(x => x.id === Number((guiaToEdit as any)?.sedeDestinoId));
        if (!o && !d) return;
        setFormValues(prev => ({
            ...prev,
            ...(o ? puntoDesdeSede('partida', o) : {}),
            ...(d ? puntoDesdeSede('llegada', d) : {}),
        }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, guiaToEdit, sedes]);

    const getUbigeoText = (code: string) => {
        if (!code || !ubigeos) return "";
        const targetCode = String(code).padStart(6, '0');
        const u: any = ubigeos.find((item: any) => String(item.codigo).padStart(6, '0') === targetCode);
        return u ? `${u.departamento}/${u.provincia}/${u.distrito}` : "";
    };

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentStep, setCurrentStep] = useState(1);
    const TOTAL_STEPS = 4;

    const handleSubmit = async () => {
        if (isSubmitting) return;

        if (formValues.detalles.length === 0) {
            // Eligió el producto y la cantidad pero no pulsó "Agregar" (24-11).
            const pendiente = String(newItem.descripcion || "").trim();
            useAlertStore.getState().alert(
                pendiente
                    ? `"${pendiente}" está elegido pero no agregado: pulsa "Agregar" para incluirlo en la guía.`
                    : "Debe agregar al menos un ítem",
                "warning",
            );
            return;
        }

        const destinatarioLabel = isCompra ? "proveedor" : "destinatario";
        if (!formValues.destinatarioNumDoc || !formValues.destinatarioRazonSocial) {
            useAlertStore.getState().alert(`Datos del ${destinatarioLabel} incompletos`, "warning");
            return;
        }

        const docNum = String(formValues.destinatarioNumDoc || "").trim();
        const docTipo = String(formValues.destinatarioTipoDoc || "").trim();
        const expectedLength = docTipo === "6" ? 11 : docTipo === "1" ? 8 : null;
        if (expectedLength && docNum.length !== expectedLength) {
            useAlertStore.getState().alert(`El ${destinatarioLabel} debe tener un documento válido (${docTipo === "6" ? "RUC 11 dígitos" : "DNI 8 dígitos"})`, "warning");
            return;
        }

        if (isCompra && String(formValues.destinatarioTipoDoc) === "6" && String(formValues.destinatarioNumDoc) === String(formValues.remitenteRuc)) {
            useAlertStore.getState().alert("En COMPRA, el RUC del proveedor no puede ser igual al RUC de tu empresa", "warning");
            return;
        }

        if (isTrasladoMismaEmpresa) {
            const empresaRuc = String(auth?.empresa?.ruc || formValues.remitenteRuc || '').trim();
            if (String(formValues.destinatarioNumDoc || '').trim() !== empresaRuc) {
                useAlertStore.getState().alert("En TRASLADO ENTRE ESTABLECIMIENTOS, el destinatario debe ser tu propia empresa (mismo RUC).", "warning");
                return;
            }
        }

        // Validaciones específicas según tipo de guía
        if (formValues.tipoGuia === 'TRANSPORTISTA') {
            if (!formValues.transportistaRuc || !formValues.transportistaRazonSocial) {
                useAlertStore.getState().alert("Para GRE-T se requieren RUC y Razón Social del transportista", "warning");
                return;
            }
            if (!formValues.transportistaMTC) {
                useAlertStore.getState().alert("Para GRE-T se requiere Registro MTC del transportista", "warning");
                return;
            }
            if (!formValues.conductorNumDoc || !formValues.conductorNombre || !formValues.conductorApellidos || !formValues.conductorLicencia || !formValues.vehiculoPlaca) {
                useAlertStore.getState().alert("Para GRE-T complete conductor (doc, nombre, apellidos, licencia) y vehículo (placa)", "warning");
                return;
            }

            const licenciaNormalizada = (formValues.conductorLicencia || '').trim().toUpperCase();
            const licenciaRegex = /^[A-Z0-9]{9}$/;
            if (!licenciaRegex.test(licenciaNormalizada)) {
                useAlertStore.getState().alert("La licencia del conductor debe tener exactamente 9 caracteres alfanuméricos.", "warning");
                return;
            }

            if (!PLACA_VALIDA.test(normalizarPlaca(formValues.vehiculoPlaca))) {
                useAlertStore.getState().alert(MENSAJE_PLACA_INVALIDA, "warning");
                return;
            }

            const numeroTuc = (formValues.vehiculoAutorizacion || '').trim();
            const tucRegex = /^[A-Za-z0-9]{11,13}$/;
            if (!numeroTuc) {
                useAlertStore.getState().alert("Ingrese el número correlativo de la TUC (11 a 13 caracteres alfanuméricos).", "warning");
                return;
            }

            if (!tucRegex.test(numeroTuc)) {
                useAlertStore.getState().alert("La TUC debe tener entre 11 y 13 caracteres alfanuméricos.", "warning");
                return;
            }

            // Validar remitente de bienes si fue ingresado (campo opcional)
            const greTRuc = (formValues.greTRemitenteNumDoc || '').trim();
            if (greTRuc && greTRuc.length !== 11) {
                useAlertStore.getState().alert("El RUC del remitente de bienes debe tener 11 dígitos.", "warning");
                return;
            }
        }

        // Validaciones específicas según modo de transporte
        if (formValues.modoTransporte === "01") {
            if (!formValues.transportistaRuc || !formValues.transportistaRazonSocial) {
                useAlertStore.getState().alert("Datos del transportista público requeridos", "warning");
                return;
            }
        }

        // SUNAT rechaza la guía con vehículo propio sin licencia (cód. 2572).
        if (formValues.modoTransporte === "02" && !formValues.vehiculoM1oL && !isGuiaTransportista) {
            const falta = faltaDatoDelConductor(formValues);
            if (falta) {
                useAlertStore.getState().alert(falta, "warning");
                return;
            }
        }

        if (isTrasladoMismaEmpresa && formValues.sedeDestinoId && !formValues.sedeOrigenId) {
            useAlertStore.getState().alert("Elige la sede de origen del traslado.", "warning");
            return;
        }
        if (mueveStock) {
            if (sedeOrigenSel!.id === sedeDestinoSel!.id) {
                useAlertStore.getState().alert("La sede de origen y la de destino no pueden ser la misma.", "warning");
                return;
            }
            const libre = formValues.detalles.find((d: any) => !Number(d.productoId));
            if (libre) {
                useAlertStore.getState().alert(`"${libre.descripcion}" no es un producto del inventario. En un traslado entre sedes todos los ítems deben elegirse del catálogo para mover su stock.`, "warning");
                return;
            }
        }

        // Todo lo que SUNAT pide según el motivo y la modalidad, en un solo
        // aviso (misma regla que el backend: reglas-sunat-guia.ts).
        // Las casillas que solo se ven en público / aduana no viajan si el
        // usuario cambió de modalidad o de motivo después de marcarlas.
        const banderas = {
            datosTransportista: formValues.modoTransporte === '01' && !isGuiaTransportista && !!formValues.datosTransportista,
            trasladoTotal: (isGuiaTransportista || ['08', '09', '19'].includes(formValues.tipoTraslado)) && !!formValues.trasladoTotal,
            vehiculoM1oL: !isGuiaTransportista && !!formValues.vehiculoM1oL,
            // Subcontratación y flete solo existen en la GRE-T.
            transporteSubcontratado: isGuiaTransportista && !!formValues.transporteSubcontratado,
            pagadorFlete: isGuiaTransportista ? (formValues.pagadorFlete || 'REMITENTE') : undefined,
        };
        const faltantes = faltantesGuiaSunat({ ...formValues, ...banderas, pesoTotal: Number(formValues.pesoTotal) > 0 ? formValues.pesoTotal : 1 });
        if (faltantes.length) {
            useAlertStore.getState().alert(`Antes de enviar a SUNAT falta: ${faltantes.join('; ')}.`, "warning");
            return;
        }
        // Placa con formato SUNAT (6 a 8 letras y números), igual que el
        // backend: con "F1P 946" SUNAT rechazaba la guía (2567).
        const errorPlaca = errorPlacaGuia({ ...formValues, ...banderas });
        if (errorPlaca) {
            useAlertStore.getState().alert(errorPlaca, "warning");
            return;
        }

        if (!formValues.partidaUbigeo || !formValues.partidaDireccion || !formValues.llegadaUbigeo || !formValues.llegadaDireccion) {
            useAlertStore.getState().alert("Complete los datos de partida y llegada (ubigeo y dirección)", "warning");
            return;
        }

        setIsSubmitting(true);
        try {
            // Validation/Default for PesoTotal
            const peso = Number(formValues.pesoTotal);
            const finalPesoTotal = peso > 0 ? peso : 1;

            const placaNormalizada = normalizarPlaca(formValues.vehiculoPlaca);
            const numeroTucNormalizado = (formValues.vehiculoAutorizacion || '').trim().toUpperCase();
            const licenciaNormalizada = limpiarLicencia(formValues.conductorLicencia);

            // Sanitize payload before sending
            const payload = {
                ...formValues,
                ...banderas,
                tipoDocumento: formValues.tipoGuia === 'TRANSPORTISTA' ? '31' : '09',
                correlativo:
                    typeof formValues.correlativo === 'object'
                        ? (formValues.correlativo as any).data || (formValues.correlativo as any).correlativo || 0
                        : Number(formValues.correlativo),
                pesoTotal: finalPesoTotal,
                conductorLicencia: licenciaNormalizada || formValues.conductorLicencia,
                vehiculoPlaca: placaNormalizada,
                vehiculosSecundarios: (formValues.vehiculosSecundarios || [])
                    .map((v: any) => ({ ...v, placa: normalizarPlaca(v?.placa) }))
                    .filter((v: any) => v.placa),
                vehiculoAutorizacion: numeroTucNormalizado || formValues.vehiculoAutorizacion,
                // El código que trae la sede (o el que escribió el usuario) se respeta.
                partidaCodigoEstablecimiento: isTrasladoMismaEmpresa ? (String(formValues.partidaCodigoEstablecimiento || '').trim() || '0700') : formValues.partidaCodigoEstablecimiento,
                llegadaCodigoEstablecimiento: isTrasladoMismaEmpresa ? (String(formValues.llegadaCodigoEstablecimiento || '').trim() || '0700') : formValues.llegadaCodigoEstablecimiento,
                comprobanteOrigenId: origenId ?? undefined,
                sedeOrigenId: isTrasladoMismaEmpresa ? (formValues.sedeOrigenId || null) : null,
                sedeDestinoId: isTrasladoMismaEmpresa ? (formValues.sedeDestinoId || null) : null,
                // Un campo de fecha que el usuario no llenó vale "" en el form, y
                // "" no es una fecha ISO: el backend rechazaba la guía entera por
                // un dato opcional. Vacío significa "no lo mando".
                ...(String(formValues.fechaEntregaBienes || '').trim()
                    ? { fechaEntregaBienes: formValues.fechaEntregaBienes }
                    : { fechaEntregaBienes: undefined }),
            };

            let res;
            if (guiaToEdit?.id) {
                res = await updateGuiaRemision(guiaToEdit.id, payload);
            } else {
                res = await createGuiaRemision(payload);
            }

            if (res.success) {
                // Una guía nueva sale a SUNAT al guardarla: sin eso quedaba PENDIENTE,
                // sin QR, hasta que alguien la mandaba a mano desde el menú (GONBAQUI
                // 17-11: sus 3 guías seguían pendientes). Si SUNAT falla, la guía
                // queda guardada y se reintenta desde "Enviar a SUNAT".
                const nuevaId = !guiaToEdit?.id ? Number((res as any).data?.data?.id) : 0;
                if (nuevaId) await enviarSunat(nuevaId);
                if (nuevaId && generarShalom && origenId) {
                    const r = await crearGuiaShalom(origenId);
                    // Sin envío coordinado: se completa en Editar despacho y se reintenta.
                    if (r === 'falta-envio') { setDespachoShalomId(origenId); return; }
                }
                onClose();
                onSuccess?.();
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    /** Registra la guía Shalom del documento. 'falta-envio' = no hay despacho que usar. */
    const crearGuiaShalom = async (comprobanteId: number): Promise<'ok' | 'falta-envio' | 'error'> => {
        try {
            const g = await shalomService.crearGuia(comprobanteId);
            useAlertStore.getState().alert(`Guía Shalom registrada${g?.nroOrden ? `: N° ${g.nroOrden}` : ''}`, 'success');
            return 'ok';
        } catch (error: unknown) {
            const msg = mensajeErrorShalom(error, 'No se pudo registrar la guía Shalom');
            if (/despacho|env[ií]o|agencia/i.test(msg)) {
                useAlertStore.getState().alert('Completa el envío Shalom (agencia de destino y quién recibe) para generar su guía.', 'warning');
                return 'falta-envio';
            }
            useAlertStore.getState().alert(`La guía de remisión se guardó, pero Shalom respondió: ${msg}`, 'error');
            return 'error';
        }
    };

    // Editar despacho llama onSuccess y luego onClose: se cierra una sola vez.
    const cerrarTrasShalom = () => {
        if (despachoShalomId == null) return;
        setDespachoShalomId(null);
        onClose();
        onSuccess?.();
    };

    const STEPS = [
        { id: 1, label: 'Datos Generales' },
        { id: 2, label: 'Participantes' },
        { id: 3, label: 'Ruta y Transporte' },
        { id: 4, label: 'Bienes' },
    ];

    // Cada paso dice qué le falta, campo por campo (faltantesPasoGuia.ts).
    // Sin la lista de ubigeos cargada no se bloquea por el ubigeo.
    const existeUbigeo = (codigo: string) =>
        !ubigeos?.length || ubigeos.some((u: any) => String(u.codigo).padStart(6, '0') === codigo);
    const faltanPaso = (paso: number): string[] =>
        paso === 1 ? faltantesPaso1(formValues as any)
            : paso === 2 ? faltantesPaso2(formValues as any)
                : paso === 3 ? faltantesPaso3(formValues as any, existeUbigeo)
                    : [];

    const handleNext = () => {
        const faltan = faltanPaso(currentStep);
        if (faltan.length) {
            useAlertStore.getState().alert(avisoFaltantes(faltan), 'warning');
            return;
        }
        if (currentStep < TOTAL_STEPS) {
            setCurrentStep(c => c + 1);
        } else {
            void handleSubmit();
        }
    };

    const handleBack = () => {
        if (currentStep > 1) setCurrentStep(c => c - 1);
    };

    return (
        <>
            <Modal
                isOpenModal={isOpen}
                closeModal={onClose}
                title={guiaToEdit?.id ? `Editar Guía ${guiaToEdit.serie}-${guiaToEdit.correlativo}` : "Nueva Guía de Remisión"}
                icon="solar:delivery-bold-duotone"
                width="900px"
                position="right"
            >
                <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>

                    {/* ── Stepper Header ── */}
                    <div className="sticky top-0 z-10 bg-white dark:bg-[#111827] border-b border-gray-100 dark:border-slate-700 px-6 pt-4 pb-5">
                        <div className="flex items-center">
                            {STEPS.map((step, i) => (
                                <>
                                    <button
                                        key={step.id}
                                        type="button"
                                        className="flex flex-col items-center shrink-0"
                                        onClick={() => { if (currentStep > step.id) setCurrentStep(step.id); }}
                                    >
                                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all duration-300
                                            ${currentStep === step.id
                                                ? 'border-violet-600 bg-violet-600 text-white shadow-md shadow-violet-200 dark:shadow-violet-900/40'
                                                : currentStep > step.id
                                                    ? 'border-emerald-500 bg-emerald-500 text-white'
                                                    : 'border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-gray-400'}`}>
                                            {currentStep > step.id
                                                ? <Icon icon="mdi:check" className="text-lg" />
                                                : step.id}
                                        </div>
                                        <span className={`mt-1 text-[10px] font-semibold hidden sm:block whitespace-nowrap transition-colors
                                            ${currentStep === step.id ? 'text-violet-600 dark:text-violet-400'
                                                : currentStep > step.id ? 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-gray-400 dark:text-slate-500'}`}>
                                            {step.label}
                                        </span>
                                    </button>
                                    {i < STEPS.length - 1 && (
                                        <div key={`line-${i}`} className="flex-1 mx-2 mb-4 h-0.5 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
                                            <div className={`h-full rounded-full transition-all duration-500 ${currentStep > step.id ? 'w-full bg-emerald-400' : 'w-0'}`} />
                                        </div>
                                    )}
                                </>
                            ))}
                        </div>
                    </div>

                    <div className="px-4 pb-4 pt-5 space-y-5 min-h-[500px]">

                        {/* ── PASO 1: DATOS GENERALES ── */}
                        {currentStep === 1 && (
                            <div className="space-y-5 animate-in fade-in duration-300">
                                {!guiaToEdit?.id && (
                                    importedRef ? (
                                        <div className="flex items-center gap-2 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/60 dark:bg-emerald-900/10">
                                            <Icon icon="solar:check-circle-bold-duotone" className="text-emerald-600 dark:text-emerald-400 text-xl shrink-0" />
                                            <p className="text-xs text-emerald-800 dark:text-emerald-300">
                                                <span className="font-bold">Basada en {importedRef}.</span> Destinatario, dirección de llegada y bienes precargados — solo completa los datos del traslado.
                                            </p>
                                            <button type="button" onClick={() => setIsComprobanteModalOpen(true)} className="ml-auto text-xs font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-2 whitespace-nowrap">
                                                Cambiar
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border border-dashed border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/40 dark:bg-indigo-900/10">
                                            <Icon icon="solar:bill-list-bold-duotone" className="text-indigo-600 dark:text-indigo-400 text-xl shrink-0" />
                                            <p className="text-xs text-indigo-800 dark:text-indigo-300 flex-1 min-w-[200px]">
                                                <span className="font-bold">¿El traslado viene de una venta o un pedido?</span> Importa la factura, boleta o nota de pedido y precargamos destinatario, dirección de llegada y bienes. Desde una nota de pedido, el stock sale con la guía.
                                            </p>
                                            <Button type="button" size="sm" outline color="primary" onClick={() => setIsComprobanteModalOpen(true)}>
                                                <Icon icon="solar:magnifer-linear" className="mr-1" /> Buscar documento
                                            </Button>
                                        </div>
                                    )
                                )}
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center shrink-0">
                                        <Icon icon="solar:document-text-bold-duotone" className="text-blue-600 dark:text-blue-400 text-xl" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-gray-900 dark:text-white">Datos Generales</h3>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Tipo de guía, fechas, motivo y modo de transporte</p>
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl border border-gray-100 dark:border-transparent bg-white dark:bg-[#111827]">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <Select
                                            label="Tipo de Guía"
                                            options={TIPO_GUIA_OPTIONS}
                                            name="tipoGuia"
                                            id="tipoGuia"
                                            value={TIPO_GUIA_OPTIONS.find(o => o.id === formValues.tipoGuia)?.value || ""}
                                            defaultValue={formValues.tipoGuia}
                                            onChange={handleTipoGuiaChange}
                                            withLabel
                                            error={null}
                                        />
                                        <InputPro autocomplete="off" label="Serie" name="serie" value={formValues.serie} onChange={handleChange} isLabel disabled={!!guiaToEdit} />
                                        {guiaToEdit && (
                                            <InputPro autocomplete="off" label="Correlativo" name="correlativo" value={formValues.correlativo} onChange={() => {}} isLabel disabled />
                                        )}
                                        <div className="z-20 relative">
                                            <Calendar text="Fecha Emisión" name="fechaEmision" value={formValues.fechaEmision ? moment(formValues.fechaEmision).format("DD/MM/YYYY") : ""} onChange={handleDateChange} disabled={false} />
                                        </div>
                                        <div className="z-10 relative">
                                            <Calendar text="Fecha Inicio Traslado" name="fechaInicioTraslado" value={formValues.fechaInicioTraslado ? moment(formValues.fechaInicioTraslado).format("DD/MM/YYYY") : ""} onChange={handleDateChange} disabled={false} />
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl border border-gray-100 dark:border-transparent bg-white dark:bg-[#111827]">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <TrasladoTypeSelect value={formValues.tipoTraslado} name="tipoTraslado" onChange={handleSelectChange} label="Motivo de Traslado" />
                                            {/* Con "Otros" SUNAT recibe una descripción libre; se guarda en las observaciones. */}
                                            {formValues.tipoTraslado === '13' && (
                                                <div className="mt-3" data-testid="guia-descripcion-motivo">
                                                    <InputPro autocomplete="off" label="Descripción del motivo" name="observaciones" value={formValues.observaciones || ""} onChange={handleChange} isLabel placeholder="Ej.: servicio, reparación, préstamo" />
                                                    <p className="mt-1 text-[11px] text-gray-400">Sale en la guía como «Otros: …».</p>
                                                </div>
                                            )}
                                        </div>
                                        <Select
                                            label="Modo Transporte"
                                            options={MODO_TRANSPORTE_OPTIONS}
                                            name="modoTransporte"
                                            id="modoTransporte"
                                            value={MODO_TRANSPORTE_OPTIONS.find(o => o.id === formValues.modoTransporte)?.value || ""}
                                            defaultValue={formValues.modoTransporte}
                                            onChange={handleSelectChange}
                                            withLabel
                                            error={null}
                                        />
                                        <div>
                                            <InputPro autocomplete="off" label="Peso Total" name="pesoTotal" type="number" value={formValues.pesoTotal} onChange={(e) => { setPesoManual(true); handleChange(e); }} isLabel />
                                            {pesoBienesKg > 0 && (
                                                pesoManual && Number(formValues.pesoTotal) !== pesoEnUnidad(pesoBienesKg, formValues.unidadPeso) ? (
                                                    <button type="button" data-testid="guia-peso-recalcular" onClick={() => setPesoManual(false)}
                                                        className="mt-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400">
                                                        Usar el peso de los bienes ({pesoEnUnidad(pesoBienesKg, formValues.unidadPeso)} {formValues.unidadPeso === 'TNE' ? 't' : 'kg'})
                                                    </button>
                                                ) : !pesoManual && (
                                                    <p data-testid="guia-peso-auto" className="mt-1 text-[11px] text-gray-400">Calculado de los bienes.</p>
                                                )
                                            )}
                                            {/* GONBAQUI 17-11: vende por kilo pero sus productos están en Unidad (NIU), así que el peso no salía. */}
                                            {pesoBienesKg === 0 && (formValues.detalles || []).length > 0 && (
                                                <p data-testid="guia-peso-sin-kilos" className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                                                    Tus bienes están en unidades y sin peso.{' '}
                                                    <button type="button" data-testid="guia-pasar-a-kilos"
                                                        onClick={() => {
                                                            setPesoManual(false);
                                                            setFormValues(prev => ({ ...prev, detalles: (prev.detalles || []).map((d: any) => ({ ...d, unidadMedida: 'KGM' })) }));
                                                        }}
                                                        className="font-medium text-blue-600 hover:underline dark:text-blue-400">
                                                        ¿Son kilos? Pasar a kilos
                                                    </button>
                                                </p>
                                            )}
                                        </div>
                                        <Select
                                            label="Unidad Peso"
                                            options={UNIDAD_PESO_OPTIONS}
                                            name="unidadPeso"
                                            id="unidadPeso"
                                            value={UNIDAD_PESO_OPTIONS.find(o => o.id === formValues.unidadPeso)?.value || ""}
                                            defaultValue={formValues.unidadPeso}
                                            onChange={handleSelectChange}
                                            withLabel
                                            error={null}
                                        />
                                        <div>
                                            <InputPro autocomplete="off" label="N° de bultos (opcional)" name="numeroBultos" type="number"
                                                value={formValues.numeroBultos ?? ""}
                                                onChange={(e) => {
                                                    setBultosManual(true);
                                                    const v = e.target.value;
                                                    setFormValues(prev => ({ ...prev, numeroBultos: v === '' ? null : Math.max(0, Math.trunc(Number(v) || 0)) }));
                                                }}
                                                isLabel />
                                            <p className="mt-1 text-[11px] text-gray-400">Cajas, sacos o cilindros. Se imprime en la guía.</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                                        <div className="rounded-lg border border-blue-100 dark:border-blue-800/30 bg-blue-50 dark:bg-blue-900/10 p-3">
                                            <p className="text-[10px] font-bold text-blue-800 dark:text-blue-400 uppercase tracking-wider mb-1">Motivo: {selectedMotivoHelp.title}</p>
                                            <p className="text-xs text-blue-700/80 dark:text-blue-300/60 leading-relaxed">{selectedMotivoHelp.description}</p>
                                            <div className="mt-2 pt-2 border-t border-blue-200/30 dark:border-blue-800/20">
                                                <p className="text-[10px] font-bold text-blue-600 uppercase">Tip</p>
                                                <p className="text-[11px] text-blue-700 dark:text-blue-300/80 italic">{selectedMotivoHelp.tip}</p>
                                            </div>
                                        </div>
                                        <div className="rounded-lg border border-emerald-100 dark:border-emerald-800/30 bg-emerald-50 dark:bg-emerald-900/10 p-3">
                                            <p className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider mb-1">Modo: {selectedModoHelp.title}</p>
                                            {selectedModoHelp.required.length > 0 && <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/60">Clave: {selectedModoHelp.required.join(", ")}.</p>}
                                            <div className="mt-2 pt-2 border-t border-emerald-200/30 dark:border-emerald-800/20">
                                                <p className="text-[10px] font-bold text-emerald-600 uppercase">Tip</p>
                                                <p className="text-[11px] text-emerald-700 dark:text-emerald-300/80 italic">{selectedModoHelp.tip}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 bg-gray-50 dark:bg-slate-800/50 rounded-lg border dark:border-transparent">
                                        {([
                                            { name: 'retornoVehiculoVacio', label: 'Retorno Vehículo Vacío', checked: formValues.retornoVehiculoVacio },
                                            { name: 'transbordoProgramado', label: 'Transbordo Programado', checked: formValues.transbordoProgramado },
                                            { name: 'retornoEnvasesVacios', label: 'Retorno Envases Vacíos', checked: formValues.retornoEnvasesVacios },
                                            ...(isGuiaTransportista || ['08', '09', '19'].includes(formValues.tipoTraslado) ? [{ name: 'trasladoTotal', label: 'Traslado Total (DAM/DS)', checked: formValues.trasladoTotal }] : []),
                                            ...(!isGuiaTransportista ? [{ name: 'vehiculoM1oL', label: 'Vehículos Categoría M1 o L', checked: formValues.vehiculoM1oL }] : []),
                                            ...(isGuiaTransportista ? [{ name: 'transporteSubcontratado', label: 'Transporte subcontratado', checked: formValues.transporteSubcontratado }] : []),
                                            ...(formValues.modoTransporte === '01' && !isGuiaTransportista ? [{ name: 'datosTransportista', label: 'Datos del transportista (vehículo y conductor)', checked: formValues.datosTransportista }] : []),
                                        ] as { name: string; label: string; checked?: boolean }[]).map(flag => (
                                            <label key={flag.name} className="flex items-center space-x-2 cursor-pointer group">
                                                <input type="checkbox" name={flag.name} checked={!!flag.checked} onChange={handleChange} className="rounded border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700" />
                                                <span className="text-xs text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">{flag.label}</span>
                                            </label>
                                        ))}
                                    </div>

                                    {isGuiaTransportista && (
                                        <div className="mt-3 space-y-3">
                                            {formValues.transporteSubcontratado && (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div className="flex items-end gap-2">
                                                        <div className="flex-1">
                                                            <InputPro autocomplete="off" label="RUC de la empresa que subcontrata" name="subcontratadorNumDoc" value={formValues.subcontratadorNumDoc || ""} onChange={handleChange} isLabel placeholder="11 dígitos" />
                                                        </div>
                                                        <Button onlyIcon outline color="primary" title="Buscar empresa" onClick={() => handleBuscarDocumento('subcontratador')}>
                                                            <Icon icon="solar:magnifer-bold" className="text-base" />
                                                        </Button>
                                                    </div>
                                                    <InputPro autocomplete="off" label="Razón social de la empresa que subcontrata" name="subcontratadorRazonSocial" value={formValues.subcontratadorRazonSocial || ""} onChange={handleChange} isLabel />
                                                </div>
                                            )}
                                            <label className="flex items-center gap-3 text-xs text-gray-700 dark:text-gray-300">
                                                <span className="font-semibold">Flete pagado por</span>
                                                <select
                                                    name="pagadorFlete"
                                                    value={formValues.pagadorFlete || "REMITENTE"}
                                                    onChange={handleChange}
                                                    className="rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                                                >
                                                    <option value="REMITENTE">Remitente</option>
                                                    <option value="SUBCONTRATADOR">Empresa que subcontrata</option>
                                                </select>
                                            </label>
                                        </div>
                                    )}
                                </div>

                                {isGuiaTransportista && (
                                    <div className="p-3 rounded-xl border border-blue-100 dark:border-blue-800/30 bg-blue-50/50 dark:bg-blue-900/10 flex items-start gap-2">
                                        <Icon icon="solar:shield-warning-bold-duotone" className="text-blue-600 dark:text-blue-400 text-lg mt-0.5 shrink-0" />
                                        <p className="text-xs text-blue-800/80 dark:text-blue-300/60">
                                            Para guía <strong>TRANSPORTISTA</strong> deberás completar datos de transportista, conductor, vehículo y TUC en el Paso 3.
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ── PASO 2: PARTICIPANTES ── */}
                        {currentStep === 2 && (
                            <div className="space-y-5 animate-in fade-in duration-300">
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-900/20 flex items-center justify-center shrink-0">
                                        <Icon icon="solar:users-group-two-rounded-bold-duotone" className="text-sky-600 dark:text-sky-400 text-xl" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-gray-900 dark:text-white">Participantes</h3>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Remitente (tu empresa), destinatario y comprador si aplica</p>
                                    </div>
                                </div>

                                <div className="p-3 rounded-xl border border-emerald-100 dark:border-emerald-800/30 bg-emerald-50/50 dark:bg-emerald-900/10">
                                    <p className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                        <Icon icon="solar:building-bold-duotone" /> Remitente — Tu empresa
                                    </p>
                                    <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">{formValues.remitenteRazonSocial}</p>
                                    <p className="text-xs text-emerald-700 dark:text-emerald-400">RUC: {formValues.remitenteRuc} · {formValues.remitenteDireccion}</p>
                                </div>

                                <div className="p-4 rounded-xl border border-gray-100 dark:border-transparent bg-white dark:bg-[#111827]">
                                    <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-1 flex items-center gap-2">
                                        <Icon icon="solar:user-bold-duotone" className="text-sky-600 dark:text-sky-400" />
                                        {isCompra ? "Datos del Proveedor" : "Datos del Destinatario"}
                                    </h3>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                                        {isCompra ? "En motivo COMPRA, registra al proveedor origen de los bienes."
                                            : isTrasladoMismaEmpresa ? "En traslado entre establecimientos, el destinatario es tu propia empresa."
                                            : "Busca a tu cliente por nombre o documento, o ingresa un DNI/RUC nuevo y la razón social se completa sola."}
                                    </p>

                                    {!isTrasladoMismaEmpresa && (
                                        <div className="relative mb-4">
                                            <Icon icon="solar:magnifer-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                data-testid="guia-buscar-cliente"
                                                autoComplete="off"
                                                value={busquedaCliente}
                                                onChange={(e) => { setBusquedaCliente(e.target.value); setVerSugClientes(true); }}
                                                onFocus={() => setVerSugClientes(true)}
                                                onBlur={() => setTimeout(() => setVerSugClientes(false), 150)}
                                                placeholder={isCompra ? "Buscar proveedor registrado: nombre, RUC o DNI" : "Buscar cliente registrado: nombre, RUC o DNI"}
                                                className="h-10 w-full rounded-lg border border-sky-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100 dark:border-sky-800/40 dark:bg-slate-800 dark:focus:ring-sky-900/30"
                                            />
                                            {verSugClientes && busquedaCliente.trim().length >= MIN_BUSQUEDA_CLIENTE && (
                                                <ul data-testid="guia-sug-clientes" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-[#111827]">
                                                    {clientesEncontrados.map((c) => (
                                                        <li key={c.id}>
                                                            <button type="button" onMouseDown={(e) => { e.preventDefault(); elegirCliente(c); }}
                                                                className="w-full px-3 py-2 text-left hover:bg-sky-50 dark:hover:bg-slate-800">
                                                                <span className="block text-xs font-semibold text-gray-800 dark:text-gray-100">
                                                                    {c.nombre}{c.alias ? ` · ${c.alias}` : ''}
                                                                </span>
                                                                <span className="block text-[11px] text-gray-500">
                                                                    {c.nroDoc}{c.direccion ? ` · ${c.direccion}` : ''}
                                                                </span>
                                                            </button>
                                                        </li>
                                                    ))}
                                                    {clientesEncontrados.length === 0 && (
                                                        <li className="px-3 py-2 text-xs text-gray-500">
                                                            {buscandoClientes ? 'Buscando…' : 'Sin coincidencias. Escribe el DNI o RUC abajo para un cliente nuevo.'}
                                                        </li>
                                                    )}
                                                </ul>
                                            )}
                                        </div>
                                    )}

                                    {isCompra && (
                                        <div className="mb-4 p-3 rounded-lg border border-amber-200 dark:border-amber-800/30 bg-amber-50 dark:bg-amber-900/10 text-sm">
                                            <p className="font-semibold text-amber-900 dark:text-amber-300">Destinatario real (SUNAT)</p>
                                            <p className="text-amber-800 dark:text-white">{auth?.empresa?.razonSocial || formValues.remitenteRazonSocial}</p>
                                            <p className="text-amber-700 dark:text-gray-400">{auth?.empresa?.ruc || formValues.remitenteRuc}</p>
                                        </div>
                                    )}

                                    {isTrasladoMismaEmpresa && (
                                        <div className="mb-4 p-3 rounded-lg border border-blue-200 dark:border-blue-800/30 bg-blue-50 dark:bg-blue-900/10 text-sm flex items-start gap-2">
                                            <Icon icon="solar:lock-bold-duotone" className="text-blue-600 dark:text-blue-400 text-lg mt-0.5 shrink-0" />
                                            <div>
                                                <p className="font-semibold text-blue-900 dark:text-blue-300">Destinatario bloqueado — misma empresa</p>
                                                <p className="text-blue-800 dark:text-white mt-0.5">{auth?.empresa?.razonSocial} — RUC: {auth?.empresa?.ruc}</p>
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <Select
                                            label={isCompra ? "Tipo Doc. Proveedor" : "Tipo Doc."}
                                            options={TIPO_DOC_OPTIONS}
                                            name="destinatarioTipoDoc"
                                            id="destinatarioTipoDoc"
                                            value={TIPO_DOC_OPTIONS.find(o => o.id === formValues.destinatarioTipoDoc)?.value || ""}
                                            defaultValue={formValues.destinatarioTipoDoc}
                                            onChange={isTrasladoMismaEmpresa ? () => {} : handleSelectChange}
                                            withLabel
                                            error={null}
                                            disabled={isTrasladoMismaEmpresa}
                                        />
                                        <div className="flex items-end gap-2">
                                            <div className="flex-1">
                                                <InputPro autocomplete="off" label={isCompra ? "RUC/DNI Proveedor" : "Número Documento"} name="destinatarioNumDoc" value={formValues.destinatarioNumDoc} onChange={handleChange} isLabel placeholder={isCompra ? "Documento del proveedor" : "DNI o RUC"} disabled={isTrasladoMismaEmpresa} />
                                            </div>
                                            <Button
                                                onlyIcon
                                                outline
                                                color="primary"
                                                title="Buscar documento"
                                                disabled={isTrasladoMismaEmpresa}
                                                onClick={() => handleBuscarDocumento('destinatario')}
                                            >
                                                <Icon icon="solar:magnifer-bold" className="text-base" />
                                            </Button>
                                        </div>
                                        <InputPro autocomplete="off" label={isCompra ? "Razón Social Proveedor" : "Razón Social / Nombre"} name="destinatarioRazonSocial" value={formValues.destinatarioRazonSocial} onChange={handleChange} isLabel disabled={isTrasladoMismaEmpresa} />
                                    </div>
                                    {!isTrasladoMismaEmpresa && <p className="text-xs text-gray-400 mt-2">{destinatarioDocHint}</p>}
                                </div>

                                {formValues.tipoTraslado === '03' && (
                                    <div className="p-4 rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-[#111827]">
                                        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">Comprador</h4>
                                        <p className="text-xs text-gray-400 mb-3">En una venta con entrega a terceros, el destinatario recibe y el comprador es a quien le vendiste. SUNAT pide los dos.</p>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="flex items-end gap-2">
                                                <div className="flex-1">
                                                    <InputPro autocomplete="off" label="RUC/DNI del comprador" name="compradorNumDoc" value={formValues.compradorNumDoc || ""} onChange={handleChange} isLabel placeholder="DNI o RUC" />
                                                </div>
                                                <Button onlyIcon outline color="primary" title="Buscar comprador" onClick={() => handleBuscarDocumento('comprador')}>
                                                    <Icon icon="solar:magnifer-bold" className="text-base" />
                                                </Button>
                                            </div>
                                            <InputPro autocomplete="off" label="Nombre / razón social del comprador" name="compradorRazonSocial" value={formValues.compradorRazonSocial || ""} onChange={handleChange} isLabel />
                                        </div>
                                    </div>
                                )}

                                {isGuiaTransportista && (
                                    <div className="p-4 rounded-xl border border-orange-200 dark:border-orange-800/30 bg-orange-50/40 dark:bg-orange-900/10">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Icon icon="solar:box-bold-duotone" className="text-orange-600 dark:text-orange-400 text-xl" />
                                            <h3 className="text-sm font-bold text-orange-900 dark:text-orange-400 uppercase tracking-wide">Remitente de los bienes (GRE-T)</h3>
                                        </div>
                                        <p className="text-xs text-orange-800 dark:text-orange-300 mb-4">
                                            Empresa o persona que envía la carga. Puede ser diferente al transportista. Ingresa el RUC.
                                        </p>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="flex items-end gap-2">
                                                <div className="flex-1">
                                                    <InputPro autocomplete="off" label="RUC del remitente de bienes" name="greTRemitenteNumDoc" value={formValues.greTRemitenteNumDoc || ""} onChange={handleChange} isLabel placeholder="Ej: 20524076307" />
                                                </div>
                                                <Button
                                                    onlyIcon
                                                    outline
                                                    color="primary"
                                                    title="Buscar remitente"
                                                    onClick={() => handleBuscarDocumento('greTRemitente')}
                                                >
                                                    <Icon icon="solar:magnifer-bold" className="text-base" />
                                                </Button>
                                            </div>
                                            <InputPro autocomplete="off" label="Razón social del remitente" name="greTRemitenteRazonSocial" value={formValues.greTRemitenteRazonSocial || ""} onChange={handleChange} isLabel placeholder="Se completa al ingresar el RUC" />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ── PASO 3: RUTA Y TRANSPORTE ── */}
                        {currentStep === 3 && (
                            <div className="space-y-5 animate-in fade-in duration-300">
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center shrink-0">
                                        <Icon icon="solar:route-bold-duotone" className="text-emerald-600 dark:text-emerald-400 text-xl" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-gray-900 dark:text-white">Ruta y Transporte</h3>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Puntos de partida/llegada y datos del transportista o conductor</p>
                                    </div>
                                </div>

                                {isTrasladoMismaEmpresa && !isGuiaTransportista && (
                                    <div className="p-4 rounded-xl border border-violet-200 dark:border-violet-900/50 bg-violet-50/60 dark:bg-violet-950/20">
                                        <h4 className="text-sm font-bold text-violet-800 dark:text-violet-300 mb-1 flex items-center gap-2">
                                            <Icon icon="solar:transfer-horizontal-bold-duotone" className="text-base" />
                                            Traslado entre tus sedes
                                        </h4>
                                        <p className="text-xs text-violet-700/80 dark:text-violet-300/70 mb-3">
                                            Elige de qué sede sale y a cuál llega: la partida y la llegada se llenan con los datos de cada sede y, al guardar la guía, el stock pasa de una a la otra.
                                        </p>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {([
                                                { punto: 'partida', label: 'Sede de origen', valor: formValues.sedeOrigenId, vacio: 'Elige la sede de origen' },
                                                { punto: 'llegada', label: 'Sede de destino', valor: formValues.sedeDestinoId, vacio: 'Otro local (no mueve stock)' },
                                            ] as const).map(({ punto, label, valor, vacio }) => (
                                                <label key={punto} className="block">
                                                    <span className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">{label}</span>
                                                    <select
                                                        data-testid={`guia-sede-${punto}`}
                                                        value={valor ? String(valor) : ''}
                                                        disabled={editandoTrasladoHecho && guiaToEdit?.estadoSunat === 'EMITIDO'}
                                                        onChange={(e) => elegirSede(punto, e.target.value)}
                                                        className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#0F1117] px-3 py-2.5 text-sm text-gray-800 dark:text-gray-100 outline-none focus:border-violet-400"
                                                    >
                                                        <option value="">{vacio}</option>
                                                        {sedesActivas
                                                            .filter(x => x.id !== Number(punto === 'partida' ? formValues.sedeDestinoId : formValues.sedeOrigenId))
                                                            .map(x => (
                                                                <option key={x.id} value={x.id}>{x.nombre}{x.esPrincipal ? ' (principal)' : ''}</option>
                                                            ))}
                                                    </select>
                                                </label>
                                            ))}
                                        </div>
                                        <div className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2 text-xs ${mueveStock ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300'}`}>
                                            <Icon icon={mueveStock ? 'solar:box-minimalistic-bold' : 'solar:info-circle-bold'} className="mt-0.5 flex-none text-sm" />
                                            {mueveStock ? (
                                                <span>Al guardar, los productos de la guía salen de <b>{sedeOrigenSel!.nombre}</b> y entran a <b>{sedeDestinoSel!.nombre}</b>. Si eliminas la guía, el stock vuelve.</span>
                                            ) : (
                                                <span>Sin sede de destino la guía no mueve stock (por ejemplo, si llevas la mercadería a un local que no está registrado como sede).</span>
                                            )}
                                        </div>
                                        {mueveStock && (!sedeOrigenSel!.ubigeo || !sedeDestinoSel!.ubigeo) && (
                                            <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">
                                                Tip: registra el ubigeo y el código SUNAT de cada sede en Sedes y Almacenes para que la ruta se llene sola.
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 rounded-xl border border-gray-100 dark:border-transparent bg-white dark:bg-[#111827]">
                                        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
                                            <Icon icon="solar:map-point-bold-duotone" className="text-blue-500 text-base" />
                                            Punto de Partida
                                        </h4>
                                        <div className="space-y-3">
                                            <SelectUbigeo label="Ubigeo Partida" name="partidaUbigeo" id="partidaUbigeo" options={ubigeos} onChange={handleSelectChange} value={getUbigeoText(formValues.partidaUbigeo)} defaultValue={getUbigeoText(formValues.partidaUbigeo)} isSearch />
                                            <InputPro autocomplete="off" label="Dirección Partida" name="partidaDireccion" value={formValues.partidaDireccion} onChange={handleChange} isLabel />
                                            {!isTrasladoMismaEmpresa && sugerencias.partidas.length > 0 && (
                                                <div data-testid="guia-partidas-usadas">
                                                    <p className="mb-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">Direcciones usadas antes</p>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {sugerencias.partidas.slice(0, 5).map((p) => {
                                                            const activa = p.ubigeo === formValues.partidaUbigeo && p.direccion.trim().toUpperCase() === String(formValues.partidaDireccion || '').trim().toUpperCase();
                                                            return (
                                                                <button key={`${p.ubigeo}|${p.direccion}`} type="button" onClick={() => usarPartida(p)} title={`${p.direccion} · ${getUbigeoText(p.ubigeo)}`}
                                                                    className={`max-w-full truncate rounded-full border px-2.5 py-1 text-[11px] ${activa ? 'border-blue-400 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-900/30 dark:text-blue-300' : 'border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:text-gray-300'}`}>
                                                                    {p.direccion}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                            <InputPro autocomplete="off" label="Cód. Establecimiento" name="partidaCodigoEstablecimiento" value={formValues.partidaCodigoEstablecimiento || ""} onChange={handleChange} isLabel />
                                            <p className="-mt-1 text-[11px] text-gray-400">0000 = domicilio fiscal. Usa otro solo si ese local está registrado como anexo de tu RUC en SUNAT.</p>
                                        </div>
                                    </div>
                                    <div className="p-4 rounded-xl border border-gray-100 dark:border-transparent bg-white dark:bg-[#111827]">
                                        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
                                            <Icon icon="solar:map-point-wave-bold-duotone" className="text-emerald-500 text-base" />
                                            Punto de Llegada
                                        </h4>
                                        <div className="space-y-3">
                                            <SelectUbigeo label="Ubigeo Llegada" name="llegadaUbigeo" id="llegadaUbigeo" options={ubigeos} onChange={handleSelectChange} value={getUbigeoText(formValues.llegadaUbigeo)} defaultValue={getUbigeoText(formValues.llegadaUbigeo)} isSearch />
                                            <InputPro autocomplete="off" label="Dirección Llegada" name="llegadaDireccion" value={formValues.llegadaDireccion} onChange={handleChange} isLabel />
                                            {!isTrasladoMismaEmpresa && dirsDestinatario.length > 0 && (
                                                <div data-testid="guia-direcciones-destinatario">
                                                    <p className="mb-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">Direcciones del destinatario</p>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {dirsDestinatario.map((d) => {
                                                            const activa = d.direccion.trim().toUpperCase() === String(formValues.llegadaDireccion || '').trim().toUpperCase();
                                                            return (
                                                                <button key={`${d.id ?? 'fiscal'}`} type="button" onClick={() => usarDireccionCliente(d)} title={`${d.direccion}${d.ubigeo ? ` · ${getUbigeoText(d.ubigeo)}` : ''}`}
                                                                    className={`max-w-full truncate rounded-full border px-2.5 py-1 text-[11px] ${activa ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-900/30 dark:text-emerald-300' : 'border-gray-200 text-gray-600 hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:text-gray-300'}`}>
                                                                    <b>{d.etiqueta || 'Dirección'}:</b> {d.direccion}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                            {!isTrasladoMismaEmpresa && llegadasSugeridas.length > 0 && (
                                                <div data-testid="guia-llegadas-usadas">
                                                    <p className="mb-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">Direcciones usadas antes</p>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {llegadasSugeridas.map((l) => {
                                                            const activa = l.ubigeo === formValues.llegadaUbigeo && l.direccion.trim().toUpperCase() === String(formValues.llegadaDireccion || '').trim().toUpperCase();
                                                            const deEste = l.destinatarios.includes(String(formValues.destinatarioNumDoc || '').trim());
                                                            return (
                                                                <button key={`${l.ubigeo}|${l.direccion}`} type="button" onClick={() => usarLlegada(l)} title={`${l.direccion} · ${getUbigeoText(l.ubigeo)}${deEste ? ' · usada con este destinatario' : ''}`}
                                                                    className={`max-w-full truncate rounded-full border px-2.5 py-1 text-[11px] ${activa ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-900/30 dark:text-emerald-300' : 'border-gray-200 text-gray-600 hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:text-gray-300'}`}>
                                                                    {deEste && <Icon icon="solar:user-check-bold" className="mr-1 inline text-emerald-500" />}
                                                                    {l.direccion}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                            <InputPro autocomplete="off" label="Cód. Establecimiento" name="llegadaCodigoEstablecimiento" value={formValues.llegadaCodigoEstablecimiento || ""} onChange={handleChange} isLabel />
                                        </div>
                                    </div>
                                </div>

                                {(formValues.modoTransporte === "01" || isGuiaTransportista) && (
                                    <div className="p-4 rounded-xl border border-blue-100 dark:border-blue-800/30 bg-blue-50/30 dark:bg-blue-900/10">
                                        <h4 className="text-sm font-bold text-blue-900 dark:text-blue-400 mb-3 flex items-center gap-2">
                                            <Icon icon="solar:delivery-bold-duotone" />
                                            Datos del Transportista
                                        </h4>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <div className="flex items-end gap-2">
                                                <div className="relative flex-1">
                                                    <InputPro autocomplete="off" label="RUC Transportista" name="transportistaRuc" value={formValues.transportistaRuc || ""}
                                                        placeholder={sugerencias.transportistas.length ? "RUC o nombre de uno ya usado" : undefined}
                                                        onChange={(e) => { handleChange(e); setVerSugTransportista(true); }}
                                                        onClick={() => setVerSugTransportista(true)}
                                                        handleOnBlur={() => setTimeout(() => setVerSugTransportista(false), 150)}
                                                        isLabel />
                                                    {verSugTransportista && transportistasFiltrados.length > 0 && (
                                                        <ul data-testid="guia-sug-transportistas" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-[#111827]">
                                                            <li className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Usados antes</li>
                                                            {transportistasFiltrados.map((t) => (
                                                                <li key={t.ruc}>
                                                                    <button type="button" onMouseDown={(e) => { e.preventDefault(); elegirTransportista(t); }}
                                                                        className="w-full px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-slate-800">
                                                                        <span className="block text-xs font-semibold text-gray-800 dark:text-gray-100">{t.razonSocial || 'Sin razón social'}</span>
                                                                        <span className="block text-[11px] text-gray-500">RUC {t.ruc}{t.mtc ? ` · MTC ${t.mtc}` : ''}</span>
                                                                    </button>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    )}
                                                </div>
                                                <Button
                                                    onlyIcon
                                                    outline
                                                    color="primary"
                                                    title="Buscar transportista"
                                                    onClick={() => handleBuscarDocumento('transportista')}
                                                >
                                                    <Icon icon="solar:magnifer-bold" className="text-base" />
                                                </Button>
                                            </div>
                                            <InputPro autocomplete="off" label="Razón Social Transportista" name="transportistaRazonSocial" value={formValues.transportistaRazonSocial || ""} onChange={handleChange} isLabel />
                                            <InputPro autocomplete="off" label="Registro MTC (GRE-T)" name="transportistaMTC" value={formValues.transportistaMTC || ""} onChange={handleChange} isLabel />
                                        </div>
                                    </div>
                                )}

                                {formValues.modoTransporte === "02" && formValues.vehiculoM1oL && !isGuiaTransportista && (
                                    <div className="p-3 rounded-xl border border-blue-100 dark:border-blue-800/30 bg-blue-50/50 dark:bg-blue-900/10 flex items-start gap-2">
                                        <Icon icon="solar:info-circle-bold-duotone" className="text-blue-600 dark:text-blue-400 text-lg mt-0.5 shrink-0" />
                                        <p className="text-xs text-blue-800/80 dark:text-blue-300/60">
                                            Vehículos categoría <strong>M1 o L</strong> (auto ligero o moto/mototaxi): SUNAT no exige placa ni datos del conductor para este traslado.
                                        </p>
                                    </div>
                                )}

                                {((formValues.modoTransporte === "02" && !formValues.vehiculoM1oL) || (formValues.modoTransporte === "01" && formValues.datosTransportista) || isGuiaTransportista) && (
                                    <div className="p-4 rounded-xl border border-emerald-100 dark:border-emerald-800/30 bg-emerald-50/30 dark:bg-emerald-900/10">
                                        <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-400 mb-3 flex items-center gap-2">
                                            <Icon icon="solar:bus-bold-duotone" />
                                            Vehículo y Conductor
                                        </h4>
                                        {hayTransporteGuardado && (
                                            <div className="relative mb-4">
                                                <Icon icon="solar:magnifer-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input
                                                    data-testid="guia-buscar-transporte"
                                                    autoComplete="off"
                                                    value={busquedaTransporte}
                                                    onChange={(e) => { setBusquedaTransporte(e.target.value); setVerSugTransporte(true); }}
                                                    onFocus={() => setVerSugTransporte(true)}
                                                    onBlur={() => setTimeout(() => setVerSugTransporte(false), 150)}
                                                    placeholder="Buscar vehículo o conductor guardado: placa, nombre o DNI"
                                                    className="h-10 w-full rounded-lg border border-emerald-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 dark:border-emerald-800/40 dark:bg-slate-800 dark:focus:ring-emerald-900/30"
                                                />
                                                {verSugTransporte && (transporteFiltrado.vehiculos.length > 0 || transporteFiltrado.conductores.length > 0) && (
                                                    <ul data-testid="guia-sug-transporte" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-[#111827]">
                                                        {transporteFiltrado.vehiculos.length > 0 && (
                                                            <li className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Vehículos</li>
                                                        )}
                                                        {transporteFiltrado.vehiculos.map((v) => {
                                                            const chofer = v.conductorHabitual && sugerencias.conductores?.find(c => c.numDoc === v.conductorHabitual);
                                                            return (
                                                                <li key={`v-${v.placa}`}>
                                                                    <button type="button" onMouseDown={(e) => { e.preventDefault(); elegirVehiculo(v); }}
                                                                        className="w-full px-3 py-2 text-left hover:bg-emerald-50 dark:hover:bg-slate-800">
                                                                        <span className="block text-xs font-semibold text-gray-800 dark:text-gray-100">
                                                                            <Icon icon="solar:bus-linear" className="mr-1 inline text-emerald-600" />{v.placa}{v.descripcion ? ` · ${v.descripcion}` : ''}
                                                                        </span>
                                                                        <span className="block text-[11px] text-gray-500">
                                                                            {v.autorizacion ? `TUC ${v.autorizacion}` : 'Sin TUC'}
                                                                            {chofer ? ` · suele manejarlo ${chofer.nombres} ${chofer.apellidos}`.trimEnd() : ''}
                                                                            {v.veces > 0 ? ` · ${v.veces} guía${v.veces === 1 ? '' : 's'}` : ' · de Logística'}
                                                                        </span>
                                                                    </button>
                                                                </li>
                                                            );
                                                        })}
                                                        {transporteFiltrado.conductores.length > 0 && (
                                                            <li className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Conductores</li>
                                                        )}
                                                        {transporteFiltrado.conductores.map((c) => (
                                                            <li key={`c-${c.numDoc}`}>
                                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); elegirConductor(c); }}
                                                                    className="w-full px-3 py-2 text-left hover:bg-emerald-50 dark:hover:bg-slate-800">
                                                                    <span className="block text-xs font-semibold text-gray-800 dark:text-gray-100">
                                                                        <Icon icon="solar:user-id-linear" className="mr-1 inline text-emerald-600" />{`${c.nombres} ${c.apellidos}`.trim() || 'Sin nombre'}
                                                                    </span>
                                                                    <span className="block text-[11px] text-gray-500">
                                                                        DNI {c.numDoc}{c.licencia ? ` · Licencia ${c.licencia}` : ' · sin licencia'}
                                                                        {c.veces > 0 ? ` · ${c.veces} guía${c.veces === 1 ? '' : 's'}` : ' · de Logística'}
                                                                    </span>
                                                                </button>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>
                                        )}
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <CampoPlaca label="Placa Vehículo" name="vehiculoPlaca" value={formValues.vehiculoPlaca}
                                                onChange={(placa) => setFormValues((prev: any) => ({ ...prev, vehiculoPlaca: placa }))} />
                                            <InputPro autocomplete="off" label="TUC / Autorización" name="vehiculoAutorizacion" value={formValues.vehiculoAutorizacion || ""} onChange={handleChange} isLabel />
                                            <InputPro autocomplete="off" label="DNI Conductor" name="conductorNumDoc" value={formValues.conductorNumDoc || ""} onChange={handleChange} isLabel />
                                            <InputPro autocomplete="off" label="Nombres Conductor" name="conductorNombre" value={formValues.conductorNombre || ""} onChange={handleChange} isLabel />
                                            <InputPro autocomplete="off" label="Apellidos Conductor" name="conductorApellidos" value={formValues.conductorApellidos || ""} onChange={handleChange} isLabel />
                                            <InputPro autocomplete="off" label="N° Licencia (ej. Q43808239)" name="conductorLicencia" value={(formValues.conductorLicencia || "").toUpperCase()} onChange={handleChange} isLabel />
                                        </div>
                                        {/* ── Bloque 2: lo que SUNAT imprime además del vehículo principal ── */}
                                        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <InputPro autocomplete="off" label="Entrega al transportista" name="fechaEntregaBienes" type="date" value={formValues.fechaEntregaBienes || ""} onChange={handleChange} isLabel />
                                            <InputPro autocomplete="off" label="N° autorización especial" name="vehiculoNroAutorizacion" value={formValues.vehiculoNroAutorizacion || ""} onChange={handleChange} isLabel />
                                            <InputPro autocomplete="off" label="Entidad emisora (ej. MTC)" name="vehiculoEntidadEmisora" value={formValues.vehiculoEntidadEmisora || ""} onChange={handleChange} isLabel />
                                        </div>

                                        <div className="mt-4 p-3 rounded-xl border border-gray-100 dark:border-slate-800">
                                            <h5 className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-2">VEHÍCULOS SECUNDARIOS</h5>
                                            {(formValues.vehiculosSecundarios || []).map((v: any, i: number) => (
                                                <div key={i} className="grid grid-cols-[1fr_1fr_40px] items-start gap-2 mb-2">
                                                    <CampoPlaca value={v.placa} name={`placaSecundaria${i}`} onChange={(placa) => setListaItem('vehiculosSecundarios', i, 'placa', placa)}
                                                        placeholder="Placa" className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                                                    <input value={v.tuce || ''} onChange={(e) => setListaItem('vehiculosSecundarios', i, 'tuce', e.target.value.toUpperCase())}
                                                        placeholder="TUCE (opcional)" className="h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                                                    <button type="button" onClick={() => quitarDeLista('vehiculosSecundarios', i)} title="Quitar"
                                                        className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"><Icon icon="solar:trash-bin-trash-bold" /></button>
                                                </div>
                                            ))}
                                            <button type="button" onClick={() => agregarALista('vehiculosSecundarios', { placa: '', tuce: '' })}
                                                className="text-sm font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400 inline-flex items-center gap-1.5">
                                                <Icon icon="solar:add-square-bold" /> Agregar vehículo
                                            </button>
                                        </div>

                                        <div className="mt-3 p-3 rounded-xl border border-gray-100 dark:border-slate-800">
                                            <h5 className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-2">CONDUCTORES SECUNDARIOS</h5>
                                            {(formValues.conductoresSecundarios || []).map((c: any, i: number) => (
                                                <div key={i} className="grid grid-cols-[110px_1fr_1fr_120px_40px] gap-2 mb-2">
                                                    <input value={c.numDoc || ''} onChange={(e) => setListaItem('conductoresSecundarios', i, 'numDoc', e.target.value.replace(/\D/g, '').slice(0, 8))}
                                                        placeholder="DNI" className="h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                                                    <input value={c.nombres || ''} onChange={(e) => setListaItem('conductoresSecundarios', i, 'nombres', e.target.value.toUpperCase())}
                                                        placeholder="Nombres" className="h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                                                    <input value={c.apellidos || ''} onChange={(e) => setListaItem('conductoresSecundarios', i, 'apellidos', e.target.value.toUpperCase())}
                                                        placeholder="Apellidos" className="h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                                                    <input value={c.licencia || ''} onChange={(e) => setListaItem('conductoresSecundarios', i, 'licencia', e.target.value.toUpperCase())}
                                                        placeholder="Licencia" className="h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                                                    <button type="button" onClick={() => quitarDeLista('conductoresSecundarios', i)} title="Quitar"
                                                        className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"><Icon icon="solar:trash-bin-trash-bold" /></button>
                                                </div>
                                            ))}
                                            <button type="button" onClick={() => agregarALista('conductoresSecundarios', { tipoDoc: '1', numDoc: '', nombres: '', apellidos: '', licencia: '' })}
                                                className="text-sm font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400 inline-flex items-center gap-1.5">
                                                <Icon icon="solar:add-square-bold" /> Agregar conductor
                                            </button>
                                        </div>


                                    </div>
                                )}
                            </div>
                        )}

                        {/* ── PASO 4: BIENES Y OBSERVACIONES ── */}
                        {currentStep === 4 && (
                            <div className="space-y-5 animate-in fade-in duration-300">
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center shrink-0">
                                        <Icon icon="solar:box-bold-duotone" className="text-violet-600 dark:text-violet-400 text-xl" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-gray-900 dark:text-white">Bienes a Trasladar</h3>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Agrega productos manualmente o impórtalos desde una factura, nota de pedido o un Excel</p>
                                    </div>
                                </div>

                                {/* ── Importar datos (Factura / Excel) ── */}
                                <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border border-dashed border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/40 dark:bg-indigo-900/10">
                                    <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-300 flex items-center gap-1 mr-1">
                                        <Icon icon="solar:import-bold-duotone" /> Importar:
                                    </span>
                                    <Button type="button" size="sm" outline color="primary" onClick={() => setIsComprobanteModalOpen(true)}>
                                        <Icon icon="solar:bill-list-bold-duotone" className="mr-1" /> Desde Factura / Boleta
                                    </Button>
                                    <label className="inline-flex">
                                        <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleExcelImport} />
                                        <span className="inline-flex items-center cursor-pointer text-xs font-semibold px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors">
                                            <Icon icon="solar:file-download-bold-duotone" className="mr-1" /> Desde Excel
                                        </span>
                                    </label>
                                    <button type="button" onClick={() => void descargarPlantillaItems()} className="text-xs text-gray-500 dark:text-gray-400 underline underline-offset-2 hover:text-gray-700 dark:hover:text-gray-200">
                                        Descargar plantilla
                                    </button>
                                </div>

                                <div className="p-4 rounded-xl border border-gray-100 dark:border-transparent bg-white dark:bg-[#111827]">
                                    {!mueveStock && (
                                        <div className="mb-2 inline-flex rounded-lg bg-gray-100 p-0.5 dark:bg-slate-800" role="tablist" data-testid="gre-modo-item">
                                            {([[false, 'Del inventario', 'solar:box-bold-duotone'], [true, 'Ítem libre', 'solar:pen-new-square-bold-duotone']] as const).map(([libre, label, icono]) => (
                                                <button
                                                    key={label}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={modoLibre === libre}
                                                    onClick={() => {
                                                        setModoLibre(libre);
                                                        setNewItem({ cantidad: 1, unidadMedida: "NIU" });
                                                        setSelectedProductValue("");
                                                    }}
                                                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition ${
                                                        modoLibre === libre
                                                            ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-700 dark:text-white'
                                                            : 'text-gray-500 hover:text-gray-800 dark:text-gray-400'
                                                    }`}
                                                    data-testid={libre ? 'gre-item-libre' : 'gre-item-inventario'}
                                                >
                                                    <Icon icon={icono} className="text-sm" />
                                                    {label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {modoLibre && (
                                        <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                                            Para lo que no está en tu inventario (un servicio, un equipo del cliente). No mueve stock.
                                        </p>
                                    )}
                                    <div className="grid grid-cols-12 gap-3 mb-4 items-end p-3 rounded-xl border border-gray-100 dark:border-transparent bg-gray-50 dark:bg-slate-800/30">
                                        {modoLibre ? (
                                            <div className="col-span-12 md:col-span-6">
                                                <InputPro autocomplete="off" label="Descripción" name="newItem.descripcionLibre" value={newItem.descripcion || ""} onChange={(e) => setNewItem({ ...newItem, descripcion: e.target.value })} isLabel placeholder="Ej. Servicio de instalación de variador" />
                                            </div>
                                        ) : (
                                        <div className="col-span-12 md:col-span-6">
                                            <Select label="Producto" name="producto" value={selectedProductValue} options={productOptions} onChange={handleProductChange} isSearch handleGetData={handleProductSearch} withLabel error={null} placeholder="Buscar producto..." />
                                        </div>
                                        )}
                                        <div className="col-span-6 md:col-span-2">
                                            <InputPro autocomplete="off" type="number" label="Cantidad" name="newItem.cantidad" value={newItem.cantidad} onChange={(e) => setNewItem({ ...newItem, cantidad: Number(e.target.value) })} isLabel />
                                        </div>
                                        <div className="col-span-4 md:col-span-2">
                                            {modoLibre ? (
                                                <label className="block">
                                                    <span className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">Unidad</span>
                                                    <select
                                                        value={newItem.unidadMedida || "NIU"}
                                                        onChange={(e) => setNewItem({ ...newItem, unidadMedida: e.target.value })}
                                                        className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-100"
                                                        data-testid="gre-item-libre-unidad"
                                                    >
                                                        {UNIDADES_BIEN.map((u) => <option key={u.codigo} value={u.codigo}>{u.nombre} ({u.codigo})</option>)}
                                                    </select>
                                                </label>
                                            ) : (
                                            <InputPro autocomplete="off" label="Unidad" name="newItem.unidadMedida" value={newItem.unidadMedida || ""} onChange={(e) => setNewItem({ ...newItem, unidadMedida: e.target.value })} isLabel disabled />
                                            )}
                                        </div>
                                        <div className="col-span-2 md:col-span-2">
                                            <Button type="button" outline color="black" onClick={addItem} className="w-full justify-center">
                                                Agregar <Icon icon="solar:add-circle-bold" className="ml-1" />
                                            </Button>
                                        </div>
                                    </div>

                                    {formValues.detalles.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed border-gray-200 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-800/20">
                                            <Icon icon="solar:box-outline" className="text-4xl text-gray-300 dark:text-slate-600 mb-2" />
                                            <p className="text-sm text-gray-400 dark:text-slate-500">Aún no hay productos. Usa el buscador o "Ítem libre" para agregar.</p>
                                        </div>
                                    ) : (
                                        <div className="w-full overflow-x-auto border border-gray-100 dark:border-transparent rounded-xl bg-white dark:bg-[#111827]">
                                            <DataTable headerColumns={detallesTableColumns} bodyData={detallesTableData} actions={detallesTableActions} isCompact={false} />
                                        </div>
                                    )}
                                </div>

                                <div className="p-4 rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-[#111827]">
                                    <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
                                        <Icon icon="solar:document-text-bold-duotone" className="text-gray-500" />
                                        Documentos relacionados
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                                        La factura o boleta que origina el traslado. SUNAT la imprime en la guía y es lo que pide el fiscalizador en carretera.
                                        Si importaste el comprobante en el paso 1, ya viene puesta.
                                    </p>
                                    <p className="text-xs text-amber-700 dark:text-amber-400 mb-3">
                                        Para el motivo <b>Venta</b>, SUNAT solo acepta comprobantes de pago (factura, boleta, ticket) y guías.
                                        La constancia de detracción y la DAM las rechaza con el código 3352.
                                    </p>
                                    <div className="space-y-2">
                                        {(formValues.documentosRelacionados || []).map((doc: any, i: number) => (
                                            <div key={i} className="grid grid-cols-1 sm:grid-cols-[170px_1fr_150px_40px] gap-2 items-center">
                                                <select
                                                    value={doc.tipo || '01'}
                                                    onChange={(e) => setDocRelacionado(i, 'tipo', e.target.value)}
                                                    className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                                                >
                                                    {TIPOS_DOC_RELACIONADO.map((t) => (
                                                        <option key={t.id} value={t.id}>{t.label}</option>
                                                    ))}
                                                </select>
                                                <input
                                                    type="text"
                                                    value={doc.numero || ''}
                                                    onChange={(e) => setDocRelacionado(i, 'numero', e.target.value.toUpperCase())}
                                                    placeholder="F001-00008055"
                                                    className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                                                />
                                                <input
                                                    type="text"
                                                    value={doc.emisorNumDoc || ''}
                                                    onChange={(e) => setDocRelacionado(i, 'emisorNumDoc', e.target.value.replace(/\D/g, '').slice(0, 11))}
                                                    placeholder="RUC del emisor"
                                                    className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => quitarDocRelacionado(i)}
                                                    title="Quitar"
                                                    className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                                >
                                                    <Icon icon="solar:trash-bin-trash-bold" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={agregarDocRelacionado}
                                        className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400"
                                    >
                                        <Icon icon="solar:add-square-bold" /> Agregar documento
                                    </button>
                                </div>

<div className="p-4 rounded-xl border border-gray-100 dark:border-transparent bg-white dark:bg-[#111827]">
                                    <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
                                        <Icon icon="solar:notes-bold-duotone" className="text-gray-500" />
                                        Observaciones Adicionales
                                    </h4>
                                    <InputPro autocomplete="off" label={formValues.tipoTraslado === '13' ? "Notas (también es la descripción del motivo «Otros»)" : "Notas"} name="observaciones" value={formValues.observaciones || ""} onChange={handleChange} isLabel />
                                </div>

                                {!guiaToEdit?.id && origenId && shalomDisponible && (
                                    <label className="flex items-start gap-3 p-4 rounded-xl border border-red-100 dark:border-red-900/40 bg-red-50/40 dark:bg-red-900/10 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={generarShalom}
                                            onChange={(e) => setGenerarShalom(e.target.checked)}
                                            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                                        />
                                        <span className="text-sm text-gray-800 dark:text-gray-200">
                                            <span className="font-semibold">Generar también la guía Shalom</span>
                                            <span className="block text-xs text-gray-500 dark:text-gray-400">
                                                Con el envío coordinado de {importedRef || "este documento"}. Si todavía no tiene, te pedimos la agencia de destino y quién recibe.
                                            </span>
                                        </span>
                                    </label>
                                )}
                            </div>
                        )}

                        {/* ── Navegación ── */}
                        <div className="flex gap-3 justify-between pt-4 border-t border-gray-100 dark:border-slate-800">
                            <div>
                                {currentStep > 1 ? (
                                    <Button color="gray" type="button" onClick={handleBack}>
                                        <Icon icon="solar:arrow-left-bold" className="mr-1" /> Anterior
                                    </Button>
                                ) : (
                                    <Button color="gray" type="button" onClick={onClose} disabled={isSubmitting}>Cancelar</Button>
                                )}
                            </div>
                            <Button color="indigo" type="button" onClick={handleNext} disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <><Icon icon="svg-spinners:ring-resize" className="mr-2" />Guardando...</>
                                ) : currentStep < TOTAL_STEPS ? (
                                    <>Siguiente <Icon icon="solar:arrow-right-bold" className="ml-1" /></>
                                ) : (
                                    <><Icon icon="solar:diskette-bold" className="mr-2" />{guiaToEdit?.id ? "Actualizar Guía" : "Generar Guía"}</>
                                )}
                            </Button>
                        </div>
                    </div>
                </form>
            </Modal>

            {despachoShalomId && (
                <EditarDespachoModal
                    comprobanteId={despachoShalomId}
                    onClose={cerrarTrasShalom}
                    onSuccess={() => { void crearGuiaShalom(despachoShalomId); }}
                />
            )}

            <ComprobanteSearchModal
                isOpen={isComprobanteModalOpen}
                onClose={() => setIsComprobanteModalOpen(false)}
                onSelect={handleImportComprobante}
            />

            <Modal
                isOpenModal={isEditQtyModalOpen}
                closeModal={() => { setIsEditQtyModalOpen(false); setEditingQtyIndex(null); }}
                title="Editar cantidad y unidad"
                width="420px"
                position="center"
                icon="solar:pen-2-bold"
            >
                <div className="p-5 space-y-4 bg-white dark:bg-[#111827] rounded-b-2xl">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Ajusta la cantidad y la unidad del bien. Si lo trasladas por peso, elige Kilogramo y el peso total se calcula solo. Este cambio no guarda aún la guía.</p>
                    <div className="grid grid-cols-2 gap-3">
                        <InputPro autocomplete="off" label="Cantidad" name="editingQtyValue" type="number" value={editingQtyValue} onChange={(e) => setEditingQtyValue(Number(e.target.value))} isLabel />
                        <label className="block">
                            <span className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">Unidad</span>
                            <select data-testid="guia-item-unidad" value={editingUnidad} onChange={(e) => setEditingUnidad(e.target.value)}
                                className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-100">
                                {!UNIDADES_BIEN.some(u => u.codigo === editingUnidad) && <option value={editingUnidad}>{editingUnidad}</option>}
                                {UNIDADES_BIEN.map(u => <option key={u.codigo} value={u.codigo}>{u.nombre} ({u.codigo})</option>)}
                            </select>
                        </label>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                        <Button color="gray" onClick={() => { setIsEditQtyModalOpen(false); setEditingQtyIndex(null); }}>Cancelar</Button>
                        <Button color="primary" onClick={handleSaveEditCantidad}>Guardar</Button>
                    </div>
                </div>
            </Modal>
        </>
    );
};

export default ModalGuiaRemision;
