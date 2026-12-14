import { compartirOCopiar, enlacesCompartir, urlParaCompartir } from '../compartirTienda';

describe('urlParaCompartir', () => {
  it('quita la query de la vista previa y el #, conserva lo demás', () => {
    expect(urlParaCompartir('https://krezka.com/tienda/demo/producto/12?previewPlantilla=falcon&previewOrigen=template&color=rojo#resenas'))
      .toBe('https://krezka.com/tienda/demo/producto/12?color=rojo');
  });
  it('URL limpia de dominio propio: igual', () => {
    expect(urlParaCompartir('https://mitienda.pe/producto/12/polo-azul')).toBe('https://mitienda.pe/producto/12/polo-azul');
  });
  it('texto que no es URL: se devuelve tal cual', () => {
    expect(urlParaCompartir('no-es-url')).toBe('no-es-url');
  });
});

describe('enlacesCompartir', () => {
  const url = 'https://mitienda.pe/producto/12?x=1&y=2';
  it('arma WhatsApp, Facebook y X con la URL codificada', () => {
    const e = enlacesCompartir(url, 'Polo & short');
    expect(e.whatsapp).toBe(`https://wa.me/?text=${encodeURIComponent(`Polo & short ${url}`)}`);
    expect(e.facebook).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`);
    expect(e.x).toBe(`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent('Polo & short')}`);
  });
  it('sin título: solo la URL', () => {
    const e = enlacesCompartir(url, '  ');
    expect(e.whatsapp).toBe(`https://wa.me/?text=${encodeURIComponent(url)}`);
    expect(e.x).not.toContain('&text=');
  });
});

describe('compartirOCopiar', () => {
  const datos = { url: 'https://mitienda.pe/producto/12', titulo: 'Polo' };
  it('usa el menú nativo si existe', async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    await expect(compartirOCopiar(datos, { share })).resolves.toBe('compartido');
    expect(share).toHaveBeenCalledWith({ title: 'Polo', url: datos.url });
  });
  it('el comprador cierra el menú: cancelado, sin copiar', async () => {
    const writeText = jest.fn();
    const share = jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    await expect(compartirOCopiar(datos, { share, clipboard: { writeText } })).resolves.toBe('cancelado');
    expect(writeText).not.toHaveBeenCalled();
  });
  it('share falla por otra razón: copia el enlace', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    const share = jest.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    await expect(compartirOCopiar(datos, { share, clipboard: { writeText } })).resolves.toBe('copiado');
    expect(writeText).toHaveBeenCalledWith(datos.url);
  });
  it('sin share: copia; sin portapapeles o si falla: error', async () => {
    await expect(compartirOCopiar(datos, { clipboard: { writeText: jest.fn().mockResolvedValue(undefined) } })).resolves.toBe('copiado');
    await expect(compartirOCopiar(datos, { clipboard: { writeText: jest.fn().mockRejectedValue(new Error('x')) } })).resolves.toBe('error');
    await expect(compartirOCopiar(datos, {})).resolves.toBe('error');
  });
});
