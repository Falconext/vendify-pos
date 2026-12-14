import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import SinRecogerTab from '../SinRecogerTab'
import { celularWhatsapp, csvSinRecoger, filtrarSinRecoger, mensajeRecordatorio, textoParaShalom, type PaqueteSinRecoger, type SinRecogerResponse } from '../sinRecoger'

const p = (x: Partial<PaqueteSinRecoger>): PaqueteSinRecoger => ({
  comprobanteId: 1, documento: 'NV01-00000016', cliente: 'Rosa Quispe', documentoCliente: '45678912', celular: '987654321',
  courier: 'Shalom', agencia: 'Shalom Cusco Centro', nroOrden: '106096103', clave: 'JCH3', saldo: 45.5,
  llegadaEn: '2026-11-14T15:00:00Z', dias: 18, nivel: 'vencido', ...x,
})
const ROSA = p({})
const LUIS = p({ comprobanteId: 2, documento: 'NV01-00000020', cliente: 'Luis Ramos', nroOrden: '106100000', clave: null, saldo: 0, dias: 8, nivel: 'aviso', celular: null, courier: 'Olva', agencia: 'Olva Arequipa' })
const ANA = p({ comprobanteId: 3, documento: 'NV01-00000030', cliente: 'Ana Torres', nroOrden: '106200000', dias: 2, nivel: 'reciente' })
const DATA: SinRecogerResponse = { resumen: { total: 3, aviso: 1, vencidos: 1, diasAviso: 7, diasLimite: 15 }, paquetes: [ROSA, LUIS, ANA] }

describe('sin recoger: reglas', () => {
  it('filtra por días, courier y búsqueda', () => {
    expect(filtrarSinRecoger(DATA.paquetes, 7, 'TODOS', '').map((x) => x.cliente)).toEqual(['Rosa Quispe', 'Luis Ramos'])
    expect(filtrarSinRecoger(DATA.paquetes, 15, 'TODOS', '').map((x) => x.cliente)).toEqual(['Rosa Quispe'])
    expect(filtrarSinRecoger(DATA.paquetes, 0, 'Olva', '').map((x) => x.cliente)).toEqual(['Luis Ramos'])
    expect(filtrarSinRecoger(DATA.paquetes, 0, 'TODOS', '106200').map((x) => x.cliente)).toEqual(['Ana Torres'])
  })

  it('el texto para Shalom trae orden, clave, agencia, destinatario y días', () => {
    const t = textoParaShalom([ROSA, LUIS])
    expect(t).toContain('Solicito el retorno de estos 2 envíos')
    expect(t).toContain('1. Orden 106096103 · clave JCH3 · Shalom Cusco Centro · destinatario Rosa Quispe (DNI 45678912) · 18 días en agencia')
    expect(t).toContain('2. Orden 106100000 · Olva Arequipa · destinatario Luis Ramos')
  })

  it('el CSV va con ; y escapa lo que hace falta', () => {
    const csv = csvSinRecoger([p({ cliente: 'Quispe; Rosa' })])
    expect(csv.split('\r\n')[0]).toContain('N° de orden;Clave;Saldo por cobrar')
    expect(csv).toContain('"Quispe; Rosa"')
    expect(csv).toContain('45.50')
  })

  it('celular para WhatsApp y mensaje con clave y saldo', () => {
    expect(celularWhatsapp('987 654 321')).toBe('51987654321')
    expect(celularWhatsapp('+51 987654321')).toBe('51987654321')
    expect(celularWhatsapp('12345')).toBeNull()
    const m = mensajeRecordatorio(ROSA, 'Hierba Sana')
    expect(m).toContain('Hola Rosa')
    expect(m).toContain('Hierba Sana')
    expect(m).toContain('Clave: JCH3')
    expect(m).toContain('S/ 45.50')
  })
})

describe('sin recoger: pestaña', () => {
  const base = { cargando: false, error: null, onRecargar: jest.fn(), onDevolver: jest.fn().mockResolvedValue(1) }

  it('lista del que más espera, con los contadores', () => {
    render(<SinRecogerTab {...base} data={DATA} />)
    const filas = screen.getAllByTestId('fila-sin-recoger')
    expect(filas).toHaveLength(3)
    expect(filas[0]).toHaveTextContent('Rosa Quispe')
    expect(filas[0]).toHaveTextContent('18 días')
    expect(screen.getByText('15+ días · pedir retorno').previousSibling).toHaveTextContent('1')
  })

  it('el filtro 15+ deja solo los vencidos', () => {
    render(<SinRecogerTab {...base} data={DATA} />)
    fireEvent.click(screen.getByRole('button', { name: '15+ días' }))
    expect(screen.getAllByTestId('fila-sin-recoger')).toHaveLength(1)
  })

  it('copia para Shalom lo elegido', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    render(<SinRecogerTab {...base} data={DATA} />)
    fireEvent.click(screen.getAllByLabelText('Elegir NV01-00000020')[0])
    fireEvent.click(screen.getByRole('button', { name: /Copiar para Shalom \(1\)/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0][0]).toContain('Orden 106100000')
    expect(writeText.mock.calls[0][0]).not.toContain('106096103')
  })

  it('marcar como devuelto pide confirmar y manda los elegidos con la nota', async () => {
    const onDevolver = jest.fn().mockResolvedValue(1)
    render(<SinRecogerTab {...base} onDevolver={onDevolver} data={DATA} />)
    expect(screen.getByRole('button', { name: /Marcar como devuelto/ })).toBeDisabled()
    fireEvent.click(screen.getAllByLabelText('Elegir NV01-00000016')[0])
    fireEvent.click(screen.getByRole('button', { name: /Marcar como devuelto \(1\)/ }))
    const dialogo = screen.getByRole('dialog', { name: 'Marcar como devuelto' })
    fireEvent.change(within(dialogo).getByRole('textbox'), { target: { value: 'volvió el 02-12' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Sí, marcar como devuelto' }))
    await waitFor(() => expect(onDevolver).toHaveBeenCalledWith([1], 'volvió el 02-12'))
  })

  it('recordar abre WhatsApp con el mensaje; sin celular lo dice', () => {
    render(<SinRecogerTab {...base} data={DATA} />)
    const filas = screen.getAllByTestId('fila-sin-recoger')
    expect(within(filas[0]).getByRole('link', { name: /Recordar/ }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/51987654321\?text=/)
    expect(filas[1]).toHaveTextContent('Sin celular')
  })

  it('sin paquetes muestra el vacío', () => {
    render(<SinRecogerTab {...base} data={{ resumen: { total: 0, aviso: 0, vencidos: 0, diasAviso: 7, diasLimite: 15 }, paquetes: [] }} />)
    expect(screen.getByText('No hay paquetes esperando en la agencia.')).toBeInTheDocument()
  })
})
