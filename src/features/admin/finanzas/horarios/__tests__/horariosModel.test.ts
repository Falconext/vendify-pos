import { etiquetaHora, horasVisibles, mejoresHoras, rangoHora } from '../HorariosModel';
import { coberturaCompromisos, cuotaDesdePrestamo } from '../../rentabilidad/components/compromisos';

describe('horarios', () => {
  it('etiquetas de hora', () => {
    expect(etiquetaHora(0)).toBe('12 am');
    expect(etiquetaHora(5)).toBe('5 am');
    expect(etiquetaHora(12)).toBe('12 m');
    expect(etiquetaHora(21)).toBe('9 pm');
    expect(rangoHora(23)).toBe('11 pm – 12 am');
  });

  it('muestra de 6 am a 11 pm, o más si hay ventas fuera', () => {
    const serie = Array(24).fill(0);
    expect(horasVisibles(serie)).toEqual(Array.from({ length: 18 }, (_, i) => 6 + i));
    serie[5] = 2; // la chica que empieza 5:30
    expect(horasVisibles(serie)[0]).toBe(5);
  });

  it('mejores horas sin las vacías', () => {
    const serie = Array(24).fill(0);
    serie[6] = 5; serie[21] = 8; serie[15] = 5;
    expect(mejoresHoras(serie)).toEqual([21, 6, 15]);
    expect(mejoresHoras(Array(24).fill(0))).toEqual([]);
  });
});

describe('compromisos', () => {
  it('cuota mensual desde el préstamo', () => {
    expect(cuotaDesdePrestamo(3000)).toBe(250);
    expect(cuotaDesdePrestamo(3000, 5000, 10)).toBe(750);
  });

  it('cobertura y recargo por unidad', () => {
    const c = coberturaCompromisos([{ id: 1, nombre: 'Interés', monto: 250 }], 150, 40);
    expect(c).toEqual({ total: 250, porcentaje: 60, faltante: 100, recargoPorUnidad: 2.5 });
    expect(coberturaCompromisos([{ id: 1, nombre: 'x', monto: 100 }], 180, 10).recargoPorUnidad).toBeNull();
  });
});

import { conclusionDelPeriodo, etiquetaHHMM, rangoTurno, type VentasHorario } from '../HorariosModel';

describe('turnos y conclusión', () => {
    it('horas con minutos', () => {
        expect(etiquetaHHMM('05:30')).toBe('5:30 am');
        expect(etiquetaHHMM('14:30')).toBe('2:30 pm');
        expect(etiquetaHHMM('12:15')).toBe('12:15 pm');
        expect(etiquetaHHMM('23:00')).toBe('11 pm');
        expect(rangoTurno({ desde: '20:30', hasta: '23:00' })).toBe('8:30 pm – 11 pm');
        expect(rangoTurno({ desde: null, hasta: null })).toBe('Fuera de tus turnos');
    });

    const franja = (id: string, nombre: string, pedidos: number, dias: number, porcentaje: number) => ({
        id, nombre, desde: id === 'fuera' ? null : '05:30', hasta: id === 'fuera' ? null : '08:30', minutos: null,
        pedidos, monto: pedidos * 10, dias, promedioPorDia: dias ? Math.round((pedidos / dias) * 100) / 100 : 0, porcentaje,
    });
    const vend = (id: number, nombre: string, pedidos: number, porFranja: Record<string, number>, diasConComision: number | null) => ({
        vendedorId: id, nombre, pedidos, monto: 0, porHora: [], porFranja, horaPico: null, diasConVentas: 10,
        promedioPorDia: 0, mejorDia: 0, diasConComision, pedidosConComision: null,
    });

    it('arma la conclusión con turnos propios', () => {
        const data = {
            totalPedidos: 40, totalMonto: 400, horaPico: 15, desdePedido: 11, porHora: [], mapaCalor: [], porCanal: [],
            turnosPropios: true,
            franjas: [
                franja('t1', 'Live día', 10, 5, 25),
                franja('t2', 'Live tarde', 24, 4, 60),
                franja('t3', 'Live noche', 0, 0, 0),
                franja('fuera', 'Fuera de turno', 6, 3, 15),
            ],
            porVendedor: [
                vend(1, 'Nirka', 20, { t1: 2, t2: 16, t3: 0, fuera: 2 }, 3),
                vend(2, 'Bea', 20, { t1: 8, t2: 8, t3: 0, fuera: 4 }, 0),
            ],
        } as unknown as VentasHorario;
        expect(conclusionDelPeriodo(data)).toEqual([
            'El turno que más rinde es Live tarde: 6 pedidos por día en promedio (4 días con pedidos, 60% del total).',
            'El que menos rinde es Live día, con 2 por día.',
            'En Live noche no entró ningún pedido.',
            '6 pedidos entraron fuera de tus turnos (15%). Mira en el gráfico a qué hora: quizá conviene abrir otro live.',
            'Nirka hace el 80% de sus pedidos en Live tarde.',
            '1 de 2 vendedores llegó a la meta de 11 pedidos al menos un día.',
        ]);
    });

    it('sin pedidos no dice nada', () => {
        expect(conclusionDelPeriodo({ totalPedidos: 0 } as VentasHorario)).toEqual([]);
    });
});

describe('conclusión sin turnos propios', () => {
    it('habla de partes del día', () => {
        const f = (id: string, nombre: string, pedidos: number) => ({ id, nombre, desde: '06:00', hasta: '12:00', minutos: 360, pedidos, monto: 0, dias: 1, promedioPorDia: pedidos, porcentaje: 50 });
        const frases = conclusionDelPeriodo({
            totalPedidos: 4, totalMonto: 0, horaPico: 7, desdePedido: null, porHora: [], mapaCalor: [], porCanal: [], porVendedor: [],
            turnosPropios: false, franjas: [f('manana', 'Mañana', 3), f('tarde', 'Tarde', 1)],
        } as unknown as VentasHorario);
        expect(frases[0]).toMatch(/^La parte del día que más rinde es Mañana/);
        expect(frases[1]).toBe('La que menos rinde es Tarde, con 1 por día.');
    });
});
