import { enlaceRedTienda, numeroWhatsappTienda, waLinkTienda } from '@/templates/shared/waTienda';
import { buildStorePurchaseWhatsappUrl, normalizeStoreWhatsapp } from '@/utils/storeWhatsapp';

describe('WhatsApp de la tienda en plantillas (sin número inventado)', () => {
  it('con número: arma wa.me con 51 y el mensaje', () => {
    expect(waLinkTienda({ whatsappTienda: '965274360' }, 'Hola')).toBe('https://wa.me/51965274360?text=Hola');
  });

  it('sin número, vacío o solo espacios → null', () => {
    expect(waLinkTienda({}, 'Hola')).toBeNull();
    expect(waLinkTienda(null, 'Hola')).toBeNull();
    expect(waLinkTienda(undefined)).toBeNull();
    expect(waLinkTienda({ whatsappTienda: '' }, 'Hola')).toBeNull();
    expect(waLinkTienda({ whatsappTienda: '   ' }, 'Hola')).toBeNull();
    expect(waLinkTienda({ whatsappTienda: null, diseno: { whatsappTienda: '' } })).toBeNull();
  });

  it('número con espacios, guiones o +51 se normaliza', () => {
    expect(numeroWhatsappTienda({ whatsappTienda: ' 965 274 360 ' })).toBe('51965274360');
    expect(numeroWhatsappTienda({ whatsappTienda: '+51 965-274-360' })).toBe('51965274360');
    expect(numeroWhatsappTienda({ whatsappTienda: '51965274360' })).toBe('51965274360');
  });

  it('fijo de 7 dígitos → null', () => {
    expect(waLinkTienda({ whatsappTienda: '4251234' }, 'Hola')).toBeNull();
    expect(normalizeStoreWhatsapp('425-1234')).toBeNull();
  });

  it('el teléfono (fijo) no se usa como WhatsApp', () => {
    expect(waLinkTienda({ telefono: '965274360' })).toBeNull();
    expect(waLinkTienda({ telefono: '014251234', celular: '' })).toBeNull();
  });

  it('respaldo: diseno.whatsappTienda y luego whatsapp', () => {
    expect(numeroWhatsappTienda({ diseno: { whatsappTienda: '987654321' } })).toBe('51987654321');
    expect(numeroWhatsappTienda({ whatsappTienda: '', whatsapp: '987654321' })).toBe('51987654321');
    // whatsappTienda inválido no tapa un respaldo válido
    expect(numeroWhatsappTienda({ whatsappTienda: '123', whatsapp: '987654321' })).toBe('51987654321');
    // y manda sobre el respaldo
    expect(numeroWhatsappTienda({ whatsappTienda: '965274360', whatsapp: '987654321' })).toBe('51965274360');
  });

  it('nunca devuelve el número falso 51999999999', () => {
    for (const t of [{}, { whatsappTienda: '' }, { telefono: '999' }, { whatsappTienda: 'abc' }]) {
      expect(waLinkTienda(t, 'x')).toBeNull();
    }
  });

  it('mensaje con caracteres especiales se codifica', () => {
    const url = waLinkTienda({ whatsappTienda: '965274360' }, 'Hola, ¿precio? 50% & más #1\n• Cartera ñ')!;
    expect(url.startsWith('https://wa.me/51965274360?text=')).toBe(true);
    expect(decodeURIComponent(url.split('?text=')[1])).toBe('Hola, ¿precio? 50% & más #1\n• Cartera ñ');
    expect(url).not.toMatch(/[ #&\n]/);
  });

  it('mensaje vacío: wa.me sin ?text', () => {
    expect(buildStorePurchaseWhatsappUrl('965274360', '  ')).toBe('https://wa.me/51965274360');
  });

  it('redes del pie: URL configurada o null (nunca "#")', () => {
    expect(enlaceRedTienda({ instagramUrl: 'instagram.com/xica' }, 'mdi:instagram')).toBe('https://instagram.com/xica');
    expect(enlaceRedTienda({ facebookUrl: 'https://fb.com/x' }, 'mdi:facebook')).toBe('https://fb.com/x');
    expect(enlaceRedTienda({}, 'mdi:facebook')).toBeNull();
    expect(enlaceRedTienda({ tiktokUrl: '  ' }, 'ic:baseline-tiktok')).toBeNull();
    expect(enlaceRedTienda({}, 'mdi:whatsapp')).toBeNull();
    expect(enlaceRedTienda({ whatsappTienda: '965274360' }, 'mdi:whatsapp', 'Hola')).toBe('https://wa.me/51965274360?text=Hola');
  });
});
