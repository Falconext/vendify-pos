import { code128B, esCode128Imprimible, modulosCode128, valoresCode128 } from '../code128'
import { modulosDeCodigo, simbologiaDeCodigo } from '../codigoBarras'

describe('Code 128 B', () => {
    it('cada símbolo suma 11 módulos y el fin 13 (con la barra de cierre)', () => {
        const anchos = code128B('NV01-450')!
        // inicio + 8 caracteres + control = 10 símbolos de 11 módulos, más el fin de 13.
        expect(anchos.reduce((a, b) => a + b, 0)).toBe(10 * 11 + 13)
    })

    it('el dígito de control es el del estándar', () => {
        // 104 + P(48)·1 + J(42)·2 + J(42)·3 + 1(17)·4 + 2(18)·5 + 3(19)·6 + C(35)·7 = 879; 879 % 103 = 55.
        const anchos = code128B('PJJ123C')!
        expect(anchos.slice(8 * 6, 9 * 6).join('')).toBe('311321') // patrón del valor 55
        expect(anchos.slice(0, 6).join('')).toBe('211214') // inicio B
        expect(anchos.slice(-7).join('')).toBe('2331112') // fin
    })

    it('rechaza lo que no entra en el juego B', () => {
        expect(code128B('')).toBeNull()
        expect(code128B('ñandú')).toBeNull()
    })
})

describe('Code 128: el código propio del negocio', () => {
  it('un código corto de números va de dos en dos dígitos (juego C)', () => {
    // inicio C (105), "11", "24" y verificador (105 + 11×1 + 24×2) mod 103
    expect(valoresCode128('1124')).toEqual([105, 11, 24, 61]);
  });

  it('con una cantidad impar de dígitos, el último va suelto', () => {
    // inicio C, "12", "34", cambio a B (100), "5" (53 − 32 = 21) y verificador
    const v = valoresCode128('12345');
    expect(v.slice(0, 5)).toEqual([105, 12, 34, 100, 21]);
    expect(v[5]).toBe((105 + 12 + 34 * 2 + 100 * 3 + 21 * 4) % 103);
  });

  it('con letras usa el juego B, un símbolo por carácter', () => {
    const v = valoresCode128('EL0622');
    expect(v[0]).toBe(104);
    expect(v.slice(1, 7)).toEqual([...'EL0622'].map((c) => c.charCodeAt(0) - 32));
  });

  it('cada símbolo son 11 módulos y el de parada 13; empieza y termina en barra', () => {
    for (const codigo of ['1124', '79080825703526', 'EL0622', '7', 'A-1 b/2']) {
      const m = modulosCode128(codigo);
      expect(m.length).toBe(valoresCode128(codigo).length * 11 + 13);
      expect(m[0]).toBe('1');
      expect(m[m.length - 1]).toBe('1');
      expect(m).toMatch(/^[01]+$/);
    }
  });

  it('14 dígitos ocupan poco más que un EAN-13', () => {
    expect(modulosCode128('79080825703526').length).toBe(112);
  });

  it('no imprime lo que un lector no leería', () => {
    expect(esCode128Imprimible('')).toBe(false);
    expect(esCode128Imprimible('   ')).toBe(false);
    expect(esCode128Imprimible('niño-1')).toBe(false);
    expect(esCode128Imprimible('1'.repeat(25))).toBe(false);
    expect(esCode128Imprimible('1'.repeat(24))).toBe(true);
    expect(() => modulosCode128('niño-1')).toThrow();
  });
});

describe('con qué código se imprime cada producto', () => {
  it('un EAN-13 válido sigue saliendo como EAN-13', () => {
    expect(simbologiaDeCodigo('7750243051234'.slice(0, 12) + '0')).not.toBeNull();
    expect(simbologiaDeCodigo('2000000471228')).toBe('EAN13');
    expect(modulosDeCodigo('2000000471228')).toBe(95);
  });

  it('el código propio (corto, de 14 dígitos o con letras) sale como Code 128', () => {
    for (const c of ['1124', '260115', '79080825703526', 'EL0622']) expect(simbologiaDeCodigo(c)).toBe('CODE128');
  });

  it('13 dígitos con el verificador mal no se pierden: salen como Code 128', () => {
    expect(simbologiaDeCodigo('2000000471229')).toBe('CODE128');
  });

  it('sin código no hay nada que imprimir', () => {
    expect(simbologiaDeCodigo(null)).toBeNull();
    expect(simbologiaDeCodigo('  ')).toBeNull();
    expect(modulosDeCodigo(null)).toBe(0);
  });
});
