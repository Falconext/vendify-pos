import { useState, useEffect, useMemo, useRef } from 'react';
import { useCombosStore, Combo } from '@/zustand/combos';
import { useProductsStore } from '@/zustand/products';
import { useThemeStore } from '@/zustand/theme';
import { getThemeColor } from '@/utils/themeConfig';
import apiClient from '@/utils/apiClient';
import useAlertStore from '@/zustand/alert';
import { etiquetaProductoKit, opcionesDeKit, requiereVariante } from './kitOpciones';

const initialForm = {
    nombre: '', descripcion: '', imagenUrl: '', precioCombo: 0, codigoBarras: '',
    activo: true, fechaInicio: '', fechaFin: '',
    items: [] as { productoId: number; cantidad: number }[],
};

export const useCombosViewModel = () => {
    const { combos, loading, fetchCombos, createCombo, updateCombo, deleteCombo, toggleActivo: toggleComboActivo } = useCombosStore();
    const { products, getAllProducts } = useProductsStore();
    const { sidebarColor } = useThemeStore();
    const t = getThemeColor(sidebarColor);

    const [showModal, setShowModal] = useState(false);
    const [editingCombo, setEditingCombo] = useState<Combo | null>(null);
    const [uploading, setUploading] = useState(false);
    const [form, setForm] = useState(initialForm);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [generandoCodigo, setGenerandoCodigo] = useState(false);
    // Etiquetas: combos a imprimir (null = modal cerrado) y la selección múltiple.
    const [etiquetasIds, setEtiquetasIds] = useState<number[] | null>(null);
    const [seleccionEtiquetas, setSeleccionEtiquetas] = useState<Set<number>>(new Set());

    /**
     * Lo que ofrece el selector: un producto con tallas/colores entra como cada
     * una de sus tallas (el padre no se ofrece).
     */
    const opcionesProducto = useMemo(() => opcionesDeKit(products), [products]);

    /**
     * El producto de un item: la talla o el producto del catálogo y, de
     * respaldo, lo que trae el propio kit (una talla puede no estar cargada).
     */
    const buscarEnCatalogo = (productoId: number): any =>
        opcionesProducto.find((p) => Number(p.id) === Number(productoId))
        ?? products.find((p) => Number(p.id) === Number(productoId))
        ?? (editingCombo?.items as any[] | undefined)?.find((i) => Number(i.productoId) === Number(productoId))?.producto
        ?? null;

    useEffect(() => {
        fetchCombos(true);
        getAllProducts({ limit: 500 });
    }, []);

    const refreshCombos = () => {
        fetchCombos(true);
    };

    const abrirModal = (combo?: Combo) => {
        if (combo) {
            setEditingCombo(combo);
            setForm({
                nombre: combo.nombre, descripcion: combo.descripcion || '',
                imagenUrl: combo.imagenUrl || '', precioCombo: Number(combo.precioCombo),
                codigoBarras: combo.codigoBarras || '',
                activo: combo.activo, fechaInicio: combo.fechaInicio ? combo.fechaInicio.split('T')[0] : '',
                fechaFin: combo.fechaFin ? combo.fechaFin.split('T')[0] : '',
                items: combo.items.map(i => ({ productoId: i.productoId, cantidad: i.cantidad })),
            });
        } else {
            setEditingCombo(null);
            setForm(initialForm);
        }
        setShowModal(true);
    };

    const cerrarModal = () => { setShowModal(false); setEditingCombo(null); };

    const agregarProducto = () => setForm(prev => ({ ...prev, items: [...prev.items, { productoId: 0, cantidad: 1 }] }));

    const actualizarItem = (index: number, field: 'productoId' | 'cantidad', value: number) => {
        setForm(prev => ({ ...prev, items: prev.items.map((item, i) => i === index ? { ...item, [field]: value } : item) }));
    };

    const eliminarItem = (index: number) => setForm(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));

    const getProductOptionLabel = (productoId: number) => {
        const product = buscarEnCatalogo(productoId);
        if (!product) return '';
        return etiquetaProductoKit(product);
    };

    const calcularPrecioRegular = () => form.items.reduce((sum, item) => {
        const producto = buscarEnCatalogo(item.productoId);
        return producto ? sum + Number(producto.precioUnitario) * item.cantidad : sum;
    }, 0);

    /**
     * Lo que le cuesta al negocio armar el kit: costo de cada producto por su
     * cantidad, con el mismo criterio del editor de producto (precio y costo
     * tal como están cargados). Los productos sin costo no suman y se avisan.
     */
    const calcularCosto = () => {
        let costo = 0;
        const sinCosto: string[] = [];
        for (const item of form.items) {
            const producto = buscarEnCatalogo(item.productoId);
            if (!producto) continue;
            const unitario = Number(producto.costoUnitario ?? producto.costoPromedio ?? 0);
            if (unitario > 0) costo += unitario * item.cantidad;
            else sinCosto.push(String(producto.descripcion || '').toUpperCase());
        }
        return { costo, sinCosto };
    };

    const calcularDescuento = () => {
        const precioRegular = calcularPrecioRegular();
        return precioRegular === 0 ? 0 : ((precioRegular - form.precioCombo) / precioRegular) * 100;
    };

    const guardarCombo = async () => {
        if (!form.nombre.trim()) return useAlertStore.getState().alert('El nombre es requerido', 'error');
        if (form.items.length < 2) return useAlertStore.getState().alert('Un kit debe tener al menos 2 productos', 'error');
        if (form.items.some(i => i.productoId === 0)) return useAlertStore.getState().alert('Selecciona todos los productos', 'error');
        // Solo se frena lo nuevo: el padre que el kit ya tenía se deja guardar
        // (igual que el backend) para no bloquear un cambio de precio.
        const yaEnElKit = new Set((editingCombo?.items ?? []).map((i) => Number(i.productoId)));
        const sinTalla = form.items
            .filter((i) => !yaEnElKit.has(Number(i.productoId)) && requiereVariante(buscarEnCatalogo(i.productoId)))
            .map((i) => String(buscarEnCatalogo(i.productoId)?.descripcion || '').toUpperCase());
        if (sinTalla.length) return useAlertStore.getState().alert(`Elige la talla o color de: ${sinTalla.join(', ')}`, 'error');
        if (form.precioCombo <= 0) return useAlertStore.getState().alert('El precio del kit debe ser mayor a 0', 'error');
        // El precio del kit es libre: puede costar más que por separado (pedido de
        // PUNTO FERRETERO, 03-12). Sin descuento, la tienda no lo muestra tachado.

        const payload = {
            nombre: form.nombre, descripcion: form.descripcion || undefined,
            imagenUrl: form.imagenUrl || undefined, precioCombo: form.precioCombo,
            // Vacío = sin código (al editar, lo quita).
            codigoBarras: form.codigoBarras.trim() || null,
            activo: form.activo, fechaInicio: form.fechaInicio || undefined,
            fechaFin: form.fechaFin || undefined, items: form.items,
        };

        const success = editingCombo ? await updateCombo(editingCombo.id, payload) : await createCombo(payload);
        if (success) cerrarModal();
    };

    const handleUploadImage = async (comboId: number, file: File) => {
        try {
            setUploading(true);
            const fd = new FormData();
            fd.append('file', file);
            const resp = await apiClient.post(`/combos/${comboId}/imagen`, fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const nuevaUrl = resp.data?.url || resp.data?.imagenUrl || resp.data?.data?.url;
            if (nuevaUrl) setForm(prev => ({ ...prev, imagenUrl: nuevaUrl }));
            await fetchCombos(true);
            useAlertStore.getState().alert('Imagen subida correctamente', 'success');
        } catch (error: unknown) {
            const err = error as {
                response?: {
                    data?: {
                        message?: string;
                    };
                };
            };
            useAlertStore.getState().alert(
                err.response?.data?.message || 'Error al subir imagen',
                'error',
            );
        } finally {
            setUploading(false);
        }
    };

    const onFileSelect = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (editingCombo) await handleUploadImage(editingCombo.id, file);
        else useAlertStore.getState().alert('Primero guarda el kit para poder subir la imagen al servidor.', 'info');
    };

    /**
     * Botón "Generar" del código de barras: pide al servidor un EAN-13 interno
     * libre (no choca con otro combo ni con ningún producto). Se guarda con el kit.
     */
    const generarCodigoBarras = async () => {
        setGenerandoCodigo(true);
        try {
            const qs = editingCombo ? `?comboId=${editingCombo.id}` : '';
            const resp = await apiClient.get(`/combos/codigo-barras/sugerido${qs}`);
            const codigo = resp.data?.data?.codigoBarras ?? resp.data?.codigoBarras;
            if (codigo) setForm(prev => ({ ...prev, codigoBarras: String(codigo) }));
        } catch (error: any) {
            useAlertStore.getState().alert(error?.response?.data?.message || 'No se pudo generar el código', 'error');
        } finally {
            setGenerandoCodigo(false);
        }
    };

    const alternarSeleccionEtiqueta = (id: number) =>
        setSeleccionEtiquetas(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });

    const abrirEtiquetas = (ids: number[]) => { if (ids.length) setEtiquetasIds(ids); };

    // Al cerrar se refresca: "Generar los que faltan" pudo asignar códigos.
    const cerrarEtiquetas = () => { setEtiquetasIds(null); fetchCombos(true); };

    const handleEliminarCombo = async (id: number) => {
        if (!confirm('¿Estás seguro de eliminar este kit?')) return;
        await deleteCombo(id);
    };

    return {
        combos, loading, products, t,
        showModal, editingCombo, form, setForm, uploading, fileInputRef,
        abrirModal, cerrarModal, agregarProducto, actualizarItem, eliminarItem,
        getProductOptionLabel, buscarEnCatalogo, requiereVariante, opcionesProducto,
        calcularPrecioRegular, calcularDescuento, calcularCosto, guardarCombo, onFileSelect,
        handleEliminarCombo, toggleComboActivo, refreshCombos,
        generandoCodigo, generarCodigoBarras,
        etiquetasIds, abrirEtiquetas, cerrarEtiquetas,
        seleccionEtiquetas, setSeleccionEtiquetas, alternarSeleccionEtiqueta,
    };
};
