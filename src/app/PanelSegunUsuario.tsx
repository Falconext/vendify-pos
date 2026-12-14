import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/zustand/auth';
import { esMotorizado, redireccionMotorizado } from '@/utils/rolReparto';
import MotorizadoLayout from '@/layouts/MotorizadoLayout';
import AdminLayout from '@/layouts/AdminLayout';

/**
 * Qué armazón lleva `/administrador/*`. Para casi todos, AdminLayout. Para el
 * motorizado (usuario de reparto), uno mínimo y solo la ruta de sus entregas:
 * cualquier otra pantalla del panel lo devuelve ahí, porque el backend le
 * responde 403 a todo lo demás.
 *
 * Es el único punto donde se decide: cubre el login, la selección de sede,
 * un enlace viejo guardado y el botón "atrás".
 */
export default function PanelSegunUsuario() {
    const auth = useAuthStore((s: any) => s.auth);
    const location = useLocation();

    if (esMotorizado(auth)) {
        const destino = redireccionMotorizado(auth, location.pathname);
        if (destino) return <Navigate to={destino} replace />;
        return <MotorizadoLayout />;
    }
    return <AdminLayout />;
}
