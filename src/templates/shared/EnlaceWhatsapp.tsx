import type { AnchorHTMLAttributes } from 'react';

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  /** URL wa.me (de `waLink`/`waLinkTienda`); null = la tienda no tiene WhatsApp. */
  href: string | null;
};

/** `<a>` a WhatsApp que no se renderiza si la tienda no tiene número (nunca `href="#"`). */
export function EnlaceWhatsapp({ href, children, target = '_blank', rel = 'noreferrer', ...rest }: Props) {
  if (!href) return null;
  return (
    <a href={href} target={target} rel={rel} {...rest}>
      {children}
    </a>
  );
}
