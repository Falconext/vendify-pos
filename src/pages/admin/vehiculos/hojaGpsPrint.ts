// Hoja de mantenimiento de equipos GPS: las placas elegidas, agrupadas por
// cliente, con solo las columnas que el usuario marcó. Es lo que TECSI hacía
// en Excel ocultando columnas para dárselo impreso al técnico (13-11).
// Mismo patrón que actaPrint: ventana nueva + window.print() (o "Guardar como PDF").

import type { IVehiculo } from '@/interfaces/vehiculo';

export type ColumnaGps =
    | 'placa' | 'vehiculo' | 'color' | 'anio' | 'gpsEquipo' | 'gpsImei'
    | 'gpsUbicacion' | 'gpsSim' | 'gpsOperador' | 'gpsApp' | 'gpsUsuario' | 'gpsClave' | 'observaciones';

export const COLUMNAS_GPS: { id: ColumnaGps; label: string; valor: (v: IVehiculo) => string }[] = [
    { id: 'placa', label: 'Placa', valor: (v) => v.placa },
    { id: 'gpsSim', label: 'N° SIM / Chip', valor: (v) => [v.gpsSim, v.gpsOperador].filter(Boolean).join(' - ') },
    { id: 'vehiculo', label: 'Vehículo', valor: (v) => [v.marca, v.modelo].filter(Boolean).join(' ') },
    { id: 'color', label: 'Color', valor: (v) => v.color ?? '' },
    { id: 'anio', label: 'Año', valor: (v) => (v.anio ? String(v.anio) : '') },
    { id: 'gpsEquipo', label: 'Equipo GPS', valor: (v) => v.gpsEquipo ?? '' },
    { id: 'gpsImei', label: 'IMEI', valor: (v) => v.gpsImei ?? '' },
    { id: 'gpsUbicacion', label: 'Ubicación del equipo', valor: (v) => v.gpsUbicacion ?? '' },
    { id: 'gpsOperador', label: 'Operador', valor: (v) => v.gpsOperador ?? '' },
    { id: 'gpsApp', label: 'App', valor: (v) => v.gpsApp ?? '' },
    { id: 'gpsUsuario', label: 'Usuario', valor: (v) => v.gpsUsuario ?? '' },
    { id: 'gpsClave', label: 'Contraseña', valor: (v) => v.gpsClave ?? '' },
    { id: 'observaciones', label: 'Nota / detalles', valor: (v) => v.observaciones ?? '' },
];

// Las columnas de la hoja que TECSI mandó de ejemplo.
export const COLUMNAS_GPS_DEFAULT: ColumnaGps[] = ['placa', 'gpsSim', 'vehiculo', 'gpsUbicacion', 'observaciones'];

export interface HojaGpsData {
    vehiculos: IVehiculo[];
    columnas: ColumnaGps[];
    empresa?: { razonSocial?: string | null; nombreComercial?: string | null; ruc?: string | null } | null;
}

const esc = (v: unknown): string =>
    String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const fmtFecha = () =>
    new Intl.DateTimeFormat('es-PE', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }).format(new Date());

/** Agrupa por propietario conservando el orden de aparición; sin cliente va al final. */
export function agruparPorCliente(vehiculos: IVehiculo[]): { cliente: string; vehiculos: IVehiculo[] }[] {
    const grupos = new Map<string, IVehiculo[]>();
    for (const v of vehiculos) {
        const k = v.cliente?.nombre?.trim() || '';
        grupos.set(k, [...(grupos.get(k) ?? []), v]);
    }
    return [...grupos.entries()]
        .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : 0))
        .map(([cliente, vs]) => ({ cliente: cliente || 'Sin cliente', vehiculos: vs }));
}

export function buildHojaGpsHtml(data: HojaGpsData): string {
    const cols = COLUMNAS_GPS.filter((c) => data.columnas.includes(c.id));
    const empresaNombre = data.empresa?.nombreComercial || data.empresa?.razonSocial || '';
    // Muchas columnas no entran parado: la hoja se pone horizontal.
    const horizontal = cols.length > 5;

    const tablas = agruparPorCliente(data.vehiculos)
        .map(
            (g) => `
    <section>
      <div class="banda">BASE DE DATOS <span>${esc(g.cliente)}</span><em>${g.vehiculos.length} unidad${g.vehiculos.length !== 1 ? 'es' : ''}</em></div>
      <table>
        <thead><tr>${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
        <tbody>
          ${g.vehiculos
              .map(
                  (v) =>
                      `<tr>${cols
                          .map((c) => `<td class="${c.id === 'placa' ? 'placa' : ''}">${esc(c.valor(v)) || '&nbsp;'}</td>`)
                          .join('')}</tr>`,
              )
              .join('')}
        </tbody>
      </table>
    </section>`,
        )
        .join('');

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Equipos GPS · ${esc(empresaNombre)}</title>
<style>
  @page { size: A4 ${horizontal ? 'landscape' : 'portrait'}; margin: 12mm; }
  * { box-sizing: border-box; }
  :root { color-scheme: light; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #111827; background: #fff; margin: 0; padding: 12px; font-size: 11px; }
  @media print { body { padding: 0; } .banda, th, tbody tr:nth-child(even) td { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111827; padding-bottom: 6px; margin-bottom: 12px; }
  header h1 { font-size: 15px; margin: 0; }
  header p { margin: 2px 0 0; color: #6b7280; }
  section { margin-bottom: 16px; page-break-inside: auto; }
  .banda { background: #0f8b8d; color: #fff; font-weight: 700; letter-spacing: .04em; padding: 6px 10px; font-size: 12px; display: flex; gap: 8px; align-items: baseline; }
  .banda span { font-weight: 800; }
  .banda em { margin-left: auto; font-style: normal; font-weight: 500; font-size: 10px; opacity: .85; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .03em; background: #f3f4f6; border: 1px solid #d1d5db; padding: 5px 6px; }
  td { border: 1px solid #d1d5db; padding: 5px 6px; vertical-align: top; }
  tr { page-break-inside: avoid; }
  tbody tr:nth-child(even) td { background: #f9fafb; }
  td.placa { font-family: ui-monospace, Menlo, monospace; font-weight: 700; white-space: nowrap; }
  .pie { margin-top: 10px; color: #9ca3af; font-size: 9px; text-align: right; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>Equipos GPS instalados</h1>
      <p>${esc(empresaNombre)}${data.empresa?.ruc ? ` · RUC ${esc(data.empresa.ruc)}` : ''}</p>
    </div>
    <p>${data.vehiculos.length} unidad${data.vehiculos.length !== 1 ? 'es' : ''} · ${esc(fmtFecha())}</p>
  </header>
  ${tablas}
  <div class="pie">Generado el ${esc(fmtFecha())}</div>
</body>
</html>`;
}

/** Abre la hoja en una ventana nueva y lanza imprimir / guardar PDF. */
export function printHojaGps(data: HojaGpsData): boolean {
    const win = window.open('', '_blank', 'width=1000,height=1000');
    if (!win) return false; // pop-up bloqueado
    win.document.open();
    win.document.write(buildHojaGpsHtml(data));
    win.document.close();
    win.focus();
    let printed = false;
    const doPrint = () => {
        if (printed) return;
        printed = true;
        try { win.print(); } catch { /* noop */ }
    };
    win.onload = doPrint;
    setTimeout(doPrint, 500);
    return true;
}
