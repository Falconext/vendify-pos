import { sedeParaRetomar, sedeDelToken } from '../sede-activa';

// PROGREMAX 27-11: sin SEDE_ACTIVA en el navegador "Nueva salida" mostraba stock 0.
const principal = { id: 160, nombre: 'Sede Principal', esPrincipal: true } as any;
const almacen = { id: 161, nombre: 'Almacén', esPrincipal: false } as any;
const token = (payload: object) =>
  `x.${btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.y`;

describe('sedeParaRetomar', () => {
  it('sin sede guardada la toma del token', () => {
    expect(sedeParaRetomar(null, token({ sub: 1, sedeId: 161 }), [principal, almacen])).toBe(almacen);
  });

  it('sin sede guardada ni en el token, con una sola sede usa esa', () => {
    expect(sedeParaRetomar(null, token({ sub: 1 }), [principal])).toBe(principal);
  });

  it('la guardada manda aunque el token diga otra (cambio de sede del admin)', () => {
    expect(sedeParaRetomar(JSON.stringify(almacen), token({ sedeId: 160 }), [principal, almacen])).toEqual(almacen);
  });

  it('una guardada que ya no está activa se reemplaza por la del token', () => {
    expect(sedeParaRetomar(JSON.stringify({ id: 99, nombre: 'Cerrada' }), token({ sedeId: 160 }), [principal, almacen])).toBe(principal);
  });

  it('guardada rota o token raro no rompen nada', () => {
    expect(sedeParaRetomar('{no json', 'basura', [principal, almacen])).toBeNull();
    expect(sedeDelToken(null)).toBeNull();
  });

  it('con varias sedes y nada que la diga, no adivina', () => {
    expect(sedeParaRetomar(null, token({ sub: 1 }), [principal, almacen])).toBeNull();
  });
});
