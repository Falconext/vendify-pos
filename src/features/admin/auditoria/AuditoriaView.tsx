import moment from 'moment';
import { Icon } from '@iconify/react';
import Select from '@/components/Select';
import Loading from '@/components/Loading';
import Pagination from '@/components/Pagination';
import DataTable from '@/components/Datatable';
import { Calendar } from '@/components/Date';
import DrawerHearth, { DrawerDato, DrawerHeader } from '@/components/DrawerHearth';
import {
    InventoryCard,
    InventoryEmptyState,
    InventoryHero,
    InventoryInfoPill,
    InventoryPage,
    InventorySearchBox,
    InventoryToolbar,
    InventoryToolbarButton,
} from '../kardex/shared/InventoryChrome';
import { useAuditoriaViewModel } from './useAuditoriaViewModel';
import {
    MODULOS,
    esDelicada,
    fechaHoraLima,
    filasDeCambio,
    nombreModulo,
    type RegistroAuditoria,
} from './AuditoriaModel';

const COLUMNAS = [
    { label: 'Fecha', key: 'fecha' },
    { label: 'Usuario', key: 'usuario' },
    { label: 'Área', key: 'area' },
    { label: 'Qué hizo', key: 'detalle' },
];

function Area({ registro }: { registro: RegistroAuditoria }) {
    return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Icon icon={MODULOS[registro.modulo]?.icono ?? 'solar:document-text-linear'} className="text-sm" />
            {nombreModulo(registro.modulo)}
        </span>
    );
}

function Descripcion({ registro }: { registro: RegistroAuditoria }) {
    return (
        <span className={esDelicada(registro.accion) ? 'font-semibold text-rose-600 dark:text-rose-400' : undefined}>
            {registro.descripcion}
        </span>
    );
}

export default function AuditoriaView() {
    const vm = useAuditoriaViewModel();
    const { filtros, registros, seleccionado, acciones } = vm;

    const filas = registros.map((r) => ({
        fecha: fechaHoraLima(r.creadoEn),
        usuario: r.usuarioNombre,
        area: <Area registro={r} />,
        detalle: <Descripcion registro={r} />,
        _original: r,
    }));

    const cambios = seleccionado ? filasDeCambio(seleccionado) : [];
    const esEdicion = Boolean(seleccionado?.antes && seleccionado?.despues);

    return (
        <InventoryPage>
            <InventoryHero
                icon="solar:shield-check-bold-duotone"
                title="Auditoría"
                subtitle="Quién anuló, cambió precios, ajustó stock, movió caja, tocó permisos o la configuración, y cuándo."
                actions={
                    <InventoryToolbarButton icon="solar:refresh-linear" label="Actualizar" onClick={acciones.recargar} />
                }
            />

            <InventoryCard className="mb-6">
                <InventoryToolbar>
                    <div className="flex flex-wrap items-center gap-3">
                        <InventoryToolbarButton icon="solar:eraser-linear" label="Limpiar" onClick={acciones.limpiar} />
                        <InventoryInfoPill icon="solar:document-text-linear" label={`${vm.total} registros`} />
                    </div>
                    <InventorySearchBox
                        value={vm.busqueda}
                        onChange={acciones.cambiarBusqueda}
                        placeholder="Buscar: producto, comprobante, usuario…"
                        className="w-full sm:max-w-md"
                    />
                </InventoryToolbar>

                <div className="p-4 sm:p-5">
                    <div data-krk-filtros className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                        <Calendar
                            text="Desde"
                            name="fechaInicio"
                            onChange={acciones.cambiarFecha}
                            isLabel
                            portal
                            value={moment(filtros.fechaInicio, 'YYYY-MM-DD').format('DD/MM/YYYY')}
                        />
                        <Calendar
                            text="Hasta"
                            name="fechaFin"
                            onChange={acciones.cambiarFecha}
                            isLabel
                            portal
                            value={moment(filtros.fechaFin, 'YYYY-MM-DD').format('DD/MM/YYYY')}
                        />
                        <Select
                            name="modulo"
                            label="Área"
                            error=""
                            // Este Select muestra el texto que recibe en `value`, no el id.
                            value={MODULOS[filtros.modulo]?.nombre ?? 'Todas las áreas'}
                            onChange={(id) => acciones.cambiarFiltro('modulo', String(id ?? ''))}
                            options={[
                                { id: '', value: 'Todas las áreas' },
                                ...Object.entries(MODULOS).map(([id, m]) => ({ id, value: m.nombre })),
                            ]}
                            withLabel
                        />
                        <Select
                            name="usuarioId"
                            label="Usuario"
                            error=""
                            value={vm.usuarios.find((u) => String(u.id) === filtros.usuarioId)?.nombre ?? 'Todos los usuarios'}
                            onChange={(id) => acciones.cambiarFiltro('usuarioId', String(id ?? ''))}
                            options={[
                                { id: '', value: 'Todos los usuarios' },
                                ...vm.usuarios.map((u) => ({ id: String(u.id), value: u.nombre })),
                            ]}
                            withLabel
                        />
                    </div>
                </div>
            </InventoryCard>

            <InventoryCard>
                <div className="p-3 sm:p-4">
                    {vm.cargando ? (
                        <div className="flex justify-center py-16">
                            <Loading />
                        </div>
                    ) : filas.length > 0 ? (
                        <>
                            <div className="hidden overflow-x-auto md:block">
                                <DataTable
                                    headerColumns={COLUMNAS}
                                    bodyData={filas}
                                    actions={[
                                        {
                                            onClick: (fila: any) => acciones.abrir(fila._original),
                                            className: 'edit',
                                            icon: <Icon className="text-blue-500" icon="solar:eye-bold" width={20} height={20} />,
                                            tooltip: 'Ver detalle',
                                        },
                                    ]}
                                />
                            </div>
                            <div className="space-y-3 md:hidden">
                                {registros.map((r) => (
                                    <button
                                        key={r.id}
                                        type="button"
                                        onClick={() => acciones.abrir(r)}
                                        className="block w-full rounded-2xl border border-gray-100 bg-white p-4 text-left shadow-sm dark:border-slate-800 dark:bg-[#0F1623]"
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
                                                {fechaHoraLima(r.creadoEn)}
                                            </p>
                                            <Area registro={r} />
                                        </div>
                                        <p className="mt-2 text-sm font-black text-gray-900 dark:text-white">{r.usuarioNombre}</p>
                                        <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                                            <Descripcion registro={r} />
                                        </p>
                                    </button>
                                ))}
                            </div>
                            <div className="mt-4 border-t border-gray-100 pt-4 dark:border-slate-800">
                                <Pagination
                                    data={filas}
                                    optionSelect
                                    currentPage={vm.pagina}
                                    indexOfFirstItem={vm.indicePrimero}
                                    indexOfLastItem={vm.indiceUltimo}
                                    setcurrentPage={acciones.setPagina}
                                    setitemsPerPage={acciones.setPorPagina}
                                    pages={vm.paginas}
                                    total={vm.total}
                                />
                            </div>
                        </>
                    ) : (
                        <InventoryEmptyState
                            icon="solar:shield-check-linear"
                            title="No hay movimientos en este rango"
                            subtitle="Aquí aparecen las anulaciones, cambios de precio, ajustes de stock, movimientos de caja y cambios de usuarios o configuración."
                        />
                    )}
                </div>
            </InventoryCard>

            <DrawerHearth
                isOpen={!!seleccionado}
                onClose={acciones.cerrar}
                label="Detalle del movimiento"
                contentKey={seleccionado?.id}
                width={560}
            >
                {seleccionado && (
                    <div data-drawer-stagger className="flex flex-col gap-6">
                        <DrawerHeader
                            icon={MODULOS[seleccionado.modulo]?.icono ?? 'solar:document-text-linear'}
                            title={nombreModulo(seleccionado.modulo)}
                            subtitle={fechaHoraLima(seleccionado.creadoEn)}
                            tone={esDelicada(seleccionado.accion) ? 'ember' : 'iris'}
                        />
                        <p className="text-[16px] font-semibold leading-relaxed text-[#1d1915] dark:text-slate-100">
                            {seleccionado.descripcion}
                        </p>
                        <dl className="grid grid-cols-2 gap-4">
                            <DrawerDato label="Usuario" value={seleccionado.usuarioNombre} />
                            <DrawerDato label="Conexión (IP)" value={seleccionado.ip ?? '—'} />
                        </dl>
                        {cambios.length > 0 && (
                            <div className="overflow-hidden rounded-2xl border border-[rgba(40,30,20,0.09)] dark:border-white/10">
                                <table className="w-full text-left text-[14px]">
                                    <thead className="bg-[#f3eee6] text-[12px] font-bold uppercase tracking-wide text-[#6b645c] dark:bg-slate-800/70 dark:text-slate-400">
                                        <tr>
                                            <th className="px-4 py-2.5">Dato</th>
                                            {esEdicion ? (
                                                <>
                                                    <th className="px-4 py-2.5">Antes</th>
                                                    <th className="px-4 py-2.5">Después</th>
                                                </>
                                            ) : (
                                                <th className="px-4 py-2.5">Valor</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cambios.map((c) => (
                                            <tr key={c.campo} className="border-t border-[rgba(40,30,20,0.09)] align-top dark:border-white/10">
                                                <td className="px-4 py-3 font-semibold text-[#6b645c] dark:text-slate-400">{c.etiqueta}</td>
                                                {esEdicion ? (
                                                    <>
                                                        <td className="break-words px-4 py-3 text-[#978f86] line-through dark:text-slate-500">{c.antes}</td>
                                                        <td className="break-words px-4 py-3 font-bold text-[#1d1915] dark:text-slate-100">{c.despues}</td>
                                                    </>
                                                ) : (
                                                    <td className="break-words px-4 py-3 font-bold text-[#1d1915] dark:text-slate-100">
                                                        {seleccionado.despues ? c.despues : c.antes}
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </DrawerHearth>
        </InventoryPage>
    );
}
