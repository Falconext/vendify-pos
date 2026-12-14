/**
 * Contacto y newsletter honestos: antes ~14 formularios de contacto y 8 de
 * newsletter mostraban "¡Gracias! Mensaje registrado" y el mensaje se perdía.
 */
import {
  canalContacto, cuerpoContacto, cuerpoNewsletter, destinoContacto, emailValido,
  enviarFormularioContacto, leerFormularioContacto, suscribirNewsletter,
  textoResultadoContacto, textoResultadoNewsletter, SIN_CANAL_CONTACTO,
} from '../contactoTienda';

const form = (html: string) => {
  const f = document.createElement('form');
  f.innerHTML = html;
  return f;
};

describe('canal de contacto', () => {
  it('usa el WhatsApp de la tienda', () => {
    const c = canalContacto({ whatsappTienda: '987 654 321' });
    expect(c.hasWhatsapp).toBe(true);
    expect(c.wa('Hola')).toBe('https://wa.me/51987654321?text=Hola');
  });
  it('lee el WhatsApp también del diseño', () => {
    expect(canalContacto({}, { whatsappTienda: '987654321' }).hasWhatsapp).toBe(true);
  });
  it('sin WhatsApp usa el correo; un correo inválido no cuenta', () => {
    expect(canalContacto({ email: 'ventas@tienda.pe' }).email).toBe('ventas@tienda.pe');
    expect(canalContacto({ email: 'no-es-correo' }).email).toBeNull();
  });
  it('WhatsApp gana sobre el correo', () => {
    const c = canalContacto({ whatsappTienda: '987654321', email: 'a@b.pe' });
    expect(destinoContacto(c, 'x')).toMatch(/^https:\/\/wa\.me\//);
  });
  it('solo correo → mailto con asunto', () => {
    const c = canalContacto({ email: 'a@b.pe' });
    expect(destinoContacto(c, 'hola', 'Consulta')).toBe('mailto:a@b.pe?subject=Consulta&body=hola');
  });
  it('sin canal → null', () => expect(destinoContacto(canalContacto({}), 'x')).toBeNull());
});

describe('mensaje', () => {
  it('arma nombre, motivo, datos y mensaje', () => {
    expect(cuerpoContacto({ nombre: 'Ana', asunto: 'Stock', email: 'a@b.pe', telefono: '999', mensaje: '¿Tienen talla M?' }))
      .toBe('Hola, soy Ana.\nMotivo: Stock\nCorreo: a@b.pe\nTeléfono: 999\n\n¿Tienen talla M?');
  });
  it('sin nombre saluda igual', () => expect(cuerpoContacto({ mensaje: 'Hola?' })).toBe('Hola.\n\nHola?'));
  it('newsletter incluye el correo y la tienda', () =>
    expect(cuerpoNewsletter('a@b.pe', 'Maye')).toBe('Hola Maye, quiero recibir sus novedades y ofertas.\nMi correo: a@b.pe'));
  it('valida correos', () => {
    expect(emailValido('a@b.pe')).toBe(true);
    expect(emailValido('a@b')).toBe(false);
    expect(emailValido('')).toBe(false);
  });
});

describe('leer formularios de plantilla (inputs sin name)', () => {
  it('nombre, correo y mensaje por tipo', () => {
    const f = form('<label>Tu nombre<input value="Ana"></label><label>Tu correo<input type="email" value="a@b.pe"></label><textarea>Hola</textarea>');
    expect(leerFormularioContacto(f)).toEqual({ nombre: 'Ana', email: 'a@b.pe', mensaje: 'Hola' });
  });
  it('teléfono y asunto por la etiqueta o el placeholder', () => {
    const f = form('<input placeholder="Nombre" value="Luis"><input placeholder="Celular" value="987654321"><input placeholder="Asunto" value="Pedido"><textarea>x</textarea>');
    expect(leerFormularioContacto(f)).toEqual({ nombre: 'Luis', telefono: '987654321', asunto: 'Pedido', mensaje: 'x' });
  });
  it('ignora vacíos, botones y checkboxes', () => {
    const f = form('<input value=""><input type="checkbox" value="on"><button>Enviar</button><textarea>Solo esto</textarea>');
    expect(leerFormularioContacto(f)).toEqual({ mensaje: 'Solo esto' });
  });
});

describe('enviar sin simular', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);
  afterEach(() => open.mockClear());

  it('con WhatsApp abre wa.me y lo dice', () => {
    const r = enviarFormularioContacto(form('<input value="Ana"><textarea>Hola</textarea>'), { whatsappTienda: '987654321' });
    expect(r).toBe('whatsapp');
    expect(open).toHaveBeenCalledWith(expect.stringContaining('https://wa.me/51987654321?text='), '_blank', 'noopener,noreferrer');
    expect(textoResultadoContacto(r)).toMatch(/abrimos WhatsApp/);
  });
  it('sin canal no abre nada y avisa', () => {
    const r = enviarFormularioContacto(form('<textarea>Hola</textarea>'), {});
    expect(r).toBe('sin-canal');
    expect(open).not.toHaveBeenCalled();
    expect(textoResultadoContacto(r)).toBe(SIN_CANAL_CONTACTO);
  });
  it('newsletter con correo inválido no abre nada', () => {
    const r = suscribirNewsletter(form('<input type="email" value="malo">'), { whatsappTienda: '987654321' });
    expect(r).toBe('email-invalido');
    expect(open).not.toHaveBeenCalled();
    expect(textoResultadoNewsletter(r)).toMatch(/correo válido/);
  });
  it('newsletter válido pide el alta por WhatsApp y limpia el campo', () => {
    const f = form('<input type="email" value="a@b.pe">');
    expect(suscribirNewsletter(f, { whatsappTienda: '987654321', nombreComercial: 'Maye' })).toBe('whatsapp');
    expect(decodeURIComponent(String(open.mock.calls[0][0]))).toContain('Mi correo: a@b.pe');
    expect((f.querySelector('input') as HTMLInputElement).value).toBe('');
  });
  it('newsletter sin canal avisa', () => {
    expect(suscribirNewsletter(form('<input type="email" value="a@b.pe">'), {})).toBe('sin-canal');
  });
});
