/**
 * Ventas › Preventas (Empresa.preventaEnPedidos).
 *
 * Lo que se vendió en notas de pedido sin stock: qué sigue esperando
 * mercadería, qué ya tiene todo apartado y se puede convertir en venta, y
 * cuánto falta de cada producto. El reparto lo hace el backend cada vez que
 * entra stock; acá solo se mira (y el administrador puede forzar un recálculo).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import moment from 'moment';
import { useAuthStore } from '@/zustand/auth';
import useAlertStore from '@/zustand/alert';
import {
    ESTADOS, PESTANAS, RESUMEN_VACIO, cantidadLegible, estadoDePestana, faltaPedirAlProveedor, filtrarProductos,
    porcentajeAsignado, textoProgreso,
    type LineaPreventa, type PestanaPreventas, type ProductoPreventa, type RespuestaPreventas,
} from './preventasModelo';
import { listarPreventas, listarProductosPreventa, recalcularPreventas } from './preventasApi';

const LIMITE = 50;

function Progreso({ asignada, cantidad }: { asignada: number; cantidad: number }) {
    const pct = porcentajeAsignado(asignada, cantidad);
    return (
        <div className="min-w-[110px]">
            <div className="flex items-center justify-between text-xs font-bold text-gray-700 dark:text-gray-200">
                <span data-testid="preventa-progreso">{textoProgreso(asignada, cantidad)}</span>
                <span className="text-gray-400">{pct}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-amber-500' : 'bg-red-400'}`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
}

export default function PreventasPage() {
    const auth = useAuthStore((s: any) => s.auth);
    const { alert } = useAlertStore();
    const activa = Boolean(auth?.empresa?.preventaEnPedidos);
    const esAdmin = auth?.rol === 'ADMIN_EMPRESA' || auth?.rol === 'ADMIN_SISTEMA';

    const [pestana, setPestana] = useState<PestanaPreventas>('PENDIENTES');
    const [buscarTexto, setBuscarTexto] = useState('');
    const [buscar, setBuscar] = useState('');
    const [page, setPage] = useState(1);
    const [productoId, setProductoId] = useState<number | null>(null);

    const [respuesta, setRespuesta] = useState<RespuestaPreventas | null>(null);
    const [productos, setProductos] = useState<ProductoPreventa[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [recalculando, setRecalculando] = useState(false);
    const pedido = useRef(0);

    // La búsqueda espera a que se deje de escribir.
    useEffect(() => {
        const id = window.setTimeout(() => { setBuscar(buscarTexto.trim()); setPage(1); }, 400);
        return () => window.clearTimeout(id);
    }, [buscarTexto]);

    const cargar = useCallback(async () => {
        const turno = ++pedido.current;
        setCargando(true);
        try {
            if (pestana === 'PRODUCTOS') {
                const lista = await listarProductosPreventa();
                if (turno !== pedido.current) return;
                setProductos(Array.isArray(lista) ? lista : []);
            } else {
                const r = await listarPreventas({ estado: estadoDePestana(pestana), productoId, buscar, page, limit: LIMITE });
                if (turno !== pedido.current) return;
                setRespuesta({
                    data: Array.isArray(r?.data) ? r.data : [],
                    total: Number(r?.total) || 0,
                    page: Number(r?.page) || page,
                    totalPages: Number(r?.totalPages) || 1,
                    resumen: { ...RESUMEN_VACIO, ...(r?.resumen ?? {}) },
                });
            }
            setError(null);
        } catch (e: any) {
            if (turno !== pedido.current) return;
            setError(e.message);
        } finally {
            if (turno === pedido.current) setCargando(false);
        }
    }, [pestana, productoId, buscar, page]);

    useEffect(() => {
        if (activa) void cargar();
    }, [cargar, activa]);

    const resumen = respuesta?.resumen ?? RESUMEN_VACIO;
    const lineas = respuesta?.data ?? [];
    const totalPages = respuesta?.totalPages ?? 1;
    const productosVisibles = useMemo(() => filtrarProductos(productos, buscar), [productos, buscar]);

    const cambiarPestana = (clave: PestanaPreventas) => {
        setPestana(clave);
        setPage(1);
        if (clave === 'PRODUCTOS') setProductoId(null);
    };

    const verProducto = (p: ProductoPreventa) => {
        setProductoId(p.productoId);
        setBuscarTexto('');
        setBuscar('');
        setPage(1);
        setPestana('PENDIENTES');
    };

    const recalcular = async () => {
        if (recalculando) return;
        setRecalculando(true);
        try {
            const r = await recalcularPreventas();
            alert(
                r?.cambios
                    ? `Listo: se actualizaron ${r.cambios} ${r.cambios === 1 ? 'línea' : 'líneas'}.`
                    : 'Todo estaba al día: no hubo cambios.',
                'success',
            );
            await cargar();
        } catch (e: any) {
            alert(e.message, 'error');
        } finally {
            setRecalculando(false);
        }
    };

    // Sin el interruptor la página no existe para esta empresa.
    if (auth && !activa) return <Navigate to="/administrador" replace />;

    const productoFiltrado = productoId != null ? lineas.find((l) => l.productoId === productoId)?.descripcion : null;

    return (
        <div data-testid="preventas-page" className="space-y-4">
            {/* Cabecera */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-xl font-black text-gray-900 dark:text-white">
                        <Icon icon="solar:box-minimalistic-bold-duotone" className="text-amber-500" width={26} />
                        Preventas
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Productos vendidos en notas de pedido sin stock. Lo que ingresa se aparta por orden de llegada.
                    </p>
                </div>
                {esAdmin && (
                    <button type="button" onClick={() => void recalcular()} disabled={recalculando} data-testid="preventas-recalcular"
                            title="Vuelve a repartir el stock entre los pedidos que esperan"
                            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-300">
                        <Icon icon={recalculando ? 'svg-spinners:180-ring-with-bg' : 'solar:refresh-bold'} width={18} />
                        Recalcular
                    </button>
                )}
            </div>

            {/* Resumen */}
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" data-testid="preventas-resumen">
                {[
                    { clave: 'pedidos', titulo: 'Pedidos con preventa', valor: resumen.pedidos, color: 'text-gray-800 dark:text-gray-100' },
                    { clave: 'comprometidas', titulo: 'Unidades comprometidas', valor: resumen.unidadesComprometidas, color: 'text-blue-600 dark:text-blue-300' },
                    { clave: 'asignadas', titulo: 'Ya apartadas', valor: resumen.unidadesAsignadas, color: 'text-emerald-600 dark:text-emerald-300' },
                    { clave: 'pendientes', titulo: 'Por llegar', valor: resumen.unidadesPendientes, color: 'text-red-600 dark:text-red-300' },
                ].map((t) => (
                    <div key={t.clave} data-testid={`preventas-resumen-${t.clave}`} className="rounded-2xl border border-gray-100 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">{t.titulo}</p>
                        <p className={`text-2xl font-black ${t.color}`}>{cantidadLegible(t.valor)}</p>
                    </div>
                ))}
            </div>

            {/* Pestañas + búsqueda */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1 dark:bg-slate-800" role="tablist" data-testid="preventas-tabs">
                    {PESTANAS.map((p) => (
                        <button key={p.clave} type="button" role="tab" aria-selected={pestana === p.clave} title={p.ayuda}
                                data-testid={`preventas-tab-${p.clave}`} onClick={() => cambiarPestana(p.clave)}
                                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-bold ${
                                    pestana === p.clave
                                        ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-700 dark:text-white'
                                        : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
                                }`}>
                            {p.titulo}
                        </button>
                    ))}
                </div>
                <div className="relative w-full sm:w-72">
                    <Icon icon="solar:magnifer-linear" width={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type="search" value={buscarTexto} onChange={(e) => setBuscarTexto(e.target.value)} data-testid="preventas-buscar"
                           placeholder={pestana === 'PRODUCTOS' ? 'Buscar producto o código' : 'Buscar pedido, cliente o producto'}
                           className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm text-gray-700 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200" />
                </div>
            </div>

            {productoId != null && pestana !== 'PRODUCTOS' && (
                <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300" data-testid="preventas-filtro-producto">
                    <span>Solo: <b>{productoFiltrado || `producto #${productoId}`}</b></span>
                    <button type="button" onClick={() => { setProductoId(null); setPage(1); }} className="font-bold text-blue-600 hover:underline dark:text-blue-400">
                        Quitar filtro
                    </button>
                </div>
            )}

            {/* Contenido */}
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white dark:border-slate-700 dark:bg-slate-800">
                {error ? (
                    <div className="p-8 text-center" data-testid="preventas-error">
                        <p className="text-sm font-semibold text-red-600 dark:text-red-300">{error}</p>
                        <button type="button" onClick={() => void cargar()} className="mt-2 text-sm font-bold text-blue-600 hover:underline dark:text-blue-400">Reintentar</button>
                    </div>
                ) : cargando ? (
                    <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500" data-testid="preventas-cargando">
                        <Icon icon="svg-spinners:180-ring-with-bg" width={20} /> Cargando…
                    </div>
                ) : pestana === 'PRODUCTOS' ? (
                    productosVisibles.length === 0 ? (
                        <p className="p-10 text-center text-sm text-gray-500" data-testid="preventas-vacio">No hay productos esperando mercadería.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[720px] text-sm" data-testid="preventas-tabla-productos">
                                <thead className="bg-gray-50 text-left text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:bg-slate-900/40 dark:text-gray-400">
                                    <tr>
                                        <th className="px-3 py-2">Producto</th>
                                        <th className="px-3 py-2 text-right">Stock</th>
                                        <th className="px-3 py-2 text-right">Comprometido</th>
                                        <th className="px-3 py-2">Apartado</th>
                                        <th className="px-3 py-2 text-right">Por llegar</th>
                                        <th className="px-3 py-2 text-right">En camino</th>
                                        <th className="px-3 py-2" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                                    {productosVisibles.map((p) => {
                                        const falta = faltaPedirAlProveedor(p);
                                        return (
                                            <tr key={p.productoId} data-testid={`preventas-producto-${p.productoId}`}>
                                                <td className="px-3 py-2">
                                                    <p className="font-semibold text-gray-900 dark:text-white">{p.descripcion}</p>
                                                    {p.codigo && <p className="font-mono text-[11px] text-gray-400">{p.codigo}</p>}
                                                </td>
                                                <td className="px-3 py-2 text-right font-semibold text-gray-700 dark:text-gray-200">{cantidadLegible(p.stock)}</td>
                                                <td className="px-3 py-2 text-right font-semibold text-gray-700 dark:text-gray-200">{cantidadLegible(p.comprometido)}</td>
                                                <td className="px-3 py-2"><Progreso asignada={p.asignado} cantidad={p.comprometido} /></td>
                                                <td className={`px-3 py-2 text-right font-black ${p.pendiente > 0 ? 'text-red-600 dark:text-red-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
                                                    {cantidadLegible(p.pendiente)}
                                                </td>
                                                <td className="px-3 py-2 text-right">
                                                    <span className="font-semibold text-gray-700 dark:text-gray-200">{cantidadLegible(p.enCamino)}</span>
                                                    {falta > 0 && (
                                                        <p className="text-[11px] font-bold text-red-600 dark:text-red-300" data-testid={`preventas-falta-pedir-${p.productoId}`}>
                                                            Falta pedir {cantidadLegible(falta)}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2 text-right">
                                                    <button type="button" onClick={() => verProducto(p)} data-testid={`preventas-ver-pedidos-${p.productoId}`}
                                                            className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400">
                                                        Ver pedidos
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )
                ) : lineas.length === 0 ? (
                    <p className="p-10 text-center text-sm text-gray-500" data-testid="preventas-vacio">
                        {pestana === 'LISTAS' ? 'Todavía no hay preventas con su stock completo.' : 'No hay preventas esperando mercadería.'}
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[820px] text-sm" data-testid="preventas-tabla">
                            <thead className="bg-gray-50 text-left text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:bg-slate-900/40 dark:text-gray-400">
                                <tr>
                                    <th className="px-3 py-2">Pedido</th>
                                    <th className="px-3 py-2">Cliente</th>
                                    <th className="px-3 py-2">Vendedor</th>
                                    <th className="px-3 py-2">Producto</th>
                                    <th className="px-3 py-2">Apartado / pedido</th>
                                    <th className="px-3 py-2">Estado</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                                {lineas.map((l: LineaPreventa) => (
                                    <tr key={l.detalleId} data-testid={`preventa-linea-${l.detalleId}`}>
                                        <td className="px-3 py-2">
                                            <Link to="/administrador/facturacion/comprobantes-informales" title="Ir a las notas de pedido"
                                                  className="font-bold text-blue-600 hover:underline dark:text-blue-400">
                                                {l.referencia}
                                            </Link>
                                            <p className="text-[11px] text-gray-400">{moment(l.fecha).format('DD/MM/YYYY')}</p>
                                            {l.pedidoListo && (
                                                <span data-testid={`preventa-pedido-listo-${l.detalleId}`} className="mt-0.5 inline-block rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                                                    Pedido listo
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-gray-700 dark:text-gray-200">{l.cliente}</td>
                                        <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{l.vendedor}</td>
                                        <td className="px-3 py-2">
                                            <p className="font-semibold text-gray-900 dark:text-white">{l.descripcion}</p>
                                            {l.codigo && <p className="font-mono text-[11px] text-gray-400">{l.codigo}</p>}
                                        </td>
                                        <td className="px-3 py-2">
                                            <Progreso asignada={l.asignada} cantidad={l.cantidad} />
                                            {l.pendiente > 0 && <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">Faltan {cantidadLegible(l.pendiente)}</p>}
                                        </td>
                                        <td className="px-3 py-2">
                                            <span data-testid={`preventa-estado-${l.detalleId}`} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ESTADOS[l.estado]?.clase ?? ''}`}>
                                                {ESTADOS[l.estado]?.texto ?? l.estado}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Paginación */}
            {pestana !== 'PRODUCTOS' && totalPages > 1 && (
                <div className="flex items-center justify-end gap-2 text-sm" data-testid="preventas-paginacion">
                    <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="rounded-lg border border-gray-200 px-3 py-1.5 font-bold text-gray-600 disabled:opacity-40 dark:border-slate-700 dark:text-gray-300">
                        Anterior
                    </button>
                    <span className="text-gray-500">Página {page} de {totalPages}</span>
                    <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}
                            className="rounded-lg border border-gray-200 px-3 py-1.5 font-bold text-gray-600 disabled:opacity-40 dark:border-slate-700 dark:text-gray-300">
                        Siguiente
                    </button>
                </div>
            )}
        </div>
    );
}
