import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { suscribirNewsletter, textoResultadoNewsletter, type ResultadoContacto } from './contactoTienda';

interface Props {
  tienda: any;
  diseno?: any;
  className?: string;
  style?: CSSProperties;
  /** Clases del aviso que aparece debajo del formulario. */
  avisoClassName?: string;
  avisoStyle?: CSSProperties;
  children: ReactNode;
}

/**
 * Newsletter de plantilla. Antes era `onSubmit={(e) => e.preventDefault()}`:
 * el correo se perdía. Ahora pide el alta por el WhatsApp (o correo) de la
 * tienda y avisa si la tienda no tiene canal.
 */
export default function FormNewsletter({ tienda, diseno, className, style, avisoClassName, avisoStyle, children }: Props) {
  const [resultado, setResultado] = useState<ResultadoContacto | 'email-invalido' | null>(null);
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setResultado(suscribirNewsletter(e.currentTarget, tienda, diseno));
  };
  return (
    <>
      <form onSubmit={enviar} noValidate className={className} style={style} data-testid="form-newsletter">
        {children}
      </form>
      {resultado && (
        <p role="status" className={avisoClassName ?? 'mt-2 text-xs font-medium opacity-80'} style={avisoStyle}>
          {textoResultadoNewsletter(resultado)}
        </p>
      )}
    </>
  );
}
