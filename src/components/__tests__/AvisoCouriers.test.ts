import { tituloAviso } from '../AvisoCouriers';

describe('tituloAviso', () => {
  it('uno', () => {
    expect(tituloAviso([{ courier: 'SHALOM', desde: null }])).toBe('Shalom está con fallas en su sistema');
  });
  it('los dos', () => {
    expect(tituloAviso([{ courier: 'SHALOM', desde: null }, { courier: 'OLVA', desde: null }]))
      .toBe('Shalom y Olva están con fallas en sus sistemas');
  });
});
