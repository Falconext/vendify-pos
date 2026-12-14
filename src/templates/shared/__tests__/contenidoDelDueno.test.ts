/** Testimonios y marcas: solo lo que escribió el dueño (antes: CHANEL, Rolex y opiniones inventadas). */
import { listaDelDueno, testimoniosDelDueno } from '../contenidoDelDueno';
import { anuncioEnvioGratis, beneficiosSegunEnvio } from '@/utils/envioTienda';
import { faltaEnvioGratis, textoEnvioGratis, umbralEnvioGratis } from '../envioGratis';

describe('marcas del dueño', () => {
  it('vacío → nada (la sección se oculta)', () => {
    expect(listaDelDueno(undefined)).toEqual([]);
    expect(listaDelDueno('  ')).toEqual([]);
  });
  it('separa por coma, punto y coma o línea', () => expect(listaDelDueno('Bosch, NGK;Mobil\nCastrol')).toEqual(['Bosch', 'NGK', 'Mobil', 'Castrol']));
  it('respeta el máximo', () => expect(listaDelDueno('a,b,c', 2)).toEqual(['a', 'b']));
});

describe('opiniones del dueño', () => {
  it('vacío → nada', () => expect(testimoniosDelDueno('')).toEqual([]));
  it('"Nombre: texto" separadas por |', () => {
    expect(testimoniosDelDueno('Ana: Me encantó | Luis: Llegó rápido')).toEqual([
      { name: 'Ana', text: 'Me encantó', initial: 'A' },
      { name: 'Luis', text: 'Llegó rápido', initial: 'L' },
    ]);
  });
  it('también una por línea y con " - "', () => {
    expect(testimoniosDelDueno('Ana - Bien\nLuis: Rápido').map((t) => t.name)).toEqual(['Ana', 'Luis']);
  });
  it('sin nombre queda "Cliente"', () => expect(testimoniosDelDueno('Todo perfecto')[0]).toEqual({ name: 'Cliente', text: 'Todo perfecto', initial: 'C' }));
  it('un ":" dentro del texto no corta el comentario', () => expect(testimoniosDelDueno('Ana: Hora: 10am, puntual')[0].text).toBe('Hora: 10am, puntual'));
});

describe('envío gratis real', () => {
  const lista = [{ title: 'Envío gratis', text: 'En compras desde S/ 250' }, { title: 'Pago seguro', text: 'x' }];
  it('con umbral usa el monto configurado', () => expect(beneficiosSegunEnvio(lista, false, 120)[0].text).toBe('En compras desde S/ 120'));
  it('sin umbral ya no promete envío gratis', () => expect(beneficiosSegunEnvio(lista, false, 0)[0]).toEqual({ title: 'Envío a domicilio', text: 'El costo se calcula al pagar' }));
  it('sin pasar umbral queda como antes (otras plantillas)', () => expect(beneficiosSegunEnvio(lista, false)).toBe(lista));
  it('envío a coordinar manda sobre el umbral', () => expect(beneficiosSegunEnvio(lista, true, 120)[0].title).toBe('Envío a coordinar'));
  it('anuncio solo con umbral y sin envío a coordinar', () => {
    expect(anuncioEnvioGratis(150)).toBe('Envío gratis en compras desde S/ 150');
    expect(anuncioEnvioGratis(0)).toBeNull();
    expect(anuncioEnvioGratis(150, true)).toBeNull();
  });
  it('umbral inválido cuenta como 0', () => {
    expect(umbralEnvioGratis('abc')).toBe(0);
    expect(umbralEnvioGratis(-5)).toBe(0);
    expect(umbralEnvioGratis('99.5')).toBe(99.5);
  });
  it('lo que falta y el texto', () => {
    expect(faltaEnvioGratis(100, 60)).toBe(40);
    expect(faltaEnvioGratis(100, 130)).toBe(0);
    expect(faltaEnvioGratis(0, 10)).toBeNull();
    expect(textoEnvioGratis(0, String)).toBeNull();
    expect(textoEnvioGratis(80, (n) => `S/ ${n}`)).toBe('Envío gratis desde S/ 80');
  });
});
