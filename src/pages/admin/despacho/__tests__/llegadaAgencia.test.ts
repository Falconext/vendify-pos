import { pideConfirmarLlegada } from '../llegadaAgencia'

describe('confirmar "ya llegó" antes de avisar al cliente (Hierba Sana 30-11)', () => {
  it('pasar a Llegó a agencia o a destino pide confirmación', () => {
    expect(pideConfirmarLlegada('PREPARANDO', 'EN_AGENCIA')).toBe(true)
    expect(pideConfirmarLlegada('EN_CAMINO', 'EN_DESTINO')).toBe(true)
    expect(pideConfirmarLlegada(null, 'EN_AGENCIA')).toBe(true)
  })

  it('entre los dos estados de llegada, o a cualquier otro, no pregunta', () => {
    expect(pideConfirmarLlegada('EN_AGENCIA', 'EN_DESTINO')).toBe(false)
    expect(pideConfirmarLlegada('PREPARANDO', 'EN_CAMINO')).toBe(false)
    expect(pideConfirmarLlegada('EN_AGENCIA', 'ENTREGADO')).toBe(false)
  })
})
