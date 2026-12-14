import React, { useState, useEffect } from 'react';
import { Icon } from '@iconify/react';
import Modal from '@/components/Modal';
import InputPro from '@/components/InputPro';
import Button from '@/components/Button';
import { useUsersStore, IUsuario, IFormUsuario, MODULOS_SISTEMA } from '@/zustand/users';
import { useModulosStore, IModulo } from '@/zustand/modulos';
import useAlertStore from '@/zustand/alert';
import { useSedesStore } from '@/zustand/sedes';
import { useAuthStore } from '@/zustand/auth';
import { alternarModulo, desdeAccesoCompleto } from '@/utils/permisosModulos';
import { listarMotorizados } from '@/pages/admin/reparto/repartoApi';
import type { MotorizadoOpcion } from '@/pages/admin/reparto/repartoModelo';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: IUsuario | null;
  isEdit: boolean;
}

const ModalUsuario: React.FC<Props> = ({ isOpen, onClose, user, isEdit }) => {
  const { createUser, updateUser, loading } = useUsersStore();
  const { alert } = useAlertStore();
  const { sedes, listarSedes } = useSedesStore();
  const { modulos, getAllModulos } = useModulosStore();
  const { auth } = useAuthStore();
  const productoEmpresa = (auth?.empresa?.producto || 'facturacion') as 'facturacion' | 'hotel' | 'restaurante';
  // Solo un admin puede otorgar/quitar "anular/eliminar comprobantes" (el
  // backend ignora el campo si lo manda un no-admin, igual que con '*').
  const actorEsAdmin = auth?.rol === 'ADMIN_EMPRESA' || auth?.rol === 'ADMIN_SISTEMA';

  // Usuario principal (dueño): con él marcado, solo él
  // limita los módulos de los demás administradores y nadie más toca su cuenta.
  // Sin principal, un administrador ve todo y sus módulos no se editan.
  const principalId: number | null = (auth as any)?.empresa?.usuarioPrincipalId ?? null;
  const actorEsPrincipal = !!principalId && auth?.id === principalId;
  const objetivoEsAdmin = isEdit && user?.rol === 'ADMIN_EMPRESA';
  const objetivoEsPrincipal = isEdit && !!principalId && user?.id === principalId;
  const modulosDeAdminEditables = objetivoEsAdmin && actorEsPrincipal && !objetivoEsPrincipal;
  const modulosBloqueados = objetivoEsAdmin && !modulosDeAdminEditables;
  const cuentaBloqueada = objetivoEsPrincipal && !actorEsPrincipal;
  const avisoModulos = !modulosBloqueados
    ? ''
    : objetivoEsPrincipal
      ? 'Es el usuario principal: ve todos los módulos.'
      : principalId
        ? 'Los permisos de un administrador los cambia solo el usuario principal.'
        : 'Los administradores ven todos los módulos. Para limitar lo que ve, cámbialo a Usuario.';

  const [formData, setFormData] = useState<IFormUsuario>({
    nombre: '',
    email: '',
    dni: '',
    celular: '',
    password: '',
    permisos: [],
    sedeIds: [],
    sedesSinVenta: [],
    subModuloIds: [],
    puedeAnularComprobantes: false,
    bloquearDescuentos: false,
    ocultarCodigosCourier: false,
    ocultarPedidosConvertidos: false,
    exigirNroOperacion: false,
    sinPanelesDespacho: false,
    sinFechaRetroactiva: false,
    soloImagenesProductos: false,
    soloNotasPedido: false,
    inventarioSoloLectura: false,
    bloquearEstadoDespacho: false,
    datosCourierProtegidos: false,
    jefeReparto: false,
    repartidorId: null,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [expandedModulos, setExpandedModulos] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isOpen) {
      listarSedes();
      getAllModulos(false, productoEmpresa);
    }
  }, [isOpen, listarSedes, getAllModulos, productoEmpresa]);

  // Reparto propio: motorizados para vincular con el usuario. Solo el
  // administrador puede cambiarlo, así que solo él los pide.
  const [motorizados, setMotorizados] = useState<MotorizadoOpcion[]>([]);
  useEffect(() => {
    if (!isOpen || !actorEsAdmin) return;
    let vigente = true;
    listarMotorizados()
      .then((lista) => { if (vigente) setMotorizados(Array.isArray(lista) ? lista : []); })
      // Sin la lista el resto del formulario sigue funcionando.
      .catch(() => { if (vigente) setMotorizados([]); });
    return () => { vigente = false; };
  }, [isOpen, actorEsAdmin]);

  useEffect(() => {
    if (user && isEdit) {
      setFormData({
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        dni: user.dni,
        celular: user.celular,
        password: '',
        // Un admin ve todo salvo que el principal le haya dejado una lista.
        permisos: user.rol === 'ADMIN_EMPRESA'
          ? (principalId && user.id !== principalId && (user.permisos || []).length ? (user.permisos || []) : ['*'])
          : (user.permisos || []),
        sedeIds: (user.sedes || []).map(s => s.id),
        sedeDefaultId: user.sedeId ?? undefined,
        sedesSinVenta: (user.sedes || []).filter(s => s.puedeVender === false).map(s => s.id),
        subModuloIds: (user.subModulos || []).map(s => s.id),
        comisionGlobal: user.comisionGlobal || undefined,
        comisionGlobalFija: user.comisionGlobalFija || undefined,
        comisionGlobalVenta: user.comisionGlobalVenta || undefined,
        puedeAnularComprobantes: user.puedeAnularComprobantes ?? false,
        bloquearDescuentos: user.bloquearDescuentos ?? false,
        ocultarCodigosCourier: user.ocultarCodigosCourier ?? false,
        ocultarPedidosConvertidos: user.ocultarPedidosConvertidos ?? false,
        exigirNroOperacion: user.exigirNroOperacion ?? false,
        sinPanelesDespacho: user.sinPanelesDespacho ?? false,
        sinFechaRetroactiva: user.sinFechaRetroactiva ?? false,
        soloImagenesProductos: user.soloImagenesProductos ?? false,
        soloNotasPedido: (user as any).soloNotasPedido ?? false,
        inventarioSoloLectura: (user as any).inventarioSoloLectura ?? false,
        bloquearEstadoDespacho: (user as any).bloquearEstadoDespacho ?? false,
        datosCourierProtegidos: (user as any).datosCourierProtegidos ?? false,
        jefeReparto: user.jefeReparto ?? false,
        repartidorId: user.repartidorId ?? null,
      });
    } else {
      setFormData({
        nombre: '',
        email: '',
        dni: '',
        celular: '',
        password: '',
        permisos: [],
        sedeIds: [],
        sedeDefaultId: undefined,
        sedesSinVenta: [],
        subModuloIds: [],
        comisionGlobal: undefined,
        comisionGlobalFija: undefined,
        comisionGlobalVenta: undefined,
        puedeAnularComprobantes: false,
        bloquearDescuentos: false,
        ocultarCodigosCourier: false,
        ocultarPedidosConvertidos: false,
        exigirNroOperacion: false,
        sinPanelesDespacho: false,
        sinFechaRetroactiva: false,
        soloImagenesProductos: false,
        soloNotasPedido: false,
        inventarioSoloLectura: false,
        bloquearEstadoDespacho: false,
        datosCourierProtegidos: false,
        jefeReparto: false,
        repartidorId: null,
      });
    }
    setErrors({});
    setServerError('');
    setExpandedModulos(new Set());
  }, [user, isEdit, isOpen]);

  const handleInputChange = (e: any) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handlePermisoToggle = (moduloId: string) => {
    const modulo = modulos.find(m => m.codigo === moduloId);
    // Al desmarcar se quitan todos sus submódulos; al marcar, solo los del plan.
    const subIds = formData.permisos.includes(moduloId)
      ? (modulo?.subModulos || []).map(s => s.id)
      : (modulo ? submodulosDelPlan(modulo).map((s: any) => s.id as number) : []);
    setFormData(prev => ({ ...prev, ...alternarModulo(
      { permisos: prev.permisos, subModuloIds: prev.subModuloIds || [] }, moduloId, subIds,
    ) }));
  };

  const handleAccesoCompleto = () => {
    const tieneAccesoCompleto = formData.permisos.includes('*');
    if (tieneAccesoCompleto) {
      // Al quitar acceso completo queda todo marcado módulo por módulo, con
      // sus submódulos: si no, los módulos salían marcados con 0 submódulos y
      // el usuario dejaba de ver esas opciones del menú.
      const todo = desdeAccesoCompleto(modulosParaPermisos.map((m: any) => ({
        codigo: m.codigo as string,
        subIds: submodulosDelPlan(m).map((s: any) => s.id as number),
      })));
      setFormData(prev => ({ ...prev, ...todo }));
    } else {
      setFormData(prev => ({ ...prev, permisos: ['*'], subModuloIds: prev.subModuloIds }));
    }
  };

  const handleSubModuloToggle = (subModuloId: number) => {
    setFormData(prev => {
      const current = prev.subModuloIds || [];
      return {
        ...prev,
        subModuloIds: current.includes(subModuloId)
          ? current.filter(id => id !== subModuloId)
          : [...current, subModuloId],
      };
    });
  };

  const handleSelectAllSubModulos = (modulo: IModulo) => {
    const subIds: number[] = submodulosDelPlan(modulo).map((s: any) => s.id as number);
    setFormData(prev => {
      const current = prev.subModuloIds || [];
      const allSelected = subIds.every(id => current.includes(id));
      return {
        ...prev,
        subModuloIds: allSelected
          ? current.filter(id => !subIds.includes(id))
          : [...new Set([...current, ...subIds])],
      };
    });
  };

  const handlePermisoAvanzadoToggle = (key: keyof IFormUsuario) => {
    setFormData(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // "puedeAnularComprobantes" es una CAPACIDAD que el admin otorga (por
  // defecto apagada = sigue sin poder anular/eliminar, igual que hoy — solo
  // el administrador puede).
  const PERMISOS_AVANZADOS: { key: keyof IFormUsuario; icon: string; label: string; descripcion: string; soloAdmin?: boolean }[] = [
    { key: 'bloquearDescuentos', icon: 'solar:tag-price-bold-duotone', label: 'No permitir dar descuentos', descripcion: 'No podrá aplicar descuentos por producto ni al total de la venta o cotización.' },
    { key: 'ocultarCodigosCourier', icon: 'solar:eye-closed-bold-duotone', label: 'Ocultar datos del courier', descripcion: 'No verá la clave de retiro, el número de orden ni el tipo de paquete del envío (Shalom, Olva…). Los maneja el administrador.', soloAdmin: true },
    { key: 'ocultarPedidosConvertidos', icon: 'solar:document-text-bold-duotone', label: 'Ocultar pedidos ya convertidos', descripcion: 'Cuando el pedido ya se convirtió por completo en nota de venta, solo verá la nota de venta, no las dos.', soloAdmin: true },
    { key: 'exigirNroOperacion', icon: 'solar:card-recive-bold-duotone', label: 'Exigir N° de operación en adelantos', descripcion: 'Cada adelanto o pago que no sea en efectivo (Yape, Plin, transferencia…) tendrá que llevar su número de operación.', soloAdmin: true },
    { key: 'sinPanelesDespacho', icon: 'solar:widget-5-bold-duotone', label: 'Sin paneles de despacho', descripcion: 'Ve el Panel de ventas solo con sus ventas, sin las herramientas de logística (exportes, rótulos, guías en lote, reparto). No verá Couriers ni guías de remisión, ni podrá editar un despacho.', soloAdmin: true },
    { key: 'sinFechaRetroactiva', icon: 'solar:calendar-mark-bold-duotone', label: 'Sin fechas pasadas', descripcion: 'Emitirá siempre con la fecha de hoy: no podrá elegir días anteriores.', soloAdmin: true },
    { key: 'soloNotasPedido', icon: 'solar:clipboard-list-bold-duotone', label: 'Solo notas de pedido', descripcion: 'En el punto de venta solo podrá emitir notas de pedido. La boleta o factura la emite el administrador al convertir el pedido.', soloAdmin: true },
    { key: 'inventarioSoloLectura', icon: 'solar:eye-bold-duotone', label: 'Inventario solo lectura', descripcion: 'Verá el inventario y el stock, pero no podrá hacer ajustes, traslados, entradas/salidas ni cambiar el stock de un producto.', soloAdmin: true },
    { key: 'bloquearEstadoDespacho', icon: 'solar:delivery-bold-duotone', label: 'No cambia el estado del despacho', descripcion: 'Verá el estado del envío (Preparando, En camino, Entregado…) pero no podrá cambiarlo ni marcarlo como entregado o devuelto. Lo cambia el administrador.', soloAdmin: true },
    { key: 'datosCourierProtegidos', icon: 'solar:lock-keyhole-bold-duotone', label: 'Datos de Shalom protegidos', descripcion: 'No verá la clave de retiro y no podrá cambiar el número de orden, el código de orden ni el tipo de paquete de un envío.', soloAdmin: true },
    { key: 'puedeAnularComprobantes', icon: 'solar:shield-check-bold-duotone', label: 'Permitir anular/eliminar comprobantes', descripcion: 'Por defecto solo el administrador puede anular o eliminar una venta/nota de venta. Activa esto para que este usuario también pueda.', soloAdmin: true },
    { key: 'soloImagenesProductos', icon: 'solar:gallery-edit-bold-duotone', label: 'Solo gestionar fotos de productos', descripcion: 'Solo entrará a la lista de productos, sin precios ni costos, y al editar solo verá las fotos: subir, cambiar u ordenar. No podrá tocar datos ni entrar a ningún otro módulo.', soloAdmin: true },
  ];

  const handleSedeToggle = (sedeId: number) => {
    setFormData(prev => {
      const sedeIds = prev.sedeIds || [];
      const desmarcando = sedeIds.includes(sedeId);
      const nuevos = desmarcando
        ? sedeIds.filter(id => id !== sedeId)
        : [...sedeIds, sedeId];
      return {
        ...prev,
        sedeIds: nuevos,
        // Si se desmarca la sede que era la predeterminada, se limpia.
        sedeDefaultId: desmarcando && prev.sedeDefaultId === sedeId ? undefined : prev.sedeDefaultId,
        sedesSinVenta: desmarcando ? (prev.sedesSinVenta || []).filter(id => id !== sedeId) : prev.sedesSinVenta,
      };
    });
    if (errors.sedeIds) setErrors(prev => ({ ...prev, sedeIds: '' }));
  };

  // La sede sigue asignada (ve stock, cotiza, traslada), solo deja de emitir ventas ahí.
  const handleSedeVentaToggle = (sedeId: number) => {
    setFormData(prev => {
      const sinVenta = prev.sedesSinVenta || [];
      return {
        ...prev,
        sedesSinVenta: sinVenta.includes(sedeId) ? sinVenta.filter(id => id !== sedeId) : [...sinVenta, sedeId],
      };
    });
  };

  const handleSedeDefaultChange = (sedeId: number) => {
    setFormData(prev => ({ ...prev, sedeDefaultId: sedeId }));
  };

  const toggleModuloExpanded = (codigo: string) => {
    setExpandedModulos(prev => {
      const next = new Set(prev);
      next.has(codigo) ? next.delete(codigo) : next.add(codigo);
      return next;
    });
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.nombre.trim()) newErrors.nombre = 'El nombre es obligatorio';
    if (!formData.email.trim()) newErrors.email = 'El email es obligatorio';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'El email no es válido';
    if (formData.dni?.trim() && !/^\d{8}$/.test(formData.dni)) newErrors.dni = 'El DNI debe tener 8 dígitos';
    if (formData.celular?.trim() && !/^\d{9}$/.test(formData.celular)) newErrors.celular = 'El celular debe tener 9 dígitos';
    if (!isEdit && !formData.password) newErrors.password = 'La contraseña es obligatoria';
    else if (formData.password && formData.password.length < 6) newErrors.password = 'La contraseña debe tener al menos 6 caracteres';
    // El motorizado y el jefe de reparto no necesitan módulos: tienen su propio panel.
    if (formData.permisos.length === 0 && !formData.soloImagenesProductos && !formData.repartidorId && !formData.jefeReparto) newErrors.permisos = 'Debe asignar al menos un permiso';
    if (!formData.sedeIds || formData.sedeIds.length === 0) newErrors.sedeIds = 'Debe asignar al menos una sede';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setServerError('');

    try {
      if (isEdit && user) {
        const updateData: Partial<IFormUsuario> = { ...formData };
        if (!formData.password) delete updateData.password;
        // Jefe de reparto / motorizado: solo los cambia el administrador.
        if (!actorEsAdmin) { delete updateData.jefeReparto; delete updateData.repartidorId; }
        // Módulos que este usuario no decide: no se mandan (el servidor los rechazaría).
        if (modulosBloqueados) { delete updateData.permisos; delete updateData.subModuloIds; }
        if (updateData.comisionGlobal === '' as any || updateData.comisionGlobal === undefined) {
          updateData.comisionGlobal = undefined;
        } else {
          updateData.comisionGlobal = Number(updateData.comisionGlobal);
        }
        if (updateData.comisionGlobalFija === '' as any || updateData.comisionGlobalFija === undefined) {
          updateData.comisionGlobalFija = undefined;
        } else {
          updateData.comisionGlobalFija = Number(updateData.comisionGlobalFija);
        }
        if (updateData.comisionGlobalVenta === '' as any || updateData.comisionGlobalVenta === undefined) {
          updateData.comisionGlobalVenta = undefined;
        } else {
          updateData.comisionGlobalVenta = Number(updateData.comisionGlobalVenta);
        }
        await updateUser(user.id, updateData);
      } else {
        const createData: IFormUsuario = { ...formData };
        if (!actorEsAdmin) { delete createData.jefeReparto; delete createData.repartidorId; }
        if (createData.comisionGlobal === '' as any || createData.comisionGlobal === undefined) {
          createData.comisionGlobal = undefined;
        } else {
          createData.comisionGlobal = Number(createData.comisionGlobal);
        }
        if (createData.comisionGlobalFija === '' as any || createData.comisionGlobalFija === undefined) {
          createData.comisionGlobalFija = undefined;
        } else {
          createData.comisionGlobalFija = Number(createData.comisionGlobalFija);
        }
        if (createData.comisionGlobalVenta === '' as any || createData.comisionGlobalVenta === undefined) {
          createData.comisionGlobalVenta = undefined;
        } else {
          createData.comisionGlobalVenta = Number(createData.comisionGlobalVenta);
        }
        await createUser(createData);
      }
      onClose();
    } catch (error: any) {
      setServerError(error.message || 'Error al guardar usuario');
    }
  };

  const tieneAccesoCompleto = formData.permisos.includes('*');
  const sedesActivas = (sedes || []).filter(s => s.activo);

  // Módulos que tienen al menos un submódulo activo
  const modulosConSubs = modulos.filter(m => m.subModulos && m.subModulos.some(s => s.activo));

  // ── Alcance del plan de la empresa ──────────────────────────────────────────
  // Un USUARIO_EMPRESA solo puede recibir accesos a módulos/submódulos que el plan
  // de su empresa realmente incluye. Sin este filtro el modal mostraba TODO el
  // catálogo del sistema, dejando "asignar" módulos ajenos al plan.
  const planModuloCodigos = new Set<string>(
    (auth?.empresa?.plan?.modulosAsignados ?? [])
      .map((m: any) => m?.modulo?.codigo)
      .filter(Boolean),
  );
  const planSubModulosAsignados = (auth?.empresa?.plan?.subModulosAsignados ?? []) as any[];

  // Submódulos visibles para un módulo, respetando el plan. Espeja la lógica del
  // sidebar (getModuleSubItems): si el plan asigna submódulos para ese módulo,
  // solo esos; si no asigna ninguno, cae a todos los submódulos activos.
  const submodulosDelPlan = (modulo: any) => {
    const activos = (modulo.subModulos || []).filter((s: any) => s.activo);
    const asignados = planSubModulosAsignados.filter((psm: any) => psm?.subModulo?.moduloId === modulo.id);
    if (asignados.length > 0) {
      const codigos = new Set(asignados.map((psm: any) => psm.subModulo.codigo));
      return activos.filter((s: any) => codigos.has(s.codigo));
    }
    return activos;
  };

  // Determinar qué módulos mostrar en permisos: los del backend o fallback a hardcoded
  // IMPORTANTE: el fallback mapea `id` → `codigo` para que permisos.includes(modulo.codigo) funcione
  const modulosBase = modulos.length > 0
    ? modulos
    : MODULOS_SISTEMA.map(m => ({ ...m, codigo: m.id, id: 0, icono: '', orden: 0, subModulos: [] }));

  // Solo se filtra cuando la empresa tiene un plan con módulos definidos
  // (ADMIN_SISTEMA / casos sin plan ven el catálogo completo como fallback).
  const modulosParaPermisos = planModuloCodigos.size > 0
    ? modulosBase.filter((m: any) => planModuloCodigos.has(m.codigo))
    : modulosBase;

  return (
    <Modal
      isOpenModal={isOpen}
      closeModal={onClose}
      title={`${isEdit ? 'Editar' : 'Crear'} Usuario`}
      width="900px"
    >
      <form onSubmit={handleSubmit} className="space-y-6 p-6">
        {cuentaBloqueada && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200" data-testid="aviso-cuenta-principal">
            Es el usuario principal de la cuenta: solo él puede modificar sus datos y su clave.
          </div>
        )}
        {/* Información Personal */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-100 dark:border-transparent p-5">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-5 flex items-center gap-2">
            <Icon icon="solar:user-bold-duotone" className="text-blue-600 dark:text-blue-400" />
            Información Personal
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputPro type="text" name="nombre" value={formData.nombre} onChange={handleInputChange} label="Nombre completo" isLabel error={errors.nombre} placeholder="Juan Pérez García" />
            <InputPro type="email" name="email" value={formData.email} onChange={handleInputChange} label="Correo electrónico" isLabel error={errors.email} placeholder="usuario@empresa.com" />
            <InputPro type="text" name="dni" value={formData.dni} onChange={handleInputChange} label="DNI" isLabel error={errors.dni} placeholder="12345678" maxLength={8} />
            <InputPro type="text" name="celular" value={formData.celular} onChange={handleInputChange} label="Celular" isLabel error={errors.celular} placeholder="987654321" maxLength={9} />
            <InputPro type="number" name="comisionGlobal" value={formData.comisionGlobal || ''} onChange={handleInputChange} label="Comisión Global (%)" isLabel placeholder="Ej: 5" min="0" max="100" />
            <InputPro type="number" name="comisionGlobalFija" value={formData.comisionGlobalFija || ''} onChange={handleInputChange} label="Comisión Fija por Unidad (S/)" isLabel placeholder="Ej: 10" min="0" />
            <InputPro type="number" name="comisionGlobalVenta" value={formData.comisionGlobalVenta || ''} onChange={handleInputChange} label="Comisión Fija por Venta/Ticket (S/)" isLabel placeholder="Ej: 5" min="0" />
          </div>
        </div>

        {/* Credenciales */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Icon icon="mdi:key" width={20} height={20} className="text-gray-400" />
            Credenciales de Acceso
          </h3>
          <div className="relative">
            <InputPro
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              label={isEdit ? "Nueva contraseña (dejar vacío para no cambiar)" : "Contraseña"}
              isLabel
              error={errors.password}
              placeholder={isEdit ? "••••••••" : "Mínimo 6 caracteres"}
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-9 text-gray-400 hover:text-gray-600">
              <Icon icon={showPassword ? "mdi:eye-off" : "mdi:eye"} width={20} height={20} />
            </button>
          </div>
        </div>

        {/* Sedes Asignadas */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Icon icon="solar:city-bold-duotone" width={20} height={20} className="text-violet-500" />
            Sedes Asignadas
            <span className="ml-1 text-xs font-normal text-gray-400 dark:text-gray-500">(el usuario solo podrá acceder a las sedes seleccionadas; toca "Puede vender" para que solo consulte en esa sede)</span>
          </h3>

          {errors.sedeIds && (
            <p className="text-red-600 text-sm mb-3 flex items-center gap-1">
              <Icon icon="mdi:alert-circle" width={16} /> {errors.sedeIds}
            </p>
          )}

          {sedesActivas.length === 0 ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700 flex items-center gap-2">
              <Icon icon="mdi:warning" width={18} />
              No hay sedes activas. Crea al menos una sede en el módulo de Sedes.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {sedesActivas.map((sede) => {
                const isSelected = (formData.sedeIds || []).includes(sede.id);
                return (
                  <label
                    key={sede.id}
                    onClick={() => handleSedeToggle(sede.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                        : 'border-gray-100 dark:border-slate-800 bg-white dark:bg-[#0A0D14] hover:border-indigo-200 dark:hover:border-indigo-800'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors ${isSelected ? 'border-indigo-500 bg-indigo-500' : 'border-gray-300'}`}>
                      {isSelected && <Icon icon="mdi:check" className="text-white" width={14} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon icon={sede.esPrincipal ? "solar:buildings-bold-duotone" : "solar:city-bold-duotone"} className={isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-600'} width={16} />
                        <span className="font-medium text-sm text-gray-900 dark:text-white">{sede.nombre}</span>
                        {sede.esPrincipal && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded-full">Principal</span>
                        )}
                      </div>
                      {(sede as any).codigo && <p className="text-xs text-gray-400 ml-6">Código: {(sede as any).codigo}</p>}
                      {isSelected && actorEsAdmin && user?.rol !== 'ADMIN_EMPRESA' && (() => {
                        const vende = !(formData.sedesSinVenta || []).includes(sede.id);
                        return (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSedeVentaToggle(sede.id); }}
                            title={vende ? 'Puede emitir ventas en esta sede' : 'Entra a la sede pero no puede emitir ventas'}
                            className={`ml-6 mt-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                              vende
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400'
                            }`}
                          >
                            <Icon icon={vende ? 'solar:cart-check-bold' : 'solar:cart-cross-bold'} width={13} />
                            {vende ? 'Puede vender' : 'No vende aquí'}
                          </button>
                        );
                      })()}
                    </div>
                    {isSelected && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleSedeDefaultChange(sede.id); }}
                        title="Usar como sede predeterminada al loguear"
                        className={`flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          formData.sedeDefaultId === sede.id
                            ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                            : 'text-gray-300 dark:text-gray-600 hover:text-amber-500'
                        }`}
                      >
                        <Icon icon={formData.sedeDefaultId === sede.id ? "solar:star-bold" : "solar:star-linear"} width={14} />
                        Predeterminada
                      </button>
                    )}
                  </label>
                );
              })}
            </div>
          )}
          {(formData.sedeIds || []).length > 1 && !formData.sedeDefaultId && (
            <p className="text-xs text-gray-400 mt-2">Sin sede predeterminada, el usuario elegirá su sede al iniciar sesión.</p>
          )}
        </div>

        {/* Permisos Avanzados */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Icon icon="solar:shield-keyhole-bold-duotone" width={20} height={20} className="text-amber-500" />
            Permisos Avanzados
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {PERMISOS_AVANZADOS.map(({ key, icon, label, descripcion, soloAdmin }) => {
              const activo = !!formData[key];
              const bloqueado = Boolean(soloAdmin) && !actorEsAdmin;
              return (
                <label
                  key={key}
                  onClick={() => { if (!bloqueado) handlePermisoAvanzadoToggle(key); }}
                  title={bloqueado ? 'Solo el administrador de la empresa puede otorgar o quitar este permiso.' : undefined}
                  className={`flex items-start gap-3 p-3 rounded-xl border-2 transition-all ${
                    bloqueado ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  } ${
                    activo
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-900/20'
                      : 'border-gray-100 dark:border-slate-800 bg-white dark:bg-[#0A0D14] hover:border-amber-200 dark:hover:border-amber-800'
                  }`}
                >
                  <div className={`w-5 h-5 mt-0.5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors ${activo ? 'border-amber-500 bg-amber-500' : 'border-gray-300'}`}>
                    {activo && <Icon icon="mdi:check" className="text-white" width={14} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Icon icon={icon} className={activo ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400 dark:text-gray-600'} width={16} />
                      <span className="font-medium text-sm text-gray-900 dark:text-white">{label}</span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{descripcion}</p>
                    {bloqueado && (
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-1 font-medium">Solo el administrador de la empresa puede otorgar o quitar este permiso.</p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Reparto propio: jefe de reparto y motorizado (solo el administrador) */}
        {actorEsAdmin && (
          <div data-testid="usuario-reparto">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Icon icon="solar:scooter-bold-duotone" width={20} height={20} className="text-amber-500" />
              Reparto propio
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  formData.jefeReparto
                    ? 'border-amber-400 bg-amber-50 dark:bg-amber-900/20'
                    : 'border-gray-100 dark:border-slate-800 bg-white dark:bg-[#0A0D14] hover:border-amber-200 dark:hover:border-amber-800'
                }`}
              >
                <input
                  type="checkbox"
                  data-testid="usuario-jefe-reparto"
                  checked={!!formData.jefeReparto}
                  onChange={(e) => setFormData(prev => ({ ...prev, jefeReparto: e.target.checked }))}
                  className="w-5 h-5 mt-0.5 rounded-md border-gray-300 text-amber-500 focus:ring-amber-500"
                />
                <div className="flex-1 min-w-0">
                  <span className="font-medium text-sm text-gray-900 dark:text-white">Jefe de reparto</span>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Ve el panel de reparto: asigna los pedidos a los motorizados y confirma lo que cobraron.
                  </p>
                </div>
              </label>
              <div className="p-3 rounded-xl border-2 border-gray-100 dark:border-slate-800 bg-white dark:bg-[#0A0D14]">
                <label htmlFor="usuario-repartidor" className="font-medium text-sm text-gray-900 dark:text-white">
                  Motorizado: vincular con repartidor
                </label>
                <select
                  id="usuario-repartidor"
                  data-testid="usuario-repartidor"
                  value={formData.repartidorId ?? ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, repartidorId: e.target.value ? Number(e.target.value) : null }))}
                  className="mt-1.5 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                >
                  <option value="">Ninguno</option>
                  {/* Si la lista no cargó, el vinculado actual igual se conserva. */}
                  {formData.repartidorId != null && !motorizados.some(m => m.id === formData.repartidorId) && (
                    <option value={formData.repartidorId}>Repartidor vinculado</option>
                  )}
                  {motorizados.map((m) => {
                    const deOtro = !!m.usuario && m.usuario.id !== user?.id;
                    return (
                      <option key={m.id} value={m.id} disabled={deOtro}>
                        {m.nombre}{m.activo === false ? ' (inactivo)' : ''}{deOtro ? ` — ya vinculado a ${m.usuario?.nombre}` : ''}
                      </option>
                    );
                  })}
                </select>
                {formData.repartidorId != null ? (
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-1.5 font-medium" data-testid="usuario-repartidor-nota">
                    {formData.jefeReparto
                      ? 'Verá el panel de reparto y también sus propias entregas.'
                      : 'Este usuario solo verá sus entregas.'}
                  </p>
                ) : (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                    Los repartidores se crean en Usuarios → Repartidores.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Permisos de Módulos */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Icon icon="mdi:shield-account" width={20} height={20} className="text-blue-500" />
            Permisos de Acceso
          </h3>

          {errors.permisos && <p className="text-red-600 text-sm mb-4">{errors.permisos}</p>}

          {avisoModulos && (
            <p className="mb-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:border-blue-800/50 dark:bg-blue-950/30 dark:text-blue-200" data-testid="aviso-modulos-admin">
              {avisoModulos}
            </p>
          )}
          <fieldset disabled={modulosBloqueados} className={modulosBloqueados ? 'opacity-50 pointer-events-none' : ''} data-testid="permisos-modulos">
          {/* Acceso completo */}
          <div className="mb-4">
            <label className="flex items-center space-x-3 p-3 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border border-green-200 dark:border-green-800/50 rounded-xl cursor-pointer hover:from-green-100 hover:to-emerald-100 dark:hover:from-green-900/30 dark:hover:to-emerald-900/30 transition-colors shadow-sm">
              <input type="checkbox" checked={tieneAccesoCompleto} onChange={handleAccesoCompleto} className="w-5 h-5 text-green-600 bg-gray-100 dark:bg-slate-900 border-gray-300 dark:border-slate-700 rounded focus:ring-green-500 focus:ring-2" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Icon icon="mdi:key" width={20} height={20} className="text-green-600 dark:text-green-400" />
                  <span className="font-medium text-gray-900 dark:text-white">Acceso Completo</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Otorga acceso a todos los módulos y submódulos del sistema</p>
              </div>
            </label>
          </div>

          {/* Módulos específicos */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">O selecciona módulos y submódulos específicos:</h4>
            {modulosParaPermisos.map((modulo: any) => {
              const moduloCodigo = modulo.codigo;
              const tienePermiso = tieneAccesoCompleto || formData.permisos.includes(moduloCodigo);
              const subActivos = submodulosDelPlan(modulo);
              const isExpanded = expandedModulos.has(moduloCodigo);
              const subSeleccionados = (formData.subModuloIds || []).filter(id => subActivos.some((s: any) => s.id === id));
              const todosSubSel = subActivos.length > 0 && subActivos.every((s: any) => (formData.subModuloIds || []).includes(s.id));

              return (
                <div key={moduloCodigo} className={`border dark:border-slate-800 rounded-xl overflow-hidden transition-all ${tieneAccesoCompleto ? 'opacity-50' : ''}`}>
                  {/* Fila del módulo */}
                  <div className={`flex items-center gap-3 p-3 ${tienePermiso && !tieneAccesoCompleto ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/50' : 'bg-white dark:bg-[#0A0D14]'}`}>
                    <input
                      type="checkbox"
                      checked={tienePermiso}
                      onChange={() => !tieneAccesoCompleto && handlePermisoToggle(moduloCodigo)}
                      disabled={tieneAccesoCompleto}
                      className="w-4 h-4 text-blue-600 bg-gray-100 dark:bg-slate-900 border-gray-300 dark:border-slate-700 rounded focus:ring-blue-500 focus:ring-2 flex-shrink-0"
                    />
                    <Icon icon={modulo.icono || getModuleIcon(moduloCodigo)} width={18} className="text-gray-500 dark:text-gray-400 flex-shrink-0" />
                    <div className="flex-1">
                      <span className="font-medium text-gray-900 dark:text-white text-sm">{modulo.nombre}</span>
                      {modulo.descripcion && <p className="text-xs text-gray-500 dark:text-gray-400">{modulo.descripcion}</p>}
                    </div>
                    {subActivos.length > 0 && (
                      <div className="flex items-center gap-2">
                        {tienePermiso && !tieneAccesoCompleto && (
                          // Con otros submódulos elegidos, un módulo sin ninguno
                          // no muestra nada en el menú del usuario: se avisa.
                          subSeleccionados.length === 0 && (formData.subModuloIds || []).length > 0 ? (
                            <span className="text-xs text-amber-600 font-medium" title="Elige al menos un submódulo o el usuario no verá este módulo">
                              0/{subActivos.length} · no verá nada
                            </span>
                          ) : (
                            <span className="text-xs text-blue-600 font-medium">
                              {subSeleccionados.length}/{subActivos.length} submódulos
                            </span>
                          )
                        )}
                        <button
                          type="button"
                          onClick={() => toggleModuloExpanded(moduloCodigo)}
                          disabled={!tienePermiso || tieneAccesoCompleto}
                          className={`p-1 rounded transition-colors ${tienePermiso && !tieneAccesoCompleto ? 'text-blue-600 hover:bg-blue-100 cursor-pointer' : 'text-gray-300 cursor-not-allowed'}`}
                          title={tienePermiso ? "Ver submódulos" : "Selecciona el módulo primero"}
                        >
                          <Icon icon={isExpanded ? "mdi:chevron-up" : "mdi:chevron-down"} width={18} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Submódulos expandibles */}
                  {isExpanded && tienePermiso && !tieneAccesoCompleto && subActivos.length > 0 && (
                    <div className="border-t border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/10 px-4 py-3 space-y-2">
                      {/* Seleccionar todos */}
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Submódulos de {modulo.nombre}:</span>
                        <button
                          type="button"
                          onClick={() => handleSelectAllSubModulos(modulo as IModulo)}
                          className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium"
                        >
                          {todosSubSel ? 'Deseleccionar todos' : 'Seleccionar todos'}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {subActivos.map((sub: any) => {
                          const isSubSelected = (formData.subModuloIds || []).includes(sub.id);
                          return (
                            <label
                              key={sub.id}
                              className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                                isSubSelected
                                  ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-200 dark:border-indigo-800/50'
                                  : 'bg-white dark:bg-[#0A0D14] border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-900'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSubSelected}
                                onChange={() => handleSubModuloToggle(sub.id)}
                                className="w-3.5 h-3.5 text-indigo-600 bg-gray-100 dark:bg-slate-900 border-gray-300 dark:border-slate-700 rounded focus:ring-indigo-500"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-800 dark:text-white">{sub.nombre}</p>
                                {sub.descripcion && <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{sub.descripcion}</p>}
                                <p className="text-[10px] font-mono text-gray-400 dark:text-gray-600">{sub.codigo}</p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          </fieldset>
        </div>

        {/* Error del servidor */}
        {serverError && (
          <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 rounded-xl text-sm text-red-700 dark:text-red-400">
            <Icon icon="mdi:alert-circle" width={18} className="flex-shrink-0" />
            {serverError}
          </div>
        )}

        {/* Botones */}
        <div className="flex justify-end gap-3">
          <Button type="button" color="black" outline onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button type="submit" color="secondary" disabled={loading || cuentaBloqueada}>
            {loading ? (
              <>
                <Icon icon="mdi:loading" width={20} height={20} className="animate-spin mr-2" />
                Guardando...
              </>
            ) : (
              <>
                <Icon icon={isEdit ? "mdi:content-save" : "mdi:account-plus"} width={20} height={20} className="mr-2" />
                {isEdit ? 'Actualizar' : 'Crear'} Usuario
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

const getModuleIcon = (moduleId: string): string => {
  const iconMap: Record<string, string> = {
    dashboard: 'mdi:view-dashboard',
    comprobantes: 'mdi:receipt',
    clientes: 'mdi:account-group',
    kardex: 'mdi:package-variant',
    reportes: 'mdi:chart-line',
    configuracion: 'mdi:cog',
    usuarios: 'mdi:account-multiple',
    caja: 'mdi:cash-register',
    pagos: 'mdi:credit-card-outline',
  };
  return iconMap[moduleId] || 'mdi:circle';
};

export default ModalUsuario;
