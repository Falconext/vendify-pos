/**
 * 4 rótulos 100×150 por hoja A4 (Gerni 10-12): reparto en hojas, líneas de
 * corte, sin hoja en blanco al final y formato guardado por caja.
 */
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import HojasRotulo4A4, { enHojasDe4 } from '../HojasRotulo4A4';
import { guardarRotuloFormato, leerRotuloFormato, rotuloPageStyle, ROTULO_FORMATOS } from '../rotuloFormato';
import type { DatosRotulo } from '../RotuloTicket';

const rotulo = (n: number): { d: DatosRotulo; courier: string } => ({
    courier: 'Shalom PRO',
    d: {
        nroOrden: null, claveOrden: null, nombreDestinatario: `CLIENTE ${n}`, dniDestinatario: '60645812',
        ubicacion: 'LORETO - MAYNAS - IQUITOS', agenciaNombre: 'IQUITOS CO JR. BOLOGNESI', direccion: '', celular: '900174603',
        empresaNombre: 'Gerni', referencia: `NV01-${String(n).padStart(8, '0')}`, fecha: '2026-11-26T15:00:00.000Z', destino: 'AGENCIA',
    },
});

it('reparte de a 4 por hoja', () => {
    expect(enHojasDe4([1, 2, 3, 4, 5, 6, 7, 8, 9]).map((h) => h.length)).toEqual([4, 4, 1]);
    expect(enHojasDe4([])).toEqual([]);
});

it('9 rótulos: 3 hojas A4, salto solo entre hojas y cada rótulo completo', () => {
    render(<HojasRotulo4A4 rotulos={Array.from({ length: 9 }, (_, i) => rotulo(i + 1))} />);
    const hojas = screen.getAllByTestId('rotulo-a4x4-hoja');
    expect(hojas).toHaveLength(3);
    expect(hojas[0]).toHaveStyle({ width: '210mm', height: '296mm', pageBreakAfter: 'always' });
    expect(hojas[1]).toHaveStyle({ pageBreakAfter: 'always' });
    expect(hojas[2].style.pageBreakAfter).toBe('');
    expect(screen.getAllByTestId('rotulo-100x150')).toHaveLength(9);
    // Ningún rótulo dentro de la hoja fuerza otra página.
    screen.getAllByTestId('rotulo-100x150').forEach((el) => expect(el.style.pageBreakAfter).toBe('auto'));
    expect(screen.getAllByTestId('rotulo-100x150-referencia').map((e) => e.textContent)).toEqual(
        Array.from({ length: 9 }, (_, i) => `NV01-${i + 1}`),
    );
});

it('líneas de corte: vertical en la columna izquierda y horizontal en la fila de arriba', () => {
    render(<HojasRotulo4A4 rotulos={[1, 2, 3, 4].map(rotulo)} />);
    const celdas = screen.getAllByTestId('rotulo-a4x4-celda');
    expect(celdas.map((c) => [c.style.borderRight !== 'none' && c.style.borderRight !== '', c.style.borderBottom !== 'none' && c.style.borderBottom !== ''])).toEqual([
        [true, true], [false, true], [true, false], [false, false],
    ]);
});

it('formato A4 de 4: página A4 a color, se ofrece en el selector y se recuerda', () => {
    expect(rotuloPageStyle('A4_4_ETIQUETAS')).toMatch(/size: A4 portrait/);
    expect(rotuloPageStyle('A4_4_ETIQUETAS')).toMatch(/print-color-adjust: exact/);
    expect(ROTULO_FORMATOS.map((f) => f.value)).toContain('A4_4_ETIQUETAS');
    guardarRotuloFormato(124, 'A4_4_ETIQUETAS');
    expect(leerRotuloFormato(124)).toBe('A4_4_ETIQUETAS');
});
