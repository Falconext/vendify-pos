import { guardarTokensRenovados } from '../sesionTokens';

describe('tokens nuevos tras cambiar la contraseña', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('ACCESS_TOKEN', 'viejo');
    localStorage.setItem('REFRESH_TOKEN', 'viejo-r');
  });

  it('guarda los tokens cuando vienen en la respuesta', () => {
    expect(guardarTokensRenovados({ result: {}, accessToken: 'nuevo', refreshToken: 'nuevo-r' })).toBe(true);
    expect(localStorage.getItem('ACCESS_TOKEN')).toBe('nuevo');
    expect(localStorage.getItem('REFRESH_TOKEN')).toBe('nuevo-r');
  });

  it('no toca nada si el servidor no los manda', () => {
    expect(guardarTokensRenovados({ message: 'Contraseña actualizada correctamente' })).toBe(false);
    expect(guardarTokensRenovados(undefined)).toBe(false);
    expect(localStorage.getItem('ACCESS_TOKEN')).toBe('viejo');
    expect(localStorage.getItem('REFRESH_TOKEN')).toBe('viejo-r');
  });
});
