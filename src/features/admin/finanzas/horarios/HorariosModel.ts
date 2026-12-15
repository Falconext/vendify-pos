/** Respuesta de `GET /finanzas/ventas-por-horario` (hora de registro, en Perú). */
export interface VentasHorario {
    totalPedidos: number;
    totalMonto: number;
    horaPico: number | null;
    /** true = turnos propios del negocio (lives); false = mañana/tarde/noche. */
    turnosPropios: boolean;
    /** Turnos con su rendimiento; con turnos propios puede traer "fuera" al final. */
    franjas: Franja[];
    /** "Comisión desde el pedido N° del día", o null si paga desde el primero. */
    desdePedido: number | null;
    porHora: Array<{ hora: number; pedidos: number; monto: number }>;
    /** [día 0=domingo][hora] = pedidos. */
    mapaCalor: number[][];
    porVendedor: Array<{
        vendedorId: number | null;
        nombre: string;
        pedidos: number;
        monto: number;
        porHora: number[];
        porFranja: Record<string, number>;
        horaPico: number | null;
        diasConVentas: number;
        promedioPorDia: number;
        mejorDia: number;
        diasConComision: number | null;
        pedidosConComision: number | null;
    }>;
    porCanal: Array<{ canal: string; nombre: string; pedidos: number; monto: number; porHora: number[] }>;
}

/** "6 am", "12 m", "9 pm". */
export const etiquetaHora = (h: number) => {
    if (h === 0) return '12 am';
    if (h === 12) return '12 m';
    return h < 12 ? `${h} am` : `${h - 12} pm`;
};

/** "6–7 am": la hora como rango, para leerla de un vistazo. */
export const rangoHora = (h: number) => `${etiquetaHora(h)} – ${etiquetaHora((h + 1) % 24)}`;

export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/**
 * Horas a mostrar en el gráfico: de la primera a la última con ventas (al menos
 * 6 am – 11 pm), para no gastar media pantalla en la madrugada vacía.
 */
export function horasVisibles(serie: number[]): number[] {
    const con = serie.map((n, h) => (n > 0 ? h : -1)).filter((h) => h >= 0);
    const desde = Math.min(6, ...con);
    const hasta = Math.max(23, ...con);
    return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
}

/** Las 3 horas con más pedidos (de mayor a menor), sin las vacías. */
export function mejoresHoras(serie: number[], n = 3): number[] {
    return serie
        .map((pedidos, hora) => ({ hora, pedidos }))
        .filter((x) => x.pedidos > 0)
        .sort((a, b) => b.pedidos - a.pedidos || a.hora - b.hora)
        .slice(0, n)
        .map((x) => x.hora);
}

export const FUERA_DE_TURNO = 'fuera';

export interface Franja {
    id: string;
    nombre: string;
    /** "05:30"; null en "Fuera de turno". */
    desde: string | null;
    hasta: string | null;
    minutos: number | null;
    pedidos: number;
    monto: number;
    /** Días en que entró al menos un pedido en ese turno. */
    dias: number;
    promedioPorDia: number;
    porcentaje: number;
}

export interface TurnoEditable {
    nombre: string;
    desde: string;
    hasta: string;
}

/** "05:30" → "5:30 am"; "12:00" → "12 m"; "24:00" → "12 am". */
export const etiquetaHHMM = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    const base = etiquetaHora(h % 24);
    if (!m) return base;
    const [num, sufijo] = base.split(' ');
    return `${num}:${String(m).padStart(2, '0')} ${sufijo === 'm' ? 'pm' : sufijo}`;
};

export const rangoTurno = (f: Pick<Franja, 'desde' | 'hasta'>) =>
    f.desde && f.hasta ? `${etiquetaHHMM(f.desde)} – ${etiquetaHHMM(f.hasta)}` : 'Fuera de tus turnos';

const n1 = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Conclusión del periodo en frases cortas, como la del Excel del cliente: qué
 * turno rinde más, cuál menos, qué se escapa de los turnos y quién llega a la meta.
 */
export function conclusionDelPeriodo(data: VentasHorario): string[] {
    if (!data.totalPedidos) return [];
    const frases: string[] = [];
    const [sujeto, elQue] = data.turnosPropios ? ['El turno', 'El'] : ['La parte del día', 'La'];
    const turnos = data.franjas.filter((f) => f.id !== FUERA_DE_TURNO);
    const trabajados = turnos.filter((f) => f.dias > 0).sort((a, b) => b.promedioPorDia - a.promedioPorDia || b.pedidos - a.pedidos);

    const mejor = trabajados[0];
    if (mejor) {
        frases.push(
            `${sujeto} que más rinde es ${mejor.nombre}: ${n1(mejor.promedioPorDia)} pedidos por día en promedio (${plural(mejor.dias, 'día', 'días')} con pedidos, ${n1(mejor.porcentaje)}% del total).`,
        );
    }
    const peor = trabajados.length > 1 ? trabajados[trabajados.length - 1] : null;
    if (peor && peor.promedioPorDia < mejor.promedioPorDia) {
        frases.push(`${elQue} que menos rinde es ${peor.nombre}, con ${n1(peor.promedioPorDia)} por día.`);
    }
    if (data.turnosPropios) {
        const vacios = turnos.filter((f) => f.dias === 0);
        if (vacios.length) frases.push(`En ${vacios.map((f) => f.nombre).join(' y ')} no entró ningún pedido.`);
        const fuera = data.franjas.find((f) => f.id === FUERA_DE_TURNO);
        if (fuera?.pedidos) {
            frases.push(
                `${plural(fuera.pedidos, 'pedido entró', 'pedidos entraron')} fuera de tus turnos (${n1(fuera.porcentaje)}%). Mira en el gráfico a qué hora: quizá conviene abrir otro live.`,
            );
        }
    }
    // Dónde se concentra cada vendedora (solo con pedidos suficientes para decir algo).
    const concentradas = data.porVendedor
        .filter((v) => v.vendedorId != null && v.pedidos >= 5)
        .map((v) => {
            const [id, n] = Object.entries(v.porFranja)
                .filter(([k]) => k !== FUERA_DE_TURNO)
                .sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
            return { v, turno: turnos.find((t) => t.id === id), pct: Math.round((n / v.pedidos) * 100) };
        })
        .filter((x) => x.turno && x.pct >= 60)
        .slice(0, 3);
    for (const { v, turno, pct } of concentradas) {
        frases.push(`${v.nombre} hace el ${pct}% de sus pedidos en ${turno!.nombre}.`);
    }
    if (data.desdePedido) {
        const conVendedor = data.porVendedor.filter((v) => v.vendedorId != null);
        const llegaron = conVendedor.filter((v) => (v.diasConComision ?? 0) > 0).length;
        frases.push(
            `${llegaron} de ${plural(conVendedor.length, 'vendedor', 'vendedores')} ${llegaron === 1 ? 'llegó' : 'llegaron'} a la meta de ${data.desdePedido} pedidos al menos un día.`,
        );
    }
    return frases;
}
