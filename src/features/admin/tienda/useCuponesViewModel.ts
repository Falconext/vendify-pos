import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { del, get, patch, post, put } from '@/utils/fetch';
import useAlertStore from '@/zustand/alert';
import { useThemeStore } from '@/zustand/theme';
import { getThemeColor } from '@/utils/themeConfig';
import {
    FORM_CUPON_VACIO,
    estadoCupon,
    formDesdeCupon,
    normalizarCuponAdmin,
    payloadCupon,
    validarFormCupon,
    type CuponTiendaAdmin,
    type ErroresCupon,
    type EstadoCuponLista,
    type FormCupon,
} from './cuponesTienda';

export interface OpcionCatalogo {
    id: number;
    nombre: string;
    detalle?: string;
}

export type FiltroCupones = 'TODOS' | EstadoCuponLista;

const avisar = (mensaje: string, tipo: 'success' | 'error') => useAlertStore.getState().alert(mensaje, tipo);

/** Pantalla Tienda Virtual → Cupones. */
export function useCuponesViewModel() {
    const { sidebarColor } = useThemeStore();
    const t = getThemeColor(sidebarColor);

    const [cupones, setCupones] = useState<CuponTiendaAdmin[]>([]);
    const [cargando, setCargando] = useState(true);
    const [filtro, setFiltro] = useState<FiltroCupones>('TODOS');
    const [busqueda, setBusqueda] = useState('');

    const [modalAbierto, setModalAbierto] = useState(false);
    const [editando, setEditando] = useState<CuponTiendaAdmin | null>(null);
    const [form, setForm] = useState<FormCupon>(FORM_CUPON_VACIO);
    const [errores, setErrores] = useState<ErroresCupon>({});
    const [guardando, setGuardando] = useState(false);
    const [porEliminar, setPorEliminar] = useState<CuponTiendaAdmin | null>(null);

    const [categorias, setCategorias] = useState<OpcionCatalogo[]>([]);
    const [productos, setProductos] = useState<OpcionCatalogo[]>([]);
    // Productos vistos (búsqueda + los ya elegidos) para mostrar su nombre.
    const productosVistos = useRef(new Map<number, OpcionCatalogo>());

    const cargar = useCallback(async () => {
        setCargando(true);
        const resp = await get<unknown[]>('tienda/cupones');
        if (resp.success && Array.isArray(resp.data)) {
            setCupones(resp.data.map((c) => normalizarCuponAdmin(c as Record<string, unknown>)));
        } else if (!resp.success) {
            avisar(resp.error || 'No se pudieron cargar los cupones', 'error');
        }
        setCargando(false);
    }, []);

    const cargarCategorias = useCallback(async () => {
        if (categorias.length) return;
        const resp = await get<any[]>('categoria/listar');
        if (resp.success && Array.isArray(resp.data)) {
            setCategorias(
                resp.data.map((c: any) => ({
                    id: Number(c.id),
                    nombre: String(c.nombre ?? ''),
                    detalle: c.padre?.nombre ? `en ${c.padre.nombre}` : undefined,
                })),
            );
        }
    }, [categorias.length]);

    const buscarProductos = useCallback(async (texto: string) => {
        const params = new URLSearchParams({ limit: '30', page: '1' });
        if (texto.trim()) params.set('search', texto.trim());
        const resp = await get<any>(`productos?${params.toString()}`);
        const lista: any[] = Array.isArray(resp.data?.productos) ? resp.data.productos : [];
        const opciones = lista.map((p) => ({
            id: Number(p.id),
            nombre: String(p.descripcion ?? ''),
            detalle: p.precioUnitario != null ? `S/ ${Number(p.precioUnitario).toFixed(2)}` : undefined,
        }));
        opciones.forEach((o) => productosVistos.current.set(o.id, o));
        setProductos(opciones);
    }, []);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    const filtrados = useMemo(() => {
        const q = busqueda.trim().toUpperCase();
        return cupones.filter(
            (c) =>
                (filtro === 'TODOS' || estadoCupon(c) === filtro) &&
                (!q || c.codigo.includes(q) || String(c.descripcion ?? '').toUpperCase().includes(q)),
        );
    }, [cupones, filtro, busqueda]);

    const abrirNuevo = () => {
        setEditando(null);
        setForm(FORM_CUPON_VACIO);
        setErrores({});
        setModalAbierto(true);
    };

    const abrirEditar = (c: CuponTiendaAdmin) => {
        setEditando(c);
        setForm(formDesdeCupon(c));
        setErrores({});
        setModalAbierto(true);
        if (c.alcance === 'CATEGORIAS') void cargarCategorias();
        if (c.alcance === 'PRODUCTOS') void buscarProductos('');
    };

    const cerrarModal = () => {
        if (!guardando) setModalAbierto(false);
    };

    const actualizar = <K extends keyof FormCupon>(campo: K, valor: FormCupon[K]) => {
        setForm((prev) => ({ ...prev, [campo]: valor }));
        setErrores((prev) => (prev[campo] ? { ...prev, [campo]: undefined } : prev));
        if (campo === 'alcance' && valor === 'CATEGORIAS') void cargarCategorias();
        if (campo === 'alcance' && valor === 'PRODUCTOS') void buscarProductos('');
    };

    const alternarId = (campo: 'categoriaIds' | 'productoIds', id: number) => {
        setForm((prev) => {
            const actual = prev[campo];
            return { ...prev, [campo]: actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id] };
        });
        setErrores((prev) => ({ ...prev, [campo]: undefined }));
    };

    const nombreProducto = (id: number) => productosVistos.current.get(id)?.nombre ?? `Producto #${id}`;

    const guardar = async () => {
        const encontrados = validarFormCupon(form);
        setErrores(encontrados);
        if (Object.values(encontrados).some(Boolean)) return;
        setGuardando(true);
        const body = payloadCupon(form);
        const resp = editando ? await put(`tienda/cupones/${editando.id}`, body) : await post('tienda/cupones', body);
        setGuardando(false);
        if (!resp.success) {
            const mensaje = resp.error || 'No se pudo guardar el cupón';
            // El código repetido se marca en su campo.
            if (/código/i.test(mensaje)) setErrores((prev) => ({ ...prev, codigo: mensaje }));
            avisar(mensaje, 'error');
            return;
        }
        avisar(editando ? 'Cupón actualizado' : 'Cupón creado', 'success');
        setModalAbierto(false);
        void cargar();
    };

    const alternarActivo = async (c: CuponTiendaAdmin) => {
        const resp = await patch(`tienda/cupones/${c.id}/estado`, { activo: !c.activo });
        if (!resp.success) return avisar(resp.error || 'No se pudo cambiar el estado', 'error');
        setCupones((prev) => prev.map((x) => (x.id === c.id ? { ...x, activo: !c.activo } : x)));
    };

    const confirmarEliminar = async () => {
        if (!porEliminar) return;
        const resp = await del(`tienda/cupones/${porEliminar.id}`);
        setPorEliminar(null);
        if (!resp.success) return avisar(resp.error || 'No se pudo eliminar el cupón', 'error');
        avisar('Cupón eliminado', 'success');
        setCupones((prev) => prev.filter((x) => x.id !== porEliminar.id));
    };

    return {
        t,
        cupones,
        filtrados,
        cargando,
        filtro,
        setFiltro,
        busqueda,
        setBusqueda,
        recargar: cargar,
        modalAbierto,
        editando,
        form,
        errores,
        guardando,
        abrirNuevo,
        abrirEditar,
        cerrarModal,
        actualizar,
        alternarId,
        guardar,
        alternarActivo,
        porEliminar,
        setPorEliminar,
        confirmarEliminar,
        categorias,
        productos,
        buscarProductos,
        nombreProducto,
    };
}
