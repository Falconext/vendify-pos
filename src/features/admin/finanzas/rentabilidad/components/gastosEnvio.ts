/**
 * Filas de "¿En qué se fue el gasto?": las categorías de gasto del periodo
 * (sin compras) junto a lo pagado a motorizados y en fletes, de mayor a menor.
 */
import {
    CATEGORIA_COMPRAS,
    CATEGORIA_ENVIOS_DESPACHO,
    GastosEnvioResumen,
    PnlResponse,
    getCategoriaIcon,
    getCategoriaLabel,
} from '../RentabilidadModel';

export const AYUDA_ENVIOS =
    'Sale de lo anotado como "Pago del flete" o "Pago al courier" en cada envío. Resta en la utilidad como "Envíos (flete y motorizados)".';

export type FilaGasto = {
    clave: string;
    nombre: string;
    monto: number;
    icono: string;
    esEnvio: boolean;
    detalle?: { nombre: string; envios: number; monto: number }[];
};

/** Las filas del ranking: categorías manuales (sin compras) + motorizados + fletes. */
export function filasDeGasto(pnl: Pick<PnlResponse, 'gastosPorCategoria'> | null, envio: GastosEnvioResumen | null): FilaGasto[] {
    const porCategoria = new Map<string, number>();
    for (const g of pnl?.gastosPorCategoria ?? []) {
        // Las compras no; y los envíos van abajo partidos en motorizados y fletes.
        if (g.categoria === CATEGORIA_COMPRAS || g.categoria === CATEGORIA_ENVIOS_DESPACHO) continue;
        porCategoria.set(g.categoria, (porCategoria.get(g.categoria) ?? 0) + Number(g.monto || 0));
    }
    const filas: FilaGasto[] = [...porCategoria.entries()].map(([categoria, monto]) => ({
        clave: categoria,
        nombre: getCategoriaLabel(categoria),
        monto: Math.round(monto * 100) / 100,
        icono: getCategoriaIcon(categoria),
        esEnvio: false,
    }));
    if (envio) {
        filas.push(
            {
                clave: 'ENVIO_MOTORIZADOS',
                nombre: 'Motorizados (reparto propio)',
                monto: envio.motorizados.monto,
                icono: 'solar:scooter-bold-duotone',
                esEnvio: true,
                detalle: envio.motorizados.porRepartidor,
            },
            {
                clave: 'ENVIO_FLETES',
                nombre: 'Fletes (Shalom, Olva, agencias)',
                monto: envio.fletes.monto,
                icono: 'solar:delivery-bold-duotone',
                esEnvio: true,
                detalle: envio.fletes.porCourier,
            },
        );
    }
    return filas
        .filter((f) => f.monto > 0 || f.esEnvio)
        .sort((a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre));
}
