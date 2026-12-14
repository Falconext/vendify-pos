/**
 * Filtros del exporte de "Mis comisiones": lo mismo que se ve.
 *
 * La pantalla trae el mes entero y recorta por fechas en el navegador
 * (quincenas, "hoy", desde/hasta). Con el mes completo se exporta por mes/año,
 * igual que la consulta; con un recorte, por rango de fechas (el backend filtra
 * por fecha de emisión en hora de Lima, el mismo criterio del recorte).
 */
const pad = (n: number) => String(n).padStart(2, '0');

export function paramsExporteMisComisiones(f: { mes: number; anio: number; desde: string; hasta: string }): Record<string, string | number> {
    const primero = `${f.anio}-${pad(f.mes)}-01`;
    const ultimo = `${f.anio}-${pad(f.mes)}-${pad(new Date(f.anio, f.mes, 0).getDate())}`;
    const mesCompleto = (!f.desde || f.desde <= primero) && (!f.hasta || f.hasta >= ultimo);
    return mesCompleto
        ? { mes: f.mes, anio: f.anio }
        : { fechaInicio: f.desde || primero, fechaFin: f.hasta || ultimo };
}

export function nombreExporteMisComisiones(p: Record<string, string | number>): string {
    return p.fechaInicio
        ? `mis_comisiones_${p.fechaInicio}_a_${p.fechaFin}`
        : `mis_comisiones_${p.anio}-${pad(Number(p.mes))}`;
}
