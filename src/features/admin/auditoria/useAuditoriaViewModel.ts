import { useCallback, useEffect, useMemo, useState } from 'react';
import moment from 'moment';
import { get } from '@/utils/fetch';
import { hoyLima } from '@/utils/fechaLima';
import { useDebounce } from '@/hooks/useDebounce';
import useAlertStore from '@/zustand/alert';
import type { FiltrosAuditoria, PaginacionAuditoria, RegistroAuditoria } from './AuditoriaModel';

interface RespuestaLista {
    registros: RegistroAuditoria[];
    paginacion: PaginacionAuditoria;
}
interface RespuestaFiltros {
    modulos: string[];
    usuarios: { id: number; nombre: string }[];
}

/** Por defecto, los últimos 7 días: lo que se suele venir a revisar. */
const haceUnaSemana = () => moment(hoyLima(), 'YYYY-MM-DD').subtract(6, 'days').format('YYYY-MM-DD');
const filtrosIniciales = (): FiltrosAuditoria => ({
    fechaInicio: haceUnaSemana(),
    fechaFin: hoyLima(),
    modulo: '',
    usuarioId: '',
});

export function useAuditoriaViewModel() {
    const { alert } = useAlertStore();
    const [filtros, setFiltros] = useState<FiltrosAuditoria>(filtrosIniciales);
    const [busqueda, setBusqueda] = useState('');
    const busquedaLenta = useDebounce(busqueda, 400);
    const [pagina, setPagina] = useState(1);
    const [porPagina, setPorPagina] = useState(20);
    const [registros, setRegistros] = useState<RegistroAuditoria[]>([]);
    const [total, setTotal] = useState(0);
    const [cargando, setCargando] = useState(true);
    const [usuarios, setUsuarios] = useState<{ id: number; nombre: string }[]>([]);
    const [seleccionado, setSeleccionado] = useState<RegistroAuditoria | null>(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        const query = new URLSearchParams({ page: String(pagina), limit: String(porPagina) });
        if (filtros.fechaInicio) query.set('fechaInicio', filtros.fechaInicio);
        if (filtros.fechaFin) query.set('fechaFin', filtros.fechaFin);
        if (filtros.modulo) query.set('modulo', filtros.modulo);
        if (filtros.usuarioId) query.set('usuarioId', filtros.usuarioId);
        if (busquedaLenta.trim()) query.set('search', busquedaLenta.trim());

        const resp = await get<RespuestaLista>(`auditoria?${query.toString()}`);
        if (resp.success && resp.data) {
            setRegistros(resp.data.registros ?? []);
            setTotal(resp.data.paginacion?.total ?? 0);
        } else {
            setRegistros([]);
            setTotal(0);
            alert('No se pudo cargar la auditoría', 'error');
        }
        setCargando(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pagina, porPagina, filtros, busquedaLenta]);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    useEffect(() => {
        void get<RespuestaFiltros>('auditoria/filtros').then((resp) => {
            if (resp.success && resp.data) setUsuarios(resp.data.usuarios ?? []);
        });
    }, []);

    const cambiarFiltro = (campo: keyof FiltrosAuditoria, valor: string) => {
        setPagina(1);
        setFiltros((prev) => ({ ...prev, [campo]: valor }));
    };

    /** El calendario entrega DD/MM/YYYY; el servidor espera YYYY-MM-DD. */
    const cambiarFecha = (fecha: string, campo: string) => {
        if (!moment(fecha, 'DD/MM/YYYY', true).isValid()) return;
        cambiarFiltro(campo as keyof FiltrosAuditoria, moment(fecha, 'DD/MM/YYYY').format('YYYY-MM-DD'));
    };

    const cambiarBusqueda = (valor: string) => {
        setPagina(1);
        setBusqueda(valor);
    };

    const limpiar = () => {
        setPagina(1);
        setBusqueda('');
        setFiltros(filtrosIniciales());
    };

    const paginas = useMemo(
        () => Array.from({ length: Math.ceil(total / porPagina) }, (_, i) => i + 1),
        [total, porPagina],
    );

    return {
        filtros,
        busqueda,
        registros,
        total,
        cargando,
        usuarios,
        seleccionado,
        pagina,
        paginas,
        indicePrimero: (pagina - 1) * porPagina,
        indiceUltimo: pagina * porPagina,
        acciones: {
            cambiarFiltro,
            cambiarFecha,
            cambiarBusqueda,
            limpiar,
            recargar: cargar,
            setPagina,
            setPorPagina: (n: number) => {
                setPagina(1);
                setPorPagina(n);
            },
            abrir: setSeleccionado,
            cerrar: () => setSeleccionado(null),
        },
    };
}
