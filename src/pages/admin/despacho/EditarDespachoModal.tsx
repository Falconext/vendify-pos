import { Icon } from "@iconify/react";
import { useRestriccionesAsesor } from '@/utils/asesorComercial';
import { useState, useEffect, useRef } from "react";
import { Calendar } from "@/components/Date";
import Select from "@/components/Select";
import moment from "moment";
import apiClient from "@/utils/apiClient";
import { enviarEnlaceDatosCliente } from './enlaceDatosCliente';
import useAlertStore from "@/zustand/alert";
import { useExtentionsStore } from '@/zustand/extentions';
import { TIPOS_VENTA_REPARTO, FORMAS_PAGO_COBRO, filtrarDistritos, cobraEnDestinoReparto } from './repartoPropio';
import PersonaRepartidorSelect from './PersonaRepartidorSelect';
import { useRepartidoresStore } from "@/zustand/repartidores";
import { ShalomAgenciaSelect } from "@/components/ShalomAgenciaSelect";
import { ShalomProductoSelect } from "@/components/ShalomProductoSelect";
import { OlvaAgenciaSelect } from "@/components/OlvaAgenciaSelect";
import { shalomService, mensajeErrorShalom, type ShalomProducto } from "@/services/shalom.service";
import { olvaService, mensajeErrorOlva } from "@/services/olva.service";
import { EstablecimientoCombobox } from "@/components/EstablecimientoCombobox";
import { GuiaRemisionDespacho } from '@/components/GuiaRemisionDespacho';
import { GuiaCourierEstado, type GuiaPendienteInfo } from '@/components/GuiaCourierEstado';
import { GuiaAsistidaShalom } from './GuiaAsistidaShalom';
import { nombreTamanoShalom } from './datosGuiaAsistida';
import { esCaidaCourier } from '@/utils/rastreoPublico';
import { guardarGreConGuia, leerGreConGuia } from '@/services/guiaDespacho.service';
import { useAuthStore } from '@/zustand/auth';
import OtraAgenciaCard, { OTRA_AGENCIA } from '@/features/admin/facturacion/components/OtraAgenciaCard';
import { tieneOpcionVenta } from '@/utils/opcionesVentaEmpresa';
import { hasPermission, type IUserPermissions } from '@/utils/permissions';
import { AVISO_DATOS_COURIER_PROTEGIDOS, esDatosCourierProtegidos } from '@/utils/datosCourierProtegidos';
import { CamposDomicilio, distritoBorrado, distritoElegido } from './CamposDomicilio';
import { ETIQUETA_TIPO_ENVIO, TIPOS_ENVIO } from './direccionDomicilio';
import { useDireccionDeCliente } from './useDireccionDeCliente';
import { usePaqueteSugerido } from '@/features/admin/facturacion/paqueteSugerido';
import { PaqueteSugeridoNota } from '@/features/admin/facturacion/components/PaqueteSugeridoNota';
import { esEnvioPesoMedidas } from '@/utils/envioPesoMedidas';

export const COURIERS = [
    { value: 'SHALOM_PRO', label: 'Shalom PRO' },
    { value: 'SHALOM_COD', label: 'Shalom COD' },
    { value: 'OLVA', label: 'Olva Courier' },
    { value: 'URBANO', label: 'Urbano Express' },
    { value: 'CRUZ_SUR', label: 'Cruz del Sur' },
    // Cavassa, Emtrafesa… (OtraAgenciaCard): el nombre se escribe en el envío.
    { value: OTRA_AGENCIA, label: 'Otra agencia' },
    { value: 'PROPIOS', label: 'Reparto propio' },
    { value: 'OTRO', label: 'Otro' },
];

export const TURNOS = [
    { value: 'MANANA', label: 'Mañana' },
    { value: 'TARDE', label: 'Tarde' },
    { value: 'NOCHE', label: 'Noche' },
];

const SHALOM_COURIERS = new Set(['SHALOM_PRO', 'SHALOM_COD']);
const OLVA_COURIER = 'OLVA';

const inp = "w-full h-10 px-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-400 transition-all placeholder:text-slate-400";
const lbl = "block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5";

function PasswordField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
    const [show, setShow] = useState(false);
    return (
        <div className="relative">
            <input
                type={show ? 'text' : 'password'}
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                className={inp + ' pr-10'}
            />
            <button
                type="button"
                onClick={() => setShow(v => !v)}
                className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
            >
                <Icon icon={show ? 'solar:eye-bold' : 'solar:eye-closed-bold'} className="text-base" />
            </button>
        </div>
    );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <label className={lbl}>{label}</label>
            {children}
        </div>
    );
}

export { TIPOS_VENTA_REPARTO, FORMAS_PAGO_COBRO } from './repartoPropio';
/**
 * Un solo envío para varias notas del mismo cliente: el despacho se guarda en
 * `comprobanteId` y estas otras notas quedan enlazadas a él (un paquete, una
 * guía). Los montos de la venta pasan a ser la suma de todas.
 */
export interface NotasDelEnvio {
    ids: number[];
    documentos: string[];
    total: number;
    saldo: number;
}

export function EditarDespachoModal({ comprobanteId, onClose: cerrarSinCambios, onSuccess, notasIncluidas }: { comprobanteId: number; onClose: () => void; onSuccess: () => void; notasIncluidas?: NotasDelEnvio | null }) {
    // Se generó o regeneró una guía: al cerrar por donde sea (X, fondo, Cancelar)
    // la lista tiene que recargarse. Antes se cerraba con la X y la tabla y el
    // rastreo seguían con la guía vieja hasta recargar la página (Hierba Sana, 30-11).
    const huboGuiaNueva = useRef(false);
    const onClose = () => (huboGuiaNueva.current ? onSuccess() : cerrarSinCambios());
    // Usuarios → "Ocultar datos del courier": no ve la clave de retiro, el N° de
    // orden ni el tipo de paquete.
    const { ocultarCodigos } = useRestriccionesAsesor();
    const [envioData, setEnvioData] = useState<any>({
        transportista: '',
        codigoGuia: '',
        observaciones: '',
        tipoEnvio: 'DOMICILIO',
        agenciaDestino: '',
        agenciaTransporte: '',
        celularDest: '',
        nroPaquetes: 1,
        turnoEnvio: '',
        tipoMercaderia: '',
        claveEnvio: '',
        nroOrden: '',
        claveOrden: '',
        establecimiento: '',
        repartidorId: '',
        repartidor: '',
        repartidorPersona: '',
        empaquetador: '',
        fechaEstimada: '',
        costoEnvio: 0,
        costoCourier: '',
        pagarFlete: 'CLIENTE' as 'CLIENTE' | 'NEGOCIO',
        aplicacionMontoCliente: 'ADELANTO' as 'ITEM_ENVIO' | 'ADELANTO' | 'NEGOCIO',
        montoCOD: 0,
        // Lo que los couriers exigen para CREAR la guía (el rastreo no lo necesita):
        // Shalom el ter_id del destino y el tamaño; Olva el código de agencia y el peso.
        shalomAgenciaDestinoId: '',
        shalomTipoProducto: undefined as number | undefined,
        olvaAgenciaDestinoCodigo: '',
        pesoKg: 0,
        altoCm: 0,
        anchoCm: 0,
        largoCm: 0,
        // Reparto propio / motorizado externo (plantilla de carga masiva del courier)
        nombreDestinatario: '',
        tipoVentaReparto: '',
        distritoUbigeo: '',
        distrito: '',
        coordenadas: '',
        // Entrega a domicilio
        provincia: '',
        departamento: '',
        referencia: '',
        formaPagoCobro: '',
        revisarProducto: false,
        sedeOrigenNombre: '',
    });
    const [esNV, setEsNV] = useState(false);
    // Saldo pendiente de la venta: decide el tipo de venta por defecto del reparto propio.
    const [saldoVenta, setSaldoVenta] = useState(0);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [generandoGuia, setGenerandoGuia] = useState(false);
    // Guía pendiente: el courier no respondió y el backend la reintenta solo.
    const [guiaPend, setGuiaPend] = useState<GuiaPendienteInfo | null>(null);
    // Regenerar en Olva crea otra guía real que su API no deja anular: se pregunta antes.
    const [confirmarOtraGuiaOlva, setConfirmarOtraGuiaOlva] = useState(false);
    const { alert } = useAlertStore();
    const [confirmarOtraGuiaShalom, setConfirmarOtraGuiaShalom] = useState(false);
    // La guía se pegó desde la tarjeta de "hacerla a mano": se mantiene visible hasta guardar.
    const [guiaAsistidaUsada, setGuiaAsistidaUsada] = useState(false);
    const [productosShalom, setProductosShalom] = useState<ShalomProducto[]>([]);
    // Documento del cliente de la venta: es el de quien recibe en la guía hecha a mano.
    const [docCliente, setDocCliente] = useState('');
    // Cliente de la venta: con él se precarga su última dirección a domicilio.
    const [clienteFicha, setClienteFicha] = useState<{ id: number | null; nombre: string } | null>(null);
    // Etapa guardada del despacho. Va aparte de `envioData`, que es lo que se envía al guardar.
    const [estadoDespacho, setEstadoDespacho] = useState('');
    // Guía de remisión a un toque (GuiaRemisionDespacho): la casilla se recuerda
    // por empresa; `greAuto` avisa a la tarjeta que acaba de salir la guía del
    // courier con la casilla marcada.
    const { auth } = useAuthStore();
    // Usuarios → "Datos de Shalom protegidos": no ve la clave de retiro, y el
    // N° de orden, los códigos y el tipo de paquete ya guardado no los cambia.
    const datosProtegidos = esDatosCourierProtegidos(auth);
    const [paqueteGuardado, setPaqueteGuardado] = useState<{ shalomTipoProducto?: number | null; tipoMercaderia?: string | null }>({});
    const tamanoFijo = datosProtegidos && Number(paqueteGuardado.shalomTipoProducto) > 0;
    const tipoPaqueteriaFijo = datosProtegidos && Boolean(String(paqueteGuardado.tipoMercaderia ?? '').trim());
    const soloLectura = 'bg-slate-50 text-slate-500 dark:bg-slate-900/60';
    const empresaIdAuth = (auth as any)?.empresaId ?? (auth as any)?.empresa?.id ?? null;
    // En Vendify la guía de remisión es un módulo propio (guias-remision).
    const puedeGre = hasPermission(auth as unknown as IUserPermissions, 'guias-remision');
    const [greConGuia, setGreConGuia] = useState(() => leerGreConGuia(empresaIdAuth));
    const [greAuto, setGreAuto] = useState(0);
    const [ventaRef, setVentaRef] = useState<{ serie?: string; correlativo?: number }>({});
    const cambiarGreConGuia = (v: boolean) => { setGreConGuia(v); guardarGreConGuia(empresaIdAuth, v); };
    // Agencia Shalom de origen solo para esta guía: en ruta dejan el paquete en
    // la agencia que tengan cerca. Vacía = la del perfil.
    const [origenGuia, setOrigenGuia] = useState<{ id: string; nombre: string } | null>(null);
    const esOtraAgencia = envioData.transportista === OTRA_AGENCIA;
    const [pidiendoDatos, setPidiendoDatos] = useState(false);

    // Lo que llene el cliente llega al despacho guardado, no a este
    // formulario abierto: se cierra para que al reabrir se vea lo suyo y no
    // se pise con lo que había acá.
    const pedirDatosCliente = async () => {
        setPidiendoDatos(true);
        const error = await enviarEnlaceDatosCliente(comprobanteId);
        setPidiendoDatos(false);
        if (error) {
            alert(error, 'error');
            return;
        }
        alert('Enlace listo para enviar por WhatsApp. Cuando el cliente lo llene te llegará un aviso.', 'success');
        onSuccess();
        onClose();
    };
    const { repartidores, fetchRepartidores } = useRepartidoresStore();
    // Distritos (ubigeo) para el reparto propio: se cargan una sola vez.
    const { ubigeos, getUbigeos } = useExtentionsStore();
    const [clienteNombreFicha, setClienteNombreFicha] = useState('');
    const [distritoQuery, setDistritoQuery] = useState('');
    const [distritoOpen, setDistritoOpen] = useState(false);

    useEffect(() => {
        const fetchDespacho = async () => {
            try {
                const [, despachoResp, comprobanteResp] = await Promise.all([
                    fetchRepartidores(),
                    apiClient.get<any>(`/envio-despacho/comprobante/${comprobanteId}`),
                    apiClient.get<any>(`/comprobante/${comprobanteId}`).catch(() => null),
                ]);
                const data = despachoResp.data;
                const payload = data?.data ?? data;
                const comprobantePayload = comprobanteResp?.data?.data ?? comprobanteResp?.data ?? null;
                const vendedorNombre = comprobantePayload?.usuario?.nombre ?? '';
                setDocCliente(String(payload?.dniDestinatario || comprobantePayload?.cliente?.nroDoc || ''));
                setClienteFicha(comprobantePayload?.cliente ? { id: comprobantePayload.cliente.id ?? comprobantePayload.clienteId ?? null, nombre: String(comprobantePayload.cliente.nombre ?? '') } : null);
                const tipoComp = comprobantePayload?.tipoDoc ?? comprobantePayload?.tipoComprobante ?? comprobantePayload?.tipo ?? '';
                const FORMALES = ['01', '03', '07', '08'];
                setEsNV(!FORMALES.includes(tipoComp) || tipoComp === '');
                const extra = notasIncluidas?.ids.length ? notasIncluidas : null;
                setSaldoVenta(extra ? extra.saldo : Number(comprobantePayload?.saldo ?? 0));
                if (comprobantePayload) {
                    setVentaRef({ serie: comprobantePayload.serie, correlativo: Number(comprobantePayload.correlativo) || undefined });
                }
                const adelantoComprobante = Number(comprobantePayload?.adelanto ?? 0);
                setClienteNombreFicha(String(comprobantePayload?.cliente?.nombre ?? '').trim());
                setGuiaPend(payload?.guiaPendiente ? {
                    pendiente: true,
                    intentos: Number(payload.guiaIntentos ?? 0),
                    proximo: payload.guiaProximoIntento ?? null,
                    error: payload.guiaUltimoError ?? null,
                } : null);
                setEstadoDespacho(String(payload?.estado ?? ''));
                if (payload) {
                    setPaqueteGuardado({ shalomTipoProducto: payload.shalomTipoProducto, tipoMercaderia: payload.tipoMercaderia });
                    setEnvioData({
                        transportista: payload.transportista || '',
                        codigoGuia: payload.codigoGuia || '',
                        observaciones: payload.observaciones || (notasIncluidas?.ids.length ? `Un solo paquete: ${notasIncluidas.documentos.join(', ')}` : ''),
                        tipoEnvio: payload.tipoEnvio || 'DOMICILIO',
                        agenciaDestino: payload.agenciaDestino || '',
                        agenciaTransporte: payload.agenciaTransporte || '',
                        celularDest: payload.celularDest || '',
                        nroPaquetes: payload.nroPaquetes || 1,
                        turnoEnvio: payload.turnoEnvio || '',
                        tipoMercaderia: payload.tipoMercaderia || '',
                        claveEnvio: payload.claveEnvio || '',
                        nroOrden: payload.nroOrden || '',
                        claveOrden: payload.claveOrden || '',
                        establecimiento: payload.establecimiento || '',
                        shalomAgenciaDestinoId: payload.shalomAgenciaDestinoId || '',
                        shalomTipoProducto: payload.shalomTipoProducto ?? undefined,
                        olvaAgenciaDestinoCodigo: payload.olvaAgenciaDestinoCodigo || '',
                        pesoKg: payload.pesoKg ?? 0,
                        altoCm: payload.altoCm ?? 0,
                        anchoCm: payload.anchoCm ?? 0,
                        largoCm: payload.largoCm ?? 0,
                        repartidorId: payload.repartidorId ? String(payload.repartidorId) : '',
                        repartidor: payload.repartidor || '',
                        repartidorPersona: payload.repartidorPersona || '',
                        empaquetador: payload.empaquetador || vendedorNombre || '',
                        fechaEstimada: payload.fechaEstimada ? moment(payload.fechaEstimada).format('YYYY-MM-DD') : '',
                        costoEnvio: payload.costoEnvio ?? adelantoComprobante ?? 0,
                        costoCourier: payload.costoCourier ?? '',
                        pagarFlete: payload.pagarFlete ?? (adelantoComprobante > 0 ? 'CLIENTE' : 'NEGOCIO'),
                        aplicacionMontoCliente: payload.aplicacionMontoCliente ?? (adelantoComprobante > 0 ? 'ADELANTO' : 'NEGOCIO'),
                        montoCOD: payload.montoCOD ?? 0,
                        // Nombre de quien recibe: el guardado o, si la ficha del cliente es real (no "WSP 9…"), el del cliente.
                        // "WSP 9…" y "CLIENTES VARIOS" (genérico del POS) no sirven como nombre de quien recibe.
                        nombreDestinatario: payload.nombreDestinatario || (/^WSP\s|^CLIENTES?\s+VARIOS$/i.test(String(comprobantePayload?.cliente?.nombre ?? '').trim()) ? '' : String(comprobantePayload?.cliente?.nombre ?? '').trim()),
                        tipoVentaReparto: payload.tipoVentaReparto || '',
                        distritoUbigeo: payload.distritoUbigeo || '',
                        distrito: payload.distrito || '',
                        coordenadas: payload.coordenadas || '',
                        provincia: payload.provincia || '',
                        departamento: payload.departamento || '',
                        referencia: payload.referencia || '',
                        formaPagoCobro: payload.formaPagoCobro || '',
                        revisarProducto: !!payload.revisarProducto,
                        sedeOrigenNombre: payload.sedeOrigenNombre || '',
                        // "Agencias propias": la dirección de la agencia se edita aparte.
                        ...(tieneOpcionVenta(auth, 'agenciasPropiasActivo') && payload.transportista === OTRA_AGENCIA ? { direccionDestino: payload.direccionDestino || '' } : {}),
                    });
                }
            } catch (error) {
                alert('No se pudo cargar el despacho', 'error');
                onClose();
            } finally {
                setLoading(false);
            }
        };
        fetchDespacho();
    // Solo al cambiar de comprobante: `onClose` llega como arrow inline del
    // padre y cambia en cada render (p. ej. al mostrar un toast), y volver a
    // cargar el despacho borraba lo que el usuario estaba escribiendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [comprobanteId]);

    const set = (field: string, value: any) =>
        setEnvioData((prev: any) => ({ ...prev, [field]: value }));

    // Entrega a domicilio (con cualquier courier): también busca el distrito.
    const aDomicilio = envioData.tipoEnvio === 'DOMICILIO';
    useEffect(() => {
        if ((envioData.transportista === 'PROPIOS' || (aDomicilio && envioData.transportista)) && (!ubigeos || ubigeos.length === 0)) void getUbigeos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [envioData.transportista, aDomicilio]);

    // A domicilio: trae la dirección del último envío del cliente (o la de su
    // ficha) a los campos vacíos. Recién con el courier elegido, para no llenar
    // un envío que todavía no se empezó a coordinar.
    const direccionCliente = useDireccionDeCliente({
        clienteId: /^CLIENTES?\s+VARIOS$/i.test(clienteFicha?.nombre || '') ? null : clienteFicha?.id,
        tipoEnvio: envioData.tipoEnvio,
        listo: !loading && Boolean(envioData.transportista),
        setForm: setEnvioData,
    });
    const avisoDireccion = direccionCliente.aviso(envioData);
    const setDomicilio = (cambios: Record<string, any>) => setEnvioData((prev: any) => ({ ...prev, ...cambios }));

    const distritosFiltrados = filtrarDistritos(ubigeos, distritoQuery);
    const cobraEnDestino = cobraEnDestinoReparto(envioData.tipoVentaReparto);

    const selectedCourier = COURIERS.find(c => c.value === envioData.transportista);
    const esShalom = SHALOM_COURIERS.has(envioData.transportista);
    const esOlva = envioData.transportista === OLVA_COURIER;
    // Peso, medidas y tamaño de Shalom calculados de los productos de la venta:
    // llenan solo lo que el despacho no tiene guardado (paqueteSugerido.ts).
    // Espera a que cargue el despacho para no adelantarse a lo guardado.
    // Solo con Perfil → "Peso y medidas en los envíos"; sin él no se pide nada.
    const conPesoMedidas = esEnvioPesoMedidas(auth);
    const paqueteSugerido = usePaqueteSugerido({
        activo: conPesoMedidas && (SHALOM_COURIERS.has(envioData.transportista) || esOlva),
        listo: !loading,
        comprobanteId,
        envio: envioData,
        esShalom: SHALOM_COURIERS.has(envioData.transportista),
        tamanoBloqueado: tamanoFijo,
        aplicar: campos => setEnvioData((prev: any) => ({ ...prev, ...campos })),
    });

    /**
     * Lo que se guarda antes de pedir la guía. Va por `upsert` y no por `put`
     * porque al coordinar un envío nuevo la fila de seguimiento todavía no
     * existe —nace al guardar— y `put` respondía "No existe seguimiento de
     * despacho" a quien pulsaba Generar guía sin haber guardado antes.
     */
    const guardarAntesDeGuia = async () => {
        const opcional = (v: any) => (v === '' || v === null ? undefined : v);
        await apiClient.patch(`/envio-despacho/comprobante/${comprobanteId}/upsert`, {
            ...envioData,
            pagarFlete: envioData.aplicacionMontoCliente === 'NEGOCIO' ? 'NEGOCIO' : 'CLIENTE',
            repartidorId: envioData.repartidorId ? Number(envioData.repartidorId) : undefined,
            repartidor: envioData.repartidorId ? undefined : envioData.repartidor,
            tipoVentaReparto: opcional(envioData.tipoVentaReparto),
            formaPagoCobro: opcional(envioData.formaPagoCobro),
            revisarProducto: !!envioData.revisarProducto,
            // Medidas del paquete (cm): vacías no se mandan, ni con "Peso y medidas
            // en los envíos" apagado (los campos no se ven).
            altoCm: conPesoMedidas && Number(envioData.altoCm) > 0 ? Number(envioData.altoCm) : undefined,
            anchoCm: conPesoMedidas && Number(envioData.anchoCm) > 0 ? Number(envioData.anchoCm) : undefined,
            largoCm: conPesoMedidas && Number(envioData.largoCm) > 0 ? Number(envioData.largoCm) : undefined,
            // A domicilio la dirección se escribe en `agenciaDestino`: va también en
            // su campo. En agencia, provincia y referencia no aplican.
            direccionDestino: envioData.tipoEnvio === 'DOMICILIO' ? opcional(String(envioData.agenciaDestino ?? '').trim()) : undefined,
            ...(envioData.tipoEnvio === 'DOMICILIO' ? {} : { provincia: undefined, departamento: undefined, referencia: undefined }),
            // "Agencias propias" (opción de la empresa): por otra agencia se guardan
            // la dirección, la provincia y la referencia que se escribieron.
            ...(tieneOpcionVenta(auth, 'agenciasPropiasActivo') && envioData.transportista === OTRA_AGENCIA && envioData.tipoEnvio !== 'DOMICILIO'
                ? { direccionDestino: opcional(String((envioData as any).direccionDestino ?? '').trim()), provincia: opcional(envioData.provincia), referencia: opcional(envioData.referencia) }
                : {}),
            sedeOrigenNombre: undefined,
        });
        await enlazarNotas();
    };

    // Envío de varias notas: las demás quedan enlazadas al despacho de esta.
    const enlazarNotas = async () => {
        const otras = (notasIncluidas?.ids ?? []).filter((id) => id !== comprobanteId);
        if (otras.length) await apiClient.post(`/envio-despacho/comprobante/${comprobanteId}/notas`, { comprobanteIds: otras });
    };

    // Genera la guía en Shalom Pro con los datos ya cargados y trae de vuelta el
    // N° de orden / clave, que es lo que el rastreo necesita después.
    // Ya salió del negocio: regenerar la guía aquí casi siempre es un error.
    const yaSalio = ['EN_CAMINO', 'EN_AGENCIA', 'EN_DESTINO', 'ENTREGADO'].includes(estadoDespacho);
    const handleGenerarGuia = async () => {
        if (generandoGuia) return;
        setConfirmarOtraGuiaShalom(false);
        setGenerandoGuia(true);
        try {
            await guardarAntesDeGuia();
            const guia = await shalomService.crearGuia(comprobanteId, {
                ...(origenGuia?.id ? { origenId: origenGuia.id, origenNombre: origenGuia.nombre } : {}),
                destinoId: envioData.shalomAgenciaDestinoId || undefined,
                destinoNombre: envioData.agenciaDestino || undefined,
                clave: envioData.claveEnvio || undefined,
                // Si ya hay una guía (ej. la de hace dos días que venció en
                // Shalom), el botón dice "Regenerar" y se fuerza una nueva: sin
                // esto el backend responde "ya tiene la guía X registrada".
                forzar: Boolean(envioData.nroOrden),
            });
            setEnvioData((prev: any) => ({
                ...prev,
                nroOrden: guia.nroOrden ?? prev.nroOrden,
                // Guía nueva, código nuevo: el de la anterior no rastrea la nueva.
                claveOrden: guia.nroOrden ? (guia.claveOrden ?? '') : prev.claveOrden,
                claveEnvio: guia.claveEnvio ?? prev.claveEnvio,
            }));
            if (guia.nroOrden) huboGuiaNueva.current = true;
            setGuiaPend(null);
            alert(guia.nroOrden ? `Guía ${guia.nroOrden} generada en Shalom` : 'Envío registrado en Shalom', 'success');
            if (guia.nroOrden && puedeGre && greConGuia) setGreAuto((n) => n + 1);
            if (guia.claveReemplazada) {
                alert(`Shalom no aceptó la clave ${guia.claveReemplazada.solicitada} (${guia.claveReemplazada.motivo || 'clave rechazada'}). La guía salió con la clave ${guia.claveReemplazada.usada}: esa es la que le mandas al cliente.`, 'warning');
            }
        } catch (error: unknown) {
            // Shalom caído: la guía quedó pendiente y se reintenta sola.
            if (esCaidaCourier(error)) {
                setGuiaPend({ pendiente: true, intentos: 0, proximo: new Date(Date.now() + 10 * 60_000).toISOString(), error: null });
                alert(mensajeErrorShalom(error, 'Shalom no está respondiendo. La guía quedó pendiente.'), 'warning');
            } else {
                alert(mensajeErrorShalom(error, 'No se pudo generar la guía en Shalom'), 'error');
            }
        } finally {
            setGenerandoGuia(false);
        }
    };

    // Genera la guía en Olva y trae de vuelta el N° de guía (lo que el rastreo
    // necesita después, también como código de guía) y la clave de retiro.
    const handleGenerarGuiaOlva = async () => {
        if (generandoGuia) return;
        setConfirmarOtraGuiaOlva(false);
        setGenerandoGuia(true);
        try {
            await guardarAntesDeGuia();
            const guia = await olvaService.crearGuia(comprobanteId, {
                tipoEnvio: envioData.tipoEnvio === 'DOMICILIO' ? 'DOMICILIO' : 'AGENCIA',
                destinoCodigo: envioData.olvaAgenciaDestinoCodigo || undefined,
                destinoNombre: envioData.agenciaDestino || undefined,
                pesoKg: Number(envioData.pesoKg) > 0 ? Number(envioData.pesoKg) : undefined,
                contenido: envioData.tipoMercaderia || undefined,
                forzar: Boolean(envioData.nroOrden),
            });
            setEnvioData((prev: any) => ({
                ...prev,
                nroOrden: guia.nroOrden ?? prev.nroOrden,
                codigoGuia: guia.codigoGuia ?? prev.codigoGuia,
                claveEnvio: guia.claveEnvio ?? prev.claveEnvio,
                olvaAgenciaDestinoCodigo: guia.olvaAgenciaDestinoCodigo ?? prev.olvaAgenciaDestinoCodigo,
            }));
            const claveOlva = guia.claveEnvio ? ` · Clave de retiro: ${guia.claveEnvio}` : '';
            setGuiaPend(null);
            if (guia.nroOrden) huboGuiaNueva.current = true;
            alert(guia.nroOrden ? `Guía ${guia.nroOrden} generada en Olva${claveOlva}` : 'Envío registrado en Olva', 'success');
            if (guia.nroOrden && puedeGre && greConGuia) setGreAuto((n) => n + 1);
        } catch (error: unknown) {
            if (esCaidaCourier(error)) {
                setGuiaPend({ pendiente: true, intentos: 0, proximo: new Date(Date.now() + 10 * 60_000).toISOString(), error: null });
                alert(mensajeErrorOlva(error, 'Olva no está respondiendo. La guía quedó pendiente.'), 'warning');
            } else {
                alert(mensajeErrorOlva(error, 'No se pudo generar la guía en Olva'), 'error');
            }
        } finally {
            setGenerandoGuia(false);
        }
    };
    const esPropio = envioData.transportista === 'PROPIOS';

    const handleConfirmar = async () => {
        if (esOtraAgencia && !String(envioData.agenciaTransporte ?? '').trim()) {
            alert('Escribe la agencia de transporte (Cavassa Cargo, Emtrafesa…).', 'warning');
            return;
        }
        setSaving(true);
        try {
            const opcional = (v: any) => (v === '' || v === null ? undefined : v);
            const payload = {
                ...envioData,
                pagarFlete: envioData.aplicacionMontoCliente === 'NEGOCIO' ? 'NEGOCIO' : 'CLIENTE',
                repartidorId: envioData.repartidorId ? Number(envioData.repartidorId) : undefined,
                repartidor: envioData.repartidorId ? undefined : envioData.repartidor,
                // Reparto propio: los selects vacíos rebotan contra @IsIn, se omiten.
                tipoVentaReparto: opcional(envioData.tipoVentaReparto),
                formaPagoCobro: opcional(envioData.formaPagoCobro),
                revisarProducto: !!envioData.revisarProducto,
                // Medidas del paquete (cm): vacías no se mandan, ni con "Peso y medidas
                // en los envíos" apagado (los campos no se ven).
                altoCm: conPesoMedidas && Number(envioData.altoCm) > 0 ? Number(envioData.altoCm) : undefined,
                anchoCm: conPesoMedidas && Number(envioData.anchoCm) > 0 ? Number(envioData.anchoCm) : undefined,
                largoCm: conPesoMedidas && Number(envioData.largoCm) > 0 ? Number(envioData.largoCm) : undefined,
                // A domicilio la dirección se escribe en `agenciaDestino`: va también en
                // su campo. En agencia, provincia y referencia no aplican.
                direccionDestino: envioData.tipoEnvio === 'DOMICILIO' ? opcional(String(envioData.agenciaDestino ?? '').trim()) : undefined,
                ...(envioData.tipoEnvio === 'DOMICILIO' ? {} : { provincia: undefined, departamento: undefined, referencia: undefined }),
                // "Agencias propias" (opción de la empresa): por otra agencia se guardan
                // la dirección, la provincia y la referencia que se escribieron.
                ...(tieneOpcionVenta(auth, 'agenciasPropiasActivo') && envioData.transportista === OTRA_AGENCIA && envioData.tipoEnvio !== 'DOMICILIO'
                    ? { direccionDestino: opcional(String((envioData as any).direccionDestino ?? '').trim()), provincia: opcional(envioData.provincia), referencia: opcional(envioData.referencia) }
                    : {}),
                // Lo que el negocio le paga al courier por este despacho. Va aparte de
                // `costoEnvio`, que es lo que cobra al cliente: alimenta el reporte de
                // gasto de envío por courier.
                costoCourier: Number(envioData.costoCourier) > 0 ? Number(envioData.costoCourier) : undefined,
                // Solo lectura (viene del comprobante), no es parte del DTO.
                sedeOrigenNombre: undefined,
            };
            // Un envío de varias notas puede ser nuevo: `upsert` crea el seguimiento.
            if (notasIncluidas?.ids.length) {
                await apiClient.patch(`/envio-despacho/comprobante/${comprobanteId}/upsert`, payload);
                await enlazarNotas();
            } else {
                await apiClient.put(`/envio-despacho/comprobante/${comprobanteId}`, payload);
            }
            alert('Despacho actualizado correctamente', 'success');
            onSuccess();
        } catch (error) {
            alert('Error al actualizar el despacho', 'error');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return null;

    return (
        <div className="fixed inset-0 z-[9999] top-[-30px] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50  " onClick={onClose} />
            <div className="relative w-full max-w-2xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">

                {/* Header */}
                <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 flex-shrink-0">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
                                <Icon icon="solar:pen-bold-duotone" className="text-white text-xl" />
                            </div>
                            <div>
                                <h2 className="text-white font-black text-lg leading-none">Editar Despacho</h2>
                                <p className="text-indigo-200 text-xs mt-0.5">Actualizar datos de envío o agregar número de guía</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {/* Que el cliente llene sus datos él mismo (provincia):
                                se le manda un enlace por WhatsApp. Solo mientras
                                no hay guía; ver enlaceDatosCliente.ts. */}
                            {!envioData.nroOrden && !envioData.codigoGuia && (!envioData.estado || envioData.estado === 'PREPARANDO' || envioData.estado === 'CONFIRMADO') && (
                                <button type="button" onClick={pedirDatosCliente} disabled={pidiendoDatos}
                                    className="h-8 px-3 rounded-xl bg-white/15 hover:bg-white/25 flex items-center gap-1.5 text-white text-xs font-bold transition-colors disabled:opacity-60"
                                    title="El cliente llena su nombre, DNI, celular y agencia desde un enlace">
                                    <Icon icon={pidiendoDatos ? 'svg-spinners:180-ring-with-bg' : 'mdi:whatsapp'} className="text-base" />
                                    <span className="hidden sm:inline">Pedir datos al cliente</span>
                                </button>
                            )}
                            <button type="button" onClick={onClose}
                                className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors">
                                <Icon icon="solar:close-circle-bold" className="text-lg" />
                            </button>
                        </div>
                    </div>

                    {/* Courier chips */}
                    <div className="mt-4 flex flex-wrap gap-2">
                        {COURIERS.map(c => (
                            <button key={c.value} type="button" onClick={() => {
                                set('transportista', c.value);
                                // Otra agencia es para provincia: por defecto el cliente recoge en la agencia.
                                if (c.value === OTRA_AGENCIA && envioData.tipoEnvio !== 'AGENCIA') set('tipoEnvio', 'AGENCIA');
                                // El motorizado entrega en la puerta: reparto propio = a domicilio salvo que el usuario cambie.
                                if (c.value === 'PROPIOS' && envioData.tipoEnvio !== 'DOMICILIO') set('tipoEnvio', 'DOMICILIO');
                                // Tipo de venta por defecto: si la venta tiene saldo, el motorizado cobra; si ya está pagada, solo entrega.
                                if (c.value === 'PROPIOS' && !envioData.tipoVentaReparto) {
                                    if (saldoVenta > 0.009) { set('tipoVentaReparto', 'CONTRAENTREGA'); if (!envioData.formaPagoCobro || envioData.formaPagoCobro === 'NO_COBRAR') set('formaPagoCobro', 'EFECTIVO'); }
                                    else { set('tipoVentaReparto', 'SOLO_ENTREGA'); set('formaPagoCobro', 'NO_COBRAR'); }
                                }
                            }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${envioData.transportista === c.value
                                        ? 'bg-white text-indigo-700 shadow-lg shadow-indigo-900/20'
                                        : 'bg-white/15 text-white/80 hover:bg-white/25'
                                    }`}>
                                {c.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Body — scrollable */}
                <div className="overflow-y-auto p-6 space-y-4 flex-1">

                    {notasIncluidas && notasIncluidas.ids.length > 1 && (
                        <p className="flex items-start gap-2 rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-2.5 text-xs text-violet-800 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-violet-200" data-testid="envio-varias-notas">
                            <Icon icon="solar:box-bold-duotone" className="mt-px shrink-0 text-base" />
                            <span><b>Un solo envío para {notasIncluidas.ids.length} notas:</b> {notasIncluidas.documentos.join(', ')}. Se genera una sola guía y las demás notas quedan dentro de este paquete.</span>
                        </p>
                    )}

                    {/* Código de Guía (Importante para la vista de edición) */}
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <Icon icon="mdi:barcode-scan" className="text-indigo-400" />
                            Rastreo
                        </p>
                        <div className="grid grid-cols-1 gap-3">
                            <Field label="Código de Guía / Rastreo">
                                <input type="text" value={envioData.codigoGuia}
                                    onChange={e => set('codigoGuia', e.target.value)}
                                    readOnly={datosProtegidos}
                                    title={datosProtegidos ? AVISO_DATOS_COURIER_PROTEGIDOS : undefined}
                                    placeholder="Nro de guía de remisión o courier" className={`${inp} ${datosProtegidos ? soloLectura : ''}`} data-testid="codigo-seguimiento" />
                            </Field>
                        </div>
                    </div>

                    {/* SECCIÓN 1: Origen del despacho */}
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <Icon icon="solar:shop-bold-duotone" className="text-indigo-400" />
                            Origen del despacho
                        </p>
                        <Field label="Establecimiento">
                            <EstablecimientoCombobox
                                value={envioData.establecimiento}
                                onChange={v => set('establecimiento', v)}
                            />
                        </Field>
                    </div>

                    {/* SECCIÓN SHALOM — visible solo con Shalom PRO o COD */}
                    {esShalom && (
                        <div className="rounded-2xl border border-red-200 dark:border-red-900/50">
                            <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-red-600 to-red-500">
                                <div className="flex items-center gap-2">
                                    <Icon icon="solar:box-bold-duotone" className="text-white text-base" />
                                    <span className="text-white text-xs font-black tracking-wide">Datos de envío Shalom</span>
                                </div>
                                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                                    envioData.transportista === 'SHALOM_COD'
                                        ? 'bg-amber-100 text-amber-700'
                                        : 'bg-white/20 text-white'
                                }`}>
                                    {envioData.transportista === 'SHALOM_COD' ? 'COD · Cobro en destino' : 'PRO · Pago cancelado'}
                                </span>
                            </div>
                            <div className="p-4 bg-red-50/30 dark:bg-red-950/10 space-y-3">
                                {/* Credenciales */}
                                <div className={`grid gap-3 ${datosProtegidos ? 'grid-cols-1' : 'grid-cols-2'}`}>
                                    {!datosProtegidos && (
                                    <Field label="Clave de envío">
                                        <input
                                            type="text"
                                            value={envioData.claveEnvio}
                                            onChange={e => set('claveEnvio', e.target.value)}
                                            placeholder="Clave envío Shalom"
                                            autoComplete="off"
                                            className={inp}
                                        />
                                    </Field>
                                    )}
                                    <Field label="Clave de orden">
                                        <input
                                            type="text"
                                            value={envioData.claveOrden}
                                            onChange={e => set('claveOrden', e.target.value)}
                                            readOnly={datosProtegidos}
                                            placeholder="Clave orden Shalom"
                                            autoComplete="off"
                                            className={`${inp} ${datosProtegidos ? soloLectura : ''}`}
                                        />
                                    </Field>
                                </div>
                                {datosProtegidos && <p className="text-[11px] leading-4 text-slate-500 dark:text-slate-400" data-testid="aviso-datos-protegidos">{AVISO_DATOS_COURIER_PROTEGIDOS}</p>}
                                {/* N° Orden + Tipo paquetería */}
                                {!ocultarCodigos && <div className="grid grid-cols-2 gap-3">
                                    <Field label="N° Orden courier">
                                        <input type="text" value={envioData.nroOrden}
                                            onChange={e => set('nroOrden', e.target.value)}
                                            readOnly={datosProtegidos}
                                            placeholder="Ej: 78560415" className={`${inp} ${datosProtegidos ? soloLectura : ''}`} />
                                    </Field>
                                    <Field label="Tipo de paquetería">
                                        <input type="text" value={envioData.tipoMercaderia}
                                            onChange={e => set('tipoMercaderia', e.target.value)}
                                            readOnly={tipoPaqueteriaFijo}
                                            placeholder="Ej: Caja, Sobre, Frágil..." className={`${inp} ${tipoPaqueteriaFijo ? soloLectura : ''}`} />
                                    </Field>
                                </div>}
                                {/* Tamaño del paquete: Shalom calcula el flete con esto
                                    y lo exige para registrar la guía. */}
                                <Field label="Tamaño del paquete (define el flete)">
                                    <ShalomProductoSelect
                                        value={envioData.shalomTipoProducto}
                                        onChange={(v: number | undefined) => set('shalomTipoProducto', v)}
                                        destinoId={envioData.shalomAgenciaDestinoId || null}
                                        onProductos={(p) => setProductosShalom(Array.isArray(p) ? p : [])}
                                        disabled={tamanoFijo}
                                        medidas={{ pesoKg: envioData.pesoKg, largoCm: envioData.largoCm, anchoCm: envioData.anchoCm, altoCm: envioData.altoCm }}
                                    />
                                </Field>
                                {/* Peso y medidas: salen de "Datos para envío" de los productos; se pueden cambiar. */}
                                {conPesoMedidas && <div className="grid grid-cols-4 gap-3" data-testid="paquete-medidas">
                                    <Field label="Peso (kg)">
                                        <input type="number" min={0.1} step={0.1} value={envioData.pesoKg || ''} onChange={e => set('pesoKg', Number(e.target.value) || 0)} placeholder="0" className={inp} data-testid="paquete-peso" />
                                    </Field>
                                    <Field label="Largo (cm)">
                                        <input type="number" min={0} step={0.1} value={envioData.largoCm || ''} onChange={e => set('largoCm', Number(e.target.value) || 0)} placeholder="0" className={inp} />
                                    </Field>
                                    <Field label="Ancho (cm)">
                                        <input type="number" min={0} step={0.1} value={envioData.anchoCm || ''} onChange={e => set('anchoCm', Number(e.target.value) || 0)} placeholder="0" className={inp} />
                                    </Field>
                                    <Field label="Alto (cm)">
                                        <input type="number" min={0} step={0.1} value={envioData.altoCm || ''} onChange={e => set('altoCm', Number(e.target.value) || 0)} placeholder="0" className={inp} />
                                    </Field>
                                </div>}
                                <PaqueteSugeridoNota paquete={paqueteSugerido} esShalom tamanoElegido={envioData.shalomTipoProducto} />
                                <Field label="Sale de (agencia Shalom de origen)">
                                    <ShalomAgenciaSelect
                                        value={origenGuia?.nombre ?? ''}
                                        onChange={(v) => setOrigenGuia(v ? { id: '', nombre: v } : null)}
                                        onSelectAgencia={(a) => setOrigenGuia({ id: a.terId, nombre: [a.nombre, a.provincia, a.departamento].filter(Boolean).join(' - ') })}
                                        placeholder="La de tu perfil"
                                    />
                                </Field>
                                <p className="-mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400" data-testid="origen-guia-ayuda">
                                    {origenGuia?.id
                                        ? <>Solo esta guía sale desde <b>{origenGuia.nombre}</b>; la de tu perfil no cambia.</>
                                        : <>Si hoy dejas el paquete en otra agencia, elígela aquí. Por defecto sale desde la de tu perfil.</>}
                                </p>
                                <GuiaCourierEstado
                                    courier="SHALOM"
                                    transportista={envioData.transportista}
                                    nroOrden={envioData.nroOrden}
                                    claveOrden={envioData.claveOrden}
                                    pendiente={guiaPend}
                                    onReintentar={handleGenerarGuia}
                                    reintentando={generandoGuia}
                                />
                                {confirmarOtraGuiaShalom ? (
                                    // Regenerar crea otra guía real y pisa el N° de orden y la clave de la
                                    // anterior. Hierba Sana (01-12) regeneró una guía ya despachada y el
                                    // cliente recibió los datos de la nueva, que no tenía paquete.
                                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-900/20" data-testid="shalom-confirmar-otra-guia">
                                        <p className="text-xs font-black text-amber-900 dark:text-amber-200">¿Crear otra guía en Shalom?</p>
                                        <p className="mt-1 text-[11px] leading-4 text-amber-800 dark:text-amber-300">
                                            Este despacho ya tiene la guía {envioData.nroOrden}. {yaSalio
                                                ? <b>El pedido figura como despachado: si el paquete ya salió con esa guía, no crees otra. </b>
                                                : null}
                                            La nueva reemplaza aquí el N° de orden, el código y la clave de retiro, y esos son los datos que recibirá tu cliente. La guía {envioData.nroOrden} seguirá registrada en Shalom.
                                        </p>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <button type="button" onClick={() => setConfirmarOtraGuiaShalom(false)} className="h-9 rounded-lg border border-amber-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-amber-50 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200">
                                                Cancelar
                                            </button>
                                            <button type="button" onClick={handleGenerarGuia} className="h-9 rounded-lg bg-amber-500 px-3 text-xs font-black text-white hover:opacity-90">
                                                Crear otra guía
                                            </button>
                                        </div>
                                    </div>
                                ) : datosProtegidos && envioData.nroOrden ? null : (
                                <button
                                    type="button"
                                    onClick={envioData.nroOrden ? () => setConfirmarOtraGuiaShalom(true) : handleGenerarGuia}
                                    disabled={generandoGuia}
                                    data-testid="generar-guia-shalom"
                                    className="w-full h-11 rounded-xl bg-red-600 text-white text-sm font-black flex items-center justify-center gap-2 hover:bg-red-700 disabled:opacity-60 transition-colors"
                                    title="Registra el envío en tu cuenta Shalom Pro y trae el N° de orden y la clave"
                                >
                                    <Icon icon={generandoGuia ? 'svg-spinners:180-ring' : 'solar:document-add-bold-duotone'} className="text-base" />
                                    {envioData.nroOrden ? 'Regenerar guía en Shalom' : 'Generar guía en Shalom'}
                                </button>
                                )}
                                {/* Hacerla a mano en pro.shalom.pe con los datos listos: no depende de que
                                    Shalom acepte el ingreso automático (01-12). Con los datos protegidos
                                    el N° de orden no se escribe a mano, así que no aplica. */}
                                {!datosProtegidos && (!envioData.nroOrden || guiaAsistidaUsada) && (
                                    <GuiaAsistidaShalom
                                        key={guiaPend?.pendiente ? 'pendiente' : 'normal'}
                                        destacado={Boolean(guiaPend?.pendiente)}
                                        datos={{
                                            origen: origenGuia?.nombre,
                                            destino: envioData.agenciaDestino,
                                            dni: docCliente,
                                            nombre: envioData.nombreDestinatario,
                                            celular: envioData.celularDest,
                                            tamano: nombreTamanoShalom(productosShalom, envioData.shalomTipoProducto) ?? envioData.tipoMercaderia,
                                            paquetes: envioData.nroPaquetes,
                                            clave: envioData.claveEnvio,
                                        }}
                                        nroOrden={String(envioData.nroOrden ?? '')}
                                        claveOrden={String(envioData.claveOrden ?? '')}
                                        onOrden={({ nroOrden, claveOrden }) => {
                                            setGuiaAsistidaUsada(true);
                                            setEnvioData((prev: any) => ({ ...prev, nroOrden, claveOrden }));
                                        }}
                                    />
                                )}
                                {puedeGre && (
                                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300" data-testid="gre-con-guia">
                                        <input type="checkbox" checked={greConGuia} onChange={(e) => cambiarGreConGuia(e.target.checked)} className="h-3.5 w-3.5 rounded" />
                                        Emitir también la guía de remisión (SUNAT) al generar la guía
                                    </label>
                                )}
                                {puedeGre && envioData.nroOrden && (
                                    <GuiaRemisionDespacho key={`gre-${envioData.nroOrden}`} comprobanteId={comprobanteId} serie={ventaRef.serie} correlativo={ventaRef.correlativo} autoEmitir={greAuto} />
                                )}
                                {/* Fecha + monto COD */}
                                <div className={`grid gap-3 ${envioData.transportista === 'SHALOM_COD' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                    <Calendar
                                        text="Fecha de envío"
                                        name="fechaEstimada"
                                        value={envioData.fechaEstimada ? moment(envioData.fechaEstimada).format('DD/MM/YYYY') : ''}
                                        onChange={(date) => {
                                            if (!date) { set('fechaEstimada', ''); return; }
                                            const parsed = moment(date, 'DD/MM/YYYY');
                                            set('fechaEstimada', parsed.isValid() ? parsed.format('YYYY-MM-DD') : '');
                                        }}
                                    />
                                    {envioData.transportista === 'SHALOM_COD' && (
                                        <Field label="Monto a cobrar en destino S/">
                                            <div className="relative">
                                                <span className="absolute inset-y-0 left-3 flex items-center text-xs font-bold text-slate-400 pointer-events-none">S/</span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step={0.01}
                                                    value={envioData.montoCOD || ''}
                                                    onChange={e => set('montoCOD', Number(e.target.value) || 0)}
                                                    placeholder="0.00"
                                                    className={`${inp} pl-9`}
                                                />
                                            </div>
                                        </Field>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECCIÓN 2: Tipo envío + Agencia destino (Shalom/otros; el reparto propio la lleva en su propia sección) */}
                    {!esPropio && (
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <Icon icon="solar:map-point-bold-duotone" className="text-indigo-400" />
                            Datos de entrega
                        </p>
                       <div className="mt-4 mb-4">
                       <Field label={aDomicilio ? 'Dirección de entrega (a domicilio)' : 'Agencia de destino'}>
                            {esShalom && envioData.tipoEnvio === 'AGENCIA' ? (
                                <ShalomAgenciaSelect
                                    value={envioData.agenciaDestino}
                                    // Al escribir a mano se borra el ter_id: si quedara
                                    // el de la agencia anterior, la guía saldría a otro
                                    // destino del que dice el texto.
                                    onChange={v => { set('agenciaDestino', v); set('shalomAgenciaDestinoId', ''); }}
                                    onSelectAgencia={a => set('shalomAgenciaDestinoId', a.terId)}
                                    placeholder="Buscar agencia Shalom por nombre, provincia o departamento..."
                                />
                            ) : esOlva && envioData.tipoEnvio === 'AGENCIA' ? (
                                <OlvaAgenciaSelect
                                    value={envioData.agenciaDestino}
                                    onChange={v => { set('agenciaDestino', v); set('olvaAgenciaDestinoCodigo', ''); }}
                                    onSelectAgencia={a => set('olvaAgenciaDestinoCodigo', a.codigo)}
                                    placeholder="Buscar agencia Olva por nombre, distrito o departamento..."
                                />
                            ) : (
                                <input type="text" value={envioData.agenciaDestino}
                                    onChange={e => set('agenciaDestino', e.target.value)}
                                    placeholder={envioData.tipoEnvio === 'AGENCIA' ? 'Ej: Olva Cusco Centro' : 'Calle, número, piso (ej: Av. Perú 123, 2do piso)'}
                                    className={inp} />
                            )}
                            {avisoDireccion && <p className="mt-1 text-[11px] text-slate-400">{avisoDireccion}</p>}
                        </Field>
                        {/* A domicilio: distrito, provincia y referencia. En agencia no van. */}
                        {aDomicilio && <div className="mt-3"><CamposDomicilio valor={envioData} onChange={setDomicilio} ubigeos={ubigeos} /></div>}
                       </div>
                        <div className="grid grid-cols-2 gap-3">

                            <Field label="Tipo de envío">
                                <div className="flex gap-2 w-full">
                                    {TIPOS_ENVIO.map(t => (
                                        <button key={t.value} type="button" onClick={() => set('tipoEnvio', t.value)}
                                            className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-xl border-2 text-xs font-bold transition-all ${envioData.tipoEnvio === t.value
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                                                    : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300'
                                                }`}>
                                            <Icon icon={t.icon} className="text-lg" />
                                            {t.label}
                                        </button>
                                    ))}
                                </div>
                            </Field>

                        </div>
                        {/* Olva pide el peso para registrar la guía; sin él la
                            rechaza y el error del proveedor no lo explica. */}
                        {esOlva && (
                            <div className="mt-3 space-y-3">
                                <Field label="Peso del paquete (kg)">
                                    <input
                                        type="number"
                                        min={0}
                                        step={0.1}
                                        value={envioData.pesoKg || ''}
                                        onChange={e => set('pesoKg', Number(e.target.value) || 0)}
                                        placeholder="Ej: 1.5"
                                        className={inp}
                                    />
                                </Field>
                                {!ocultarCodigos && !datosProtegidos && <Field label="Clave de retiro (se la mandas al cliente)">
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={4}
                                        value={envioData.claveEnvio}
                                        onChange={e => set('claveEnvio', e.target.value.replace(/\D/g, '').slice(0, 4))}
                                        placeholder={envioData.nroOrden ? '4 dígitos' : 'Vacío: la genera Olva'}
                                        autoComplete="off"
                                        className={inp}
                                        data-testid="olva-clave-retiro"
                                    />
                                </Field>}
                                <PaqueteSugeridoNota paquete={paqueteSugerido} />
                                {datosProtegidos && <p className="text-[11px] leading-4 text-slate-500 dark:text-slate-400" data-testid="aviso-datos-protegidos">{AVISO_DATOS_COURIER_PROTEGIDOS}</p>}
                                <GuiaCourierEstado
                                    courier="OLVA"
                                    transportista={envioData.transportista}
                                    nroOrden={envioData.nroOrden}
                                    pendiente={guiaPend}
                                    onReintentar={handleGenerarGuiaOlva}
                                    reintentando={generandoGuia}
                                />
                                {confirmarOtraGuiaOlva ? (
                                    // Regenerar crea otra guía real y Olva no deja anular la anterior por API.
                                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-900/20" data-testid="olva-confirmar-otra-guia">
                                        <p className="text-xs font-black text-amber-900 dark:text-amber-200">¿Crear otra guía en Olva?</p>
                                        <p className="mt-1 text-[11px] leading-4 text-amber-800 dark:text-amber-300">
                                            La guía {envioData.nroOrden} seguirá registrada en Olva y no se puede anular desde aquí. Olva volverá a enviar sus correos y este despacho quedará con el número nuevo.
                                        </p>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <button type="button" onClick={() => setConfirmarOtraGuiaOlva(false)} className="h-9 rounded-lg border border-amber-300 bg-white px-3 text-xs font-bold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
                                                Cancelar
                                            </button>
                                            <button type="button" onClick={handleGenerarGuiaOlva} className="h-9 rounded-lg bg-amber-500 px-3 text-xs font-black text-white hover:opacity-90">
                                                Crear otra guía
                                            </button>
                                        </div>
                                    </div>
                                ) : datosProtegidos && envioData.nroOrden ? null : (
                                <button
                                    type="button"
                                    onClick={envioData.nroOrden ? () => setConfirmarOtraGuiaOlva(true) : handleGenerarGuiaOlva}
                                    disabled={generandoGuia}
                                    data-testid="generar-guia-olva"
                                    className="w-full h-11 rounded-xl bg-amber-500 text-white text-sm font-black flex items-center justify-center gap-2 hover:bg-amber-600 disabled:opacity-60 transition-colors"
                                    title="Registra el envío en Olva y trae el N° de guía"
                                >
                                    <Icon icon={generandoGuia ? 'svg-spinners:180-ring' : 'solar:document-add-bold-duotone'} className="text-base" />
                                    {envioData.nroOrden ? 'Regenerar guía en Olva' : 'Generar guía en Olva'}
                                </button>
                                )}
                                {puedeGre && (
                                    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300" data-testid="gre-con-guia">
                                        <input type="checkbox" checked={greConGuia} onChange={(e) => cambiarGreConGuia(e.target.checked)} className="h-3.5 w-3.5 rounded" />
                                        Emitir también la guía de remisión (SUNAT) al generar la guía
                                    </label>
                                )}
                                {puedeGre && envioData.nroOrden && (
                                    <GuiaRemisionDespacho key={`gre-${envioData.nroOrden}`} comprobanteId={comprobanteId} serie={ventaRef.serie} correlativo={ventaRef.correlativo} autoEmitir={greAuto} />
                                )}
                            </div>
                        )}
                    </div>
                    )}

                    {esOtraAgencia && (
                        <OtraAgenciaCard
                            agenciaTransporte={envioData.agenciaTransporte ?? ''}
                            claveEnvio={envioData.claveEnvio ?? ''}
                            envio={envioData}
                            onChange={(campo, valor) => set(campo, valor)}
                            inputClass={inp}
                            Field={Field}
                            sinClave={datosProtegidos}
                        />
                    )}

                    {/* SECCIÓN REPARTO PROPIO — lo que pide el motorizado / courier de última milla */}
                    {esPropio && (
                        <div className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50/50 p-4 space-y-3 dark:border-fuchsia-900/40 dark:bg-fuchsia-950/10" data-testid="seccion-reparto-propio">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <p className="text-[11px] font-black uppercase tracking-widest text-fuchsia-700 dark:text-fuchsia-300 flex items-center gap-1.5">
                                    <Icon icon="solar:scooter-bold-duotone" className="text-base" />
                                    Reparto propio / motorizado
                                </p>
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    Sale de: <span className="text-slate-800 dark:text-white">{envioData.sedeOrigenNombre || envioData.establecimiento || 'sede del comprobante'}</span>
                                </span>
                            </div>

                            <Field label="Tipo de venta">
                                <div className="flex flex-wrap gap-2">
                                    {TIPOS_VENTA_REPARTO.map(t => (
                                        <button key={t.value} type="button" title={t.hint}
                                            onClick={() => {
                                                set('tipoVentaReparto', t.value);
                                                const cobra = t.value === 'CONTRAENTREGA' || t.value === 'CONTRAENTREGA_CAMBIO';
                                                if (!cobra) set('formaPagoCobro', 'NO_COBRAR');
                                                else if (envioData.formaPagoCobro === 'NO_COBRAR' || !envioData.formaPagoCobro) set('formaPagoCobro', 'EFECTIVO');
                                            }}
                                            className={`px-3 py-1.5 rounded-xl border-2 text-xs font-bold transition-all ${envioData.tipoVentaReparto === t.value
                                                ? 'border-fuchsia-500 bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/40 dark:text-fuchsia-200'
                                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-fuchsia-300'}`}>
                                            {t.label}
                                        </button>
                                    ))}
                                </div>
                            </Field>

                            <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3">
                                <Field label="Dirección de entrega">
                                    <input type="text" value={envioData.agenciaDestino}
                                        onChange={e => set('agenciaDestino', e.target.value)}
                                        placeholder={aDomicilio ? 'Calle, número, piso (ej: Av. Perú 123, 2do piso)' : 'Agencia donde se deja el pedido'}
                                        className={inp} />
                                    {avisoDireccion && <p className="mt-1 text-[11px] text-slate-400">{avisoDireccion}</p>}
                                </Field>
                                <Field label="Tipo de envío">
                                    <select value={envioData.tipoEnvio} onChange={e => set('tipoEnvio', e.target.value)} className={inp}>
                                        <option value="DOMICILIO">{ETIQUETA_TIPO_ENVIO.DOMICILIO}</option>
                                        <option value="AGENCIA">{ETIQUETA_TIPO_ENVIO.AGENCIA}</option>
                                    </select>
                                </Field>
                            </div>

                            <Field label="Nombre de quien recibe">
                                <input type="text" value={envioData.nombreDestinatario}
                                    onChange={e => set('nombreDestinatario', e.target.value)}
                                    placeholder={/^CLIENTES?\s+VARIOS$/i.test(String(clienteNombreFicha)) ? 'Venta a "Clientes varios": escribe el nombre de quien recibe' : /^WSP\s/i.test(String(clienteNombreFicha)) ? 'El cliente se registró solo con WhatsApp: escribe el nombre para el motorizado' : 'Nombre y apellido de quien recibe el pedido'}
                                    className={inp} />
                            </Field>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <Field label="Distrito de entrega">
                                    <div className="relative">
                                        <input type="text"
                                            value={distritoOpen ? distritoQuery : (envioData.distrito || distritoQuery)}
                                            onFocus={() => { setDistritoQuery(envioData.distrito || ''); setDistritoOpen(true); }}
                                            onChange={e => { setDistritoQuery(e.target.value); setDistritoOpen(true); if (!e.target.value) setDomicilio(distritoBorrado); }}
                                            onBlur={() => setTimeout(() => setDistritoOpen(false), 150)}
                                            placeholder="Escribe el distrito (ej: Ate, Comas, Ancón)"
                                            className={inp} />
                                        {distritoOpen && distritosFiltrados.length > 0 && (
                                            <ul className="absolute z-20 mt-1 w-full max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
                                                {distritosFiltrados.map((u: any) => (
                                                    <li key={u.codigo}>
                                                        <button type="button"
                                                            onMouseDown={e => e.preventDefault()}
                                                            onClick={() => { setDomicilio(distritoElegido(u)); setDistritoQuery(u.distrito); setDistritoOpen(false); }}
                                                            className="w-full px-3 py-2 text-left text-sm hover:bg-fuchsia-50 dark:hover:bg-slate-700">
                                                            <span className="font-semibold text-slate-800 dark:text-white">{u.distrito}</span>
                                                            <span className="ml-2 text-[11px] text-slate-400">{u.provincia?.trim()} · {u.departamento}</span>
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                </Field>
                                <Field label="Coordenadas (opcional)">
                                    <input type="text" value={envioData.coordenadas}
                                        onChange={e => set('coordenadas', e.target.value)}
                                        placeholder="-12.0464, -77.0428 (pegar de Google Maps)" className={inp} />
                                </Field>
                            </div>

                            {/* Provincia y referencia: solo cuando el motorizado va a la casa. */}
                            {aDomicilio && (
                                <CamposDomicilio valor={envioData} onChange={setDomicilio} ubigeos={ubigeos} conDistrito={false} />
                            )}

                            <div className={`grid gap-3 ${cobraEnDestino ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                                {cobraEnDestino && (
                                    <Field label="Monto a cobrar al entregar (S/)">
                                        <input type="number" min={0} step={0.01} value={envioData.montoCOD || ''}
                                            onChange={e => set('montoCOD', Number(e.target.value) || 0)}
                                            placeholder="0.00 = lo que falta por pagar del comprobante" className={inp} />
                                    </Field>
                                )}
                                <Field label={cobraEnDestino ? 'El cliente paga con' : 'Cobro en destino'}>
                                    <select value={envioData.formaPagoCobro || (cobraEnDestino ? '' : 'NO_COBRAR')}
                                        onChange={e => set('formaPagoCobro', e.target.value)}
                                        disabled={!cobraEnDestino}
                                        className={inp + (cobraEnDestino ? '' : ' opacity-60')}>
                                        <option value="">Seleccionar</option>
                                        {FORMAS_PAGO_COBRO.filter(f => cobraEnDestino ? f.value !== 'NO_COBRAR' : f.value === 'NO_COBRAR').map(f => (
                                            <option key={f.value} value={f.value}>{f.label}</option>
                                        ))}
                                    </select>
                                </Field>
                            </div>

                            <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                                <input type="checkbox" className="mt-0.5" checked={!!envioData.revisarProducto}
                                    onChange={e => set('revisarProducto', e.target.checked)} />
                                <span>El cliente puede revisar el producto antes de pagar.</span>
                            </label>
                            <p className="text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                                Estos datos salen en <b>Exportar reparto</b> del Panel de Despacho con el formato de carga masiva del motorizado (nombre, teléfono, distrito, dirección, fecha, detalle, monto a cobrar, forma de pago).
                            </p>
                        </div>
                    )}

                    {/* SECCIÓN 3: Celular + Paquetes + Turno (+ Fecha y N° Orden para no-Shalom) */}
                    <div className="grid grid-cols-3 gap-3">
                        <Field label="Celular destinatario">
                            <input type="text" value={envioData.celularDest}
                                onChange={e => set('celularDest', e.target.value)}
                                placeholder="9XXXXXXXX" className={inp} />
                        </Field>
                        <Field label="N° Paquetes">
                            <input type="number" min={1} value={envioData.nroPaquetes}
                                onChange={e => set('nroPaquetes', e.target.value === '' ? '' : Number(e.target.value))} className={inp} />
                        </Field>
                        <Field label="Turno">
                            <Select
                                label=""
                                name="turnoEnvio"
                                error=""
                                value={TURNOS.find(t => t.value === envioData.turnoEnvio)?.label ?? ''}
                                options={TURNOS.map(t => ({ id: t.value, value: t.label }))}
                                onChange={(id) => set('turnoEnvio', String(id))}
                            />
                        </Field>

                        {/* Fecha y N° Orden solo para couriers no-Shalom (para Shalom van en su propio card) */}
                        {!esShalom && (<>
                            {/* "Fecha" a secas pasaba desapercibido: es el día en que sale el
                                pedido (ELEINN, 10-12). Igual que en el POS: "Fecha de envío". */}
                            <Calendar
                                text="Fecha de envío"
                                className="[&_label]:!text-[13px] [&_label]:!text-violet-700 dark:[&_label]:!text-violet-300 [&_input]:!border-2 [&_input]:!border-violet-400 [&_input]:!font-semibold"
                                name="fechaEstimada"
                                value={envioData.fechaEstimada ? moment(envioData.fechaEstimada).format('DD/MM/YYYY') : ''}
                                onChange={(date) => {
                                    if (!date) { set('fechaEstimada', ''); return; }
                                    const parsed = moment(date, 'DD/MM/YYYY');
                                    set('fechaEstimada', parsed.isValid() ? parsed.format('YYYY-MM-DD') : '');
                                }}
                            />
                            {!ocultarCodigos && <Field label="N° Orden courier">
                                <input type="text" value={envioData.nroOrden}
                                    onChange={e => set('nroOrden', e.target.value)}
                                    readOnly={datosProtegidos}
                                    title={datosProtegidos ? AVISO_DATOS_COURIER_PROTEGIDOS : undefined}
                                    placeholder="Número de orden" className={`${inp} ${datosProtegidos ? soloLectura : ''}`} />
                            </Field>}
                        </>)}
                    </div>

                    {/* SECCIÓN 4: Personal */}
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <Icon icon="solar:users-group-rounded-bold-duotone" className="text-indigo-400" />
                            Personal asignado
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            {esPropio && (
                                <Field label="Repartidor">
                                    {repartidores.length > 0 ? (
                                        <select
                                            value={envioData.repartidorId}
                                            onChange={e => {
                                                set('repartidorId', e.target.value);
                                                const selected = repartidores.find(r => String(r.id) === e.target.value);
                                                set('repartidor', selected?.nombre ?? '');
                                                // La persona es de ese repartidor: al cambiarlo se vuelve a elegir.
                                                set('repartidorPersona', '');
                                            }}
                                            className={inp}
                                        >
                                            <option value="">Seleccionar repartidor</option>
                                            {repartidores.map(r => (
                                                <option key={r.id} value={r.id}>
                                                    {r.nombre}{r.celular ? ` · ${r.celular}` : ''}{r.sede?.nombre ? ` · ${r.sede.nombre}` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input type="text" value={envioData.repartidor}
                                            onChange={e => set('repartidor', e.target.value)}
                                            placeholder="Nombre del repartidor" className={inp} />
                                    )}
                                    <PersonaRepartidorSelect
                                        personas={repartidores.find(r => String(r.id) === String(envioData.repartidorId))?.personas}
                                        value={envioData.repartidorPersona}
                                        onChange={v => set('repartidorPersona', v)}
                                        className={`${inp} mt-2`}
                                    />
                                </Field>
                            )}
                            <Field label="Empaquetador">
                                <input type="text" value={envioData.empaquetador}
                                    onChange={e => set('empaquetador', e.target.value)}
                                    placeholder="Nombre del empaquetador" className={inp} />
                            </Field>
                        </div>
                    </div>

                    {/* Observaciones */}
                    <Field label="Observaciones">
                        <input type="text" value={envioData.observaciones}
                            onChange={e => set('observaciones', e.target.value)}
                            placeholder="Instrucciones especiales de embalaje o entrega..." className={inp} />
                    </Field>

                    {/* Monto cobrado al cliente — solo editable en NV (informales) */}
                    {esNV && (
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                <Icon icon="solar:wallet-money-bold-duotone" className="text-indigo-400" />
                                {esPropio ? 'Adelanto ya pagado antes del envío' : 'Monto cobrado al cliente'}
                            </p>
                            {esPropio && (
                                <p className="-mt-1 mb-2 text-[11px] leading-4 text-slate-500 dark:text-slate-400">Solo lo que el cliente <b>ya pagó</b> (Yape, transferencia…) antes de salir el pedido. Lo que cobra el motorizado en la puerta va arriba, en <b>Monto a cobrar al entregar</b>.</p>
                            )}
                            <div className={`grid gap-3 ${Number(envioData.costoEnvio) > 0 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                <Field label={esPropio ? 'Adelanto ya pagado (S/)' : 'Monto cobrado / adelanto (S/)'}>
                                    <input
                                        type="number"
                                        min={0}
                                        step={0.01}
                                        value={envioData.costoEnvio ?? 0}
                                        onChange={e => set('costoEnvio', Number(e.target.value) || 0)}
                                        placeholder={esPropio ? '0 si el cliente paga todo al motorizado' : '0.00 — dejar en 0 si no aplica'}
                                        className={inp}
                                    />
                                </Field>
                                {Number(envioData.costoEnvio) > 0 && (
                                    <Field label="Aplicar como">
                                        <div className="flex gap-2 w-full">
                                            {[
                                                { value: 'ADELANTO', label: 'Adelanto' },
                                                { value: 'ITEM_ENVIO', label: 'Item envío' },
                                                { value: 'NEGOCIO', label: 'Negocio absorbe' },
                                            ].map(opt => (
                                                <button key={opt.value} type="button"
                                                    onClick={() => {
                                                        set('aplicacionMontoCliente', opt.value);
                                                        set('pagarFlete', opt.value === 'NEGOCIO' ? 'NEGOCIO' : 'CLIENTE');
                                                    }}
                                                    className={`flex-1 py-2.5 rounded-xl border-2 text-xs font-bold transition-all ${(envioData.aplicacionMontoCliente ?? 'ADELANTO') === opt.value
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                                                        : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300 dark:hover:border-slate-600'
                                                    }`}>
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    </Field>
                                )}
                            </div>
                            {Number(envioData.costoEnvio) > 0 && (envioData.aplicacionMontoCliente ?? 'ADELANTO') === 'ADELANTO' && (
                                <p className="mt-2 text-[11px] font-semibold text-blue-600 dark:text-blue-300 flex items-center gap-1">
                                    <Icon icon="solar:card-recive-bold-duotone" className="text-base" />
                                    Se registrará como adelanto y el panel mostrará el saldo pendiente.
                                </p>
                            )}
                            {Number(envioData.costoEnvio) > 0 && envioData.aplicacionMontoCliente === 'ITEM_ENVIO' && (
                                <p className="mt-2 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                    <Icon icon="solar:bill-check-bold-duotone" className="text-base" />
                                    Este monto queda como cobro de envío, no como pago adelantado.
                                </p>
                            )}
                            <Field label="Pago al courier (S/)">
                                <input
                                    type="number"
                                    min={0}
                                    step={0.01}
                                    value={envioData.costoCourier ?? ''}
                                    onChange={e => set('costoCourier', e.target.value)}
                                    placeholder="Lo que le pagas por este envío"
                                    className={inp}
                                />
                                <p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                                    Es tu <b>gasto</b>, no lo que cobras al cliente. Se suma en el reporte de envíos por courier.
                                </p>
                            </Field>
                        </div>
                    )}

                    {/* Resumen */}
                    {(selectedCourier || envioData.agenciaDestino) && (
                        <div className="flex items-center gap-3 px-4 py-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800/40">
                            <Icon icon="solar:info-circle-bold-duotone" className="text-indigo-500 text-lg flex-shrink-0" />
                            <p className="text-xs text-indigo-700 dark:text-indigo-300 font-semibold">
                                {selectedCourier?.label ?? '—'}
                                {' · '}{envioData.tipoEnvio === 'AGENCIA' ? ETIQUETA_TIPO_ENVIO.AGENCIA : ETIQUETA_TIPO_ENVIO.DOMICILIO}
                                {envioData.agenciaDestino ? ` · ${envioData.agenciaDestino}` : ''}
                                {envioData.nroPaquetes > 1 ? ` · ${envioData.nroPaquetes} paquetes` : ''}
                                {envioData.establecimiento ? ` · ${envioData.establecimiento}` : ''}
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 pb-6 pt-3 flex gap-3 flex-shrink-0 border-t border-slate-100 dark:border-slate-800">
                    <button type="button" onClick={onClose} disabled={saving}
                        className="flex-1 h-11 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                        Cancelar
                    </button>
                    <button type="button" onClick={handleConfirmar} disabled={saving}
                        className="flex-[2] h-11 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-black text-sm shadow-lg shadow-indigo-500/25 hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                        {saving ? (
                            <Icon icon="eos-icons:loading" className="text-lg" />
                        ) : (
                            <Icon icon="solar:check-circle-bold" className="text-lg" />
                        )}
                        Guardar cambios
                    </button>
                </div>
            </div>
        </div>
    );
}
