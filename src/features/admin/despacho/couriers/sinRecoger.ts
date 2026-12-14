// Paquetes en la agencia que el cliente no recoge (espejo de sin-recoger.ts
// del servidor). Shalom no deja pedir el retorno desde otro sistema: la lista
// sirve para pedirlo en la agencia o en pro.shalom.pe y después se marca
// como devuelto.

export type NivelSinRecoger = 'reciente' | 'aviso' | 'vencido';

export interface PaqueteSinRecoger {
    comprobanteId: number;
    documento: string;
    cliente: string;
    documentoCliente: string | null;
    celular: string | null;
    courier: string;
    agencia: string | null;
    nroOrden: string | null;
    clave: string | null;
    saldo: number;
    llegadaEn: string;
    dias: number;
    nivel: NivelSinRecoger;
}

export interface SinRecogerResponse {
    resumen: { total: number; aviso: number; vencidos: number; diasAviso: number; diasLimite: number };
    paquetes: PaqueteSinRecoger[];
}

/** Filtro por antigüedad: todos, o desde N días en la agencia. */
export type FiltroDias = 0 | 7 | 10 | 15 | 30;
export const FILTROS_DIAS: { valor: FiltroDias; label: string }[] = [
    { valor: 0, label: 'Todos' },
    { valor: 7, label: '7+ días' },
    { valor: 10, label: '10+ días' },
    { valor: 15, label: '15+ días' },
    { valor: 30, label: '30+ días' },
];

export const NIVEL_ESTILO: Record<NivelSinRecoger, { chip: string; label: string }> = {
    reciente: { chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300', label: 'Reciente' },
    aviso: { chip: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300', label: 'Por vencer' },
    vencido: { chip: 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300', label: 'Pedir retorno' },
};

export function filtrarSinRecoger(lista: PaqueteSinRecoger[], dias: FiltroDias, courier: string, busqueda: string): PaqueteSinRecoger[] {
    const q = busqueda.trim().toLowerCase();
    return lista.filter((p) => {
        if (p.dias < dias) return false;
        if (courier !== 'TODOS' && p.courier !== courier) return false;
        if (!q) return true;
        return [p.cliente, p.documento, p.nroOrden, p.celular, p.agencia, p.documentoCliente].some((x) => String(x ?? '').toLowerCase().includes(q));
    });
}

export const diasTexto = (d: number) => (d === 0 ? 'Llegó hoy' : d === 1 ? '1 día' : `${d} días`);

/** Lo que se pega para pedir el retorno: una línea por paquete, con lo que pide la agencia. */
export function textoParaShalom(paquetes: PaqueteSinRecoger[]): string {
    const lineas = paquetes.map((p, i) => {
        const partes = [
            `${i + 1}. Orden ${p.nroOrden ?? 'sin número'}`,
            p.clave ? `clave ${p.clave}` : null,
            p.agencia,
            `destinatario ${p.cliente}${p.documentoCliente ? ` (DNI ${p.documentoCliente})` : ''}`,
            `${diasTexto(p.dias)} en agencia`,
        ].filter(Boolean);
        return partes.join(' · ');
    });
    return [`Solicito el retorno de ${paquetes.length === 1 ? 'este envío' : `estos ${paquetes.length} envíos`} que no fueron recogidos:`, '', ...lineas].join('\n');
}

const celda = (v: unknown) => {
    const s = String(v ?? '');
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV con ; (Excel en español lo abre en columnas). */
export function csvSinRecoger(paquetes: PaqueteSinRecoger[]): string {
    const cab = ['Documento', 'Cliente', 'DNI/RUC', 'Celular', 'Courier', 'Agencia', 'N° de orden', 'Clave', 'Saldo por cobrar', 'Llegó el', 'Días en agencia'];
    const filas = paquetes.map((p) => [
        p.documento, p.cliente, p.documentoCliente, p.celular, p.courier, p.agencia, p.nroOrden, p.clave,
        p.saldo.toFixed(2), p.llegadaEn ? new Date(p.llegadaEn).toLocaleDateString('es-PE', { timeZone: 'America/Lima' }) : '', p.dias,
    ]);
    return [cab, ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
}

/** Celular peruano para wa.me (51 + 9 dígitos). null si no sirve. */
export function celularWhatsapp(celular: string | null | undefined): string | null {
    const d = String(celular ?? '').replace(/\D/g, '');
    if (d.length < 9) return null;
    return `51${d.slice(-9)}`;
}

/** Recordatorio que el negocio manda a mano por su WhatsApp. */
export function mensajeRecordatorio(p: PaqueteSinRecoger, negocio: string): string {
    const nombre = p.cliente.split(' ')[0] || 'Hola';
    const partes = [
        `Hola ${nombre} 👋, te escribimos de ${negocio}.`,
        `Tu pedido ${p.documento} te espera en ${p.agencia || 'la agencia'} hace ${diasTexto(p.dias)}.`,
        p.nroOrden ? `N° de orden: ${p.nroOrden}${p.clave ? ` · Clave: ${p.clave}` : ''}.` : null,
        p.saldo > 0 ? `Saldo por pagar al recoger: S/ ${p.saldo.toFixed(2)}.` : null,
        'Si no se recoge pronto, la agencia lo devuelve. ¿Nos confirmas cuándo pasas? 🙏',
    ].filter(Boolean);
    return partes.join('\n');
}
