import {
  campoTiene,
  esMarcadorSecreto,
  quitarSecretosSinCambio,
  secretoGuardado,
  secretosGuardados,
  valorInicialSecreto,
} from '../secretosEmpresa';

const CAMPOS = ['contrasenaPse', 'providerToken'] as const;

describe('credenciales enmascaradas de la empresa', () => {
  it('arma el nombre del campo tiene<Campo>', () => {
    expect(campoTiene('contrasenaPse')).toBe('tieneContrasenaPse');
  });

  it('reconoce el relleno de puntos, entero o con algo escrito encima', () => {
    expect(esMarcadorSecreto('••••••••')).toBe(true);
    expect(esMarcadorSecreto('••••••••abc')).toBe(true);
    expect(esMarcadorSecreto('R8101ZBD')).toBe(false);
    expect(esMarcadorSecreto(null)).toBe(false);
  });

  it('servidor nuevo: el campo queda vacío y se sabe que está guardada', () => {
    const empresa = { contrasenaPse: '••••••••', tieneContrasenaPse: true, providerToken: null, tieneProviderToken: false };
    expect(valorInicialSecreto(empresa, 'contrasenaPse')).toBe('');
    expect(secretosGuardados(empresa, CAMPOS)).toEqual({ contrasenaPse: true, providerToken: false });
  });

  it('servidor anterior: se mantiene el valor real y no se marca como oculta', () => {
    const empresa = { contrasenaPse: 'R8101ZBD' };
    expect(valorInicialSecreto(empresa, 'contrasenaPse')).toBe('R8101ZBD');
    expect(secretoGuardado(empresa, 'contrasenaPse')).toBe(false);
  });

  it('al guardar no manda lo que no se tocó ni el relleno', () => {
    const guardados = { contrasenaPse: true, providerToken: false };
    const datos = { id: 1, contrasenaPse: '', providerToken: '' };
    expect(quitarSecretosSinCambio(datos, guardados, CAMPOS)).toEqual({ id: 1, providerToken: '' });
    expect(quitarSecretosSinCambio({ id: 1, contrasenaPse: '••••••••' }, {}, CAMPOS)).toEqual({ id: 1 });
  });

  it('al guardar sí manda la clave nueva que se escribió', () => {
    const datos = { id: 1, contrasenaPse: 'NUEVA123' };
    expect(quitarSecretosSinCambio(datos, { contrasenaPse: true }, CAMPOS)).toEqual(datos);
  });
});
