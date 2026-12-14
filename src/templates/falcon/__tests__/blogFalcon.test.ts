/** El blog Falcon no publica artículos de ejemplo (Lorem ipsum) en la tienda real. */
import { blogBodyToHtml, getFalconBlogPosts, money } from '../FalconShared';

describe('getFalconBlogPosts', () => {
  it('tienda real sin artículos del dueño: lista vacía', () => {
    expect(getFalconBlogPosts({}, 'mi-tienda')).toEqual([]);
    expect(getFalconBlogPosts(undefined, 'mi-tienda')).toEqual([]);
    expect(getFalconBlogPosts({ storeBlogPosts: [] }, 'mi-tienda')).toEqual([]);
  });
  it('vista previa (editor o plantilla): muestra los de ejemplo', () => {
    expect(getFalconBlogPosts({}, 'preview').length).toBeGreaterThan(0);
    expect(getFalconBlogPosts({ __previewPlantillaId: 'falcon' }, 'mi-tienda').length).toBeGreaterThan(0);
  });
  it('artículos del dueño: sin autor, etiquetas ni texto inventados', () => {
    const [p] = getFalconBlogPosts({ storeBlogPosts: [{ title: 'Hola', excerpt: 'x' }] }, 'mi-tienda');
    expect(p.title).toBe('Hola');
    expect(p.author).toBe('');
    expect(p.tags).toEqual([]);
    expect(p.bodyHtml).toBe('');
    expect(JSON.stringify(p)).not.toMatch(/Lorem/);
  });
  it('respeta autor, etiquetas y cuerpo del dueño', () => {
    const [p] = getFalconBlogPosts({ blogPosts: [{ title: 'A', author: 'Ana', tags: ['t'], body: ['Uno'] }] }, 'x');
    expect(p.author).toBe('Ana');
    expect(p.tags).toEqual(['t']);
    expect(p.bodyHtml).toBe('<p>Uno</p>');
  });
});

describe('blogBodyToHtml', () => {
  it('sin párrafos no rellena con Lorem ipsum', () => {
    expect(blogBodyToHtml(undefined)).toBe('');
    expect(blogBodyToHtml(['', '  '])).toBe('');
  });
});

describe('money (Falcon)', () => {
  it('separador de miles y dos decimales', () => {
    expect(money(1234.5)).toBe('S/ 1,234.50');
    expect(money(0)).toBe('S/ 0.00');
    expect(money(NaN)).toBe('S/ 0.00');
    expect(money(1000000)).toBe('S/ 1,000,000.00');
  });
});
