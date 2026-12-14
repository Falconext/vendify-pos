/**
 * Medios de pago del POS.
 *
 * Los cinco de siempre salen en todas las empresas. Los adicionales (Izipay,
 * Niubiz, Mercado Pago, BBVA QR) solo si la empresa los activa en Perfil →
 * Configuración (`empresa.mediosPagoExtra`). Mismo catálogo que el backend
 * (`common/utils/medios-pago.ts`): el código en mayúsculas es lo que se guarda.
 */

export const METODOS_BASE = ['Efectivo', 'Yape', 'Plin', 'Transferencia', 'Tarjeta'] as const;

export interface MedioPagoExtra {
  codigo: string;
  /** Como sale en el botón del POS. */
  etiqueta: string;
  icono: string;
  color: string;
  detalle: string;
}

export const MEDIOS_PAGO_EXTRA: MedioPagoExtra[] = [
  { codigo: 'IZIPAY LINK', etiqueta: 'Izipay link', icono: 'solar:link-round-bold', color: '#E4002B', detalle: 'Link de pago que le envías al cliente' },
  { codigo: 'IZIPAY WEB', etiqueta: 'Izipay web', icono: 'solar:global-bold', color: '#E4002B', detalle: 'Pago con tarjeta en tu web o tienda virtual' },
  { codigo: 'NIUBIZ POS', etiqueta: 'Niubiz POS', icono: 'solar:card-send-bold', color: '#0F4C81', detalle: 'Máquina de tarjetas (POS) de Niubiz' },
  { codigo: 'MERCADO PAGO', etiqueta: 'Mercado Pago', icono: 'solar:wallet-money-bold', color: '#009EE3', detalle: 'Link, QR o POS de Mercado Pago' },
  { codigo: 'BBVA QR', etiqueta: 'BBVA QR', icono: 'solar:qr-code-bold', color: '#004481', detalle: 'Cobro con el QR del BBVA' },
];

/** Medios que abonan solos en una cuenta bancaria y se vinculan a ella. */
export const MEDIOS_VINCULABLES = ['YAPE', 'PLIN', ...MEDIOS_PAGO_EXTRA.map((m) => m.codigo)];

const normalizar = (m?: string | null) =>
  String(m ?? '').trim().toUpperCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');

export const medioExtra = (m?: string | null): MedioPagoExtra | undefined =>
  MEDIOS_PAGO_EXTRA.find((x) => x.codigo === normalizar(m));

/** Los adicionales que la empresa activó, en el orden del catálogo. */
export function mediosExtraDeEmpresa(empresa: any): MedioPagoExtra[] {
  const activos = Array.isArray(empresa?.mediosPagoExtra) ? empresa.mediosPagoExtra.map(normalizar) : [];
  return MEDIOS_PAGO_EXTRA.filter((m) => activos.includes(m.codigo));
}

/** Botones del POS: los de siempre y, después, los activados. */
export function metodosDelPos(empresa: any): string[] {
  return [...METODOS_BASE, ...mediosExtraDeEmpresa(empresa).map((m) => m.etiqueta)];
}

/** "IZIPAY LINK" o "Izipay link" → "Izipay link"; los de siempre en su forma del POS. */
export function etiquetaMedio(m?: string | null): string {
  const n = normalizar(m);
  const base = METODOS_BASE.find((b) => b.toUpperCase() === n);
  if (base) return base;
  return medioExtra(n)?.etiqueta ?? String(m ?? '');
}

/** Lleva una cuenta bancaria destino (Yape, Plin, transferencia y los adicionales). */
export function medioConCuenta(m?: string | null): boolean {
  const n = normalizar(m);
  return n === 'TRANSFERENCIA' || MEDIOS_VINCULABLES.includes(n);
}

/** Medios que tiene vinculados una cuenta (lista nueva o el campo viejo). */
export function mediosDeCuenta(cuenta: { mediosPagoVinculados?: string[] | null; medioPagoVinculado?: string | null } | null | undefined): string[] {
  const lista = Array.isArray(cuenta?.mediosPagoVinculados) ? cuenta!.mediosPagoVinculados! : [];
  if (lista.length) return lista.map(normalizar);
  return cuenta?.medioPagoVinculado ? [normalizar(cuenta.medioPagoVinculado)] : [];
}

/** La cuenta en la que abona ese medio, si alguna lo tiene vinculado. */
export function cuentaVinculadaA<T extends { mediosPagoVinculados?: string[] | null; medioPagoVinculado?: string | null }>(
  cuentas: T[],
  medio?: string | null,
): T | undefined {
  const n = normalizar(medio);
  return cuentas.find((c) => mediosDeCuenta(c).includes(n));
}
