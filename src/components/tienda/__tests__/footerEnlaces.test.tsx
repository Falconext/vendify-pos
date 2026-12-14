/** Pie genérico: solo enlaces con destino real, nada de href="#" ni datos de relleno. */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Footer from '@/components/tienda/Footer';

const Ubicacion = () => {
  const l = useLocation();
  return <p data-testid="loc">{l.pathname + l.search}</p>;
};

const montar = (tienda: any, slug?: string) => render(
  <MemoryRouter initialEntries={['/tienda/demo/producto/1']}>
    <Routes>
      <Route path="/tienda/:slug/*" element={<><Footer tienda={tienda} diseno={{}} slug={slug} /><Ubicacion /></>} />
    </Routes>
  </MemoryRouter>,
);

describe('Footer genérico de la tienda', () => {
  it('cada enlace interno apunta a una página real de la tienda (slug de la URL si no llega)', () => {
    const { container } = montar({ nombreComercial: 'Demo' });
    expect(container.querySelectorAll('a[href="#"]')).toHaveLength(0);
    const destinos: Record<string, string> = {
      Inicio: '/tienda/demo',
      Catálogo: '/tienda/demo/catalogo',
      Novedades: '/tienda/demo/catalogo?sort=new',
      Contacto: '/tienda/demo/contacto',
      'Seguimiento de pedido': '/tienda/demo/seguimiento',
      'Libro de Reclamaciones': '/tienda/demo/libro-reclamaciones',
    };
    Object.entries(destinos).forEach(([texto, href]) => {
      expect(screen.getByRole('link', { name: texto })).toHaveAttribute('href', href);
    });
  });

  it('navega sin recargar', () => {
    montar({ nombreComercial: 'Demo' }, 'demo');
    fireEvent.click(screen.getByText('Seguimiento de pedido'), { button: 0 });
    expect(screen.getByTestId('loc')).toHaveTextContent('/tienda/demo/seguimiento');
  });

  it('sin correo ni redes: no inventa un correo ni íconos sin enlace', () => {
    const { container } = montar({ nombreComercial: 'Demo' }, 'demo');
    expect(screen.queryByText('contacto@tienda.com')).toBeNull();
    expect(container.textContent).not.toMatch(/Sobre Nosotros|Preguntas Frecuentes|Kits & Combos/);
  });

  it('frase del pie neutral, sin rubro de mascotas', () => {
    const { container } = montar({ nombreComercial: 'Ferretería Sol' }, 'demo');
    expect(container.textContent).not.toMatch(/merecen lo mejor|🐾/);
    expect(container.textContent).toMatch(/Ferretería Sol\. Todos los derechos reservados\./);
  });

  it('con correo y redes: los muestra enlazados', () => {
    montar({ nombreComercial: 'Demo', email: 'hola@demo.pe', instagramUrl: 'https://instagram.com/demo' }, 'demo');
    expect(screen.getByText('hola@demo.pe').closest('a')).toHaveAttribute('href', 'mailto:hola@demo.pe');
    expect(document.querySelector('a[href="https://instagram.com/demo"]')).not.toBeNull();
  });
});
