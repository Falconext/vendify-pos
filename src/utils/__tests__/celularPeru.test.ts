import { errorCelularPeru, esCelularPeru, normalizarCelularPeru } from '../celularPeru';

describe('celular peruano del checkout', () => {
  it.each([
    ['987654321', '987654321'],
    ['987 654 321', '987654321'],
    ['987-654-321', '987654321'],
    ['  987.654.321  ', '987654321'],
    ['(987) 654 321', '987654321'],
    ['+51 987 654 321', '987654321'],
    ['+51987654321', '987654321'],
    ['51987654321', '987654321'],
    ['51-987-654-321', '987654321'],
    ['0051 987 654 321', '987654321'],
  ])('acepta %p → %p', (entrada, esperado) => {
    expect(normalizarCelularPeru(entrada)).toBe(esperado);
    expect(errorCelularPeru(entrada)).toBeNull();
  });

  it.each([
    ['87654321', 'solo 8 dígitos'],
    ['9876543210', '10 dígitos'],
    ['887654321', 'no empieza con 9'],
    ['014567890', 'fijo de Lima'],
    ['+1 987 654 321', 'otro país'],
    ['+51 98765432', '+51 con 8 dígitos'],
    ['51887654321', '51 + número que no es celular'],
    ['98765432a', 'con letras'],
    ['987654321+', '"+" que no va al inicio'],
    ['9 8 7', 'muy corto'],
  ])('rechaza %p (%s)', (entrada) => {
    expect(normalizarCelularPeru(entrada)).toBeNull();
    expect(esCelularPeru(entrada)).toBe(false);
    expect(errorCelularPeru(entrada)).toMatch(/9 dígitos que empiece con 9/);
  });

  it('vacío, espacios, null o undefined → "requerido"', () => {
    for (const v of ['', '   ', null, undefined]) {
      expect(normalizarCelularPeru(v)).toBeNull();
      expect(errorCelularPeru(v)).toBe('El celular es requerido');
    }
  });

  it('siempre cumple el mínimo del backend (≥ 6 caracteres)', () => {
    expect(String(normalizarCelularPeru('+51 987 654 321')).length).toBeGreaterThanOrEqual(6);
  });
});
