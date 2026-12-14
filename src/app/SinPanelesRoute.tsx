import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../zustand/auth';
import { sinPanelesDespacho } from '@/utils/asesorComercial';

/**
 * Usuarios → "Sin paneles de venta y despacho": el menú ya no muestra el Panel
 * de ventas, Couriers ni las guías; esto cubre la entrada por URL o por un
 * enlace guardado. El administrador nunca queda fuera.
 */
export function SinPanelesRoute({ children }: { children: React.ReactNode }) {
  const auth = useAuthStore((s: any) => s.auth);
  if (sinPanelesDespacho(auth)) return <Navigate to="/administrador" replace />;
  return <>{children}</>;
}
