/**
 * Cupón en el checkout: hook (useCuponCheckout) + UI compartida en el modal de
 * confirmación que usan todas las plantillas y en el resumen del checkout.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import ConfirmOrderModal from '../ConfirmOrderModal'
import ModaConfirmOrderModal from '../ModaConfirmOrderModal'
import { CuponTiendaContext, CuponTiendaSeccion, LineaCuponResumen } from '../CuponTienda'
import { useCuponCheckout, type ValidarCuponFn } from '@/features/tiendaCupon/useCuponCheckout'
import { totalesConCupon } from '@/features/tiendaCupon/cuponTienda'

const respuesta = (data: Record<string, unknown>) => ({ code: 1, data })
const VALIDO = respuesta({ valido: true, codigo: 'BIENVENIDA', tipo: 'PORCENTAJE', descuento: 10, subtotalElegible: 100, envioGratis: false })

function Checkout({ validar, carritoInicial = [{ productoId: 1, cantidad: 2 }], tipoEntrega = 'RECOJO' as 'RECOJO' | 'ENVIO', Modal = ConfirmOrderModal }: any) {
    const [carrito, setCarrito] = useState(carritoInicial)
    const [entrega, setEntrega] = useState(tipoEntrega)
    const cupon = useCuponCheckout({ carrito, tipoEntrega: entrega, celular: '999888777', validar, esperaRevalidar: 0 })
    const { total } = totalesConCupon(100, 10, cupon.cupon)
    return (
        <CuponTiendaContext.Provider value={cupon}>
            <LineaCuponResumen />
            <Modal isOpen onClose={() => {}} onConfirm={() => {}} total={total} />
            <button onClick={() => setCarrito([{ productoId: 1, cantidad: 3 }])}>más</button>
            <button onClick={() => setEntrega('RECOJO')}>recojo</button>
            <button onClick={() => cupon.manejarErrorPedido({ response: { status: 400, data: { error: 'CuponNoValido', message: 'Este cupón ya se agotó' } } })}>pedido-falla</button>
        </CuponTiendaContext.Provider>
    )
}

const abrirYAplicar = async (codigo: string) => {
    fireEvent.click(screen.getByText('¿Tienes un cupón de descuento?'))
    fireEvent.change(screen.getByPlaceholderText('Ingresa tu código'), { target: { value: codigo } })
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
}

describe('cupón en el modal de confirmación', () => {
    it('sin proveedor (fuera del checkout) no aparece', () => {
        render(<ConfirmOrderModal isOpen onClose={() => {}} onConfirm={() => {}} total={50} />)
        expect(screen.queryByText('¿Tienes un cupón de descuento?')).toBeNull()
    })

    it('válido: manda el código normalizado y los items, muestra el ahorro y el total baja', async () => {
        const validar = jest.fn<ReturnType<ValidarCuponFn>, Parameters<ValidarCuponFn>>().mockResolvedValue(VALIDO)
        render(<Checkout validar={validar} />)
        expect(screen.getByText('S/ 110.00')).toBeInTheDocument()
        await abrirYAplicar(' bienvenida ')
        await screen.findByTestId('cupon-aplicado')
        expect(validar).toHaveBeenCalledWith({ codigo: 'BIENVENIDA', items: [{ productoId: 1, cantidad: 2 }], celular: '999888777', tipoEntrega: 'RECOJO' })
        expect(screen.getByText('Cupón BIENVENIDA', { selector: 'p' })).toBeInTheDocument()
        expect(screen.getByTestId('linea-cupon')).toHaveTextContent('Cupón BIENVENIDA−S/ 10.00')
        expect(screen.getByText('S/ 100.00')).toBeInTheDocument()
    })

    it('inválido: muestra el motivo y no descuenta', async () => {
        const validar = jest.fn().mockResolvedValue(respuesta({ valido: false, motivo: 'Cupón no válido', descuento: 0 }))
        render(<Checkout validar={validar} />)
        await abrirYAplicar('NOEXISTE')
        expect(await screen.findByRole('alert')).toHaveTextContent('Cupón no válido')
        expect(screen.queryByTestId('linea-cupon')).toBeNull()
        expect(screen.getByText('S/ 110.00')).toBeInTheDocument()
    })

    it('mínimo no alcanzado: el motivo dice cuánto falta', async () => {
        const validar = jest.fn().mockResolvedValue(respuesta({ valido: false, motivo: 'Este cupón requiere una compra mínima de S/ 150.00' }))
        render(<Checkout validar={validar} />)
        await abrirYAplicar('VERANO')
        expect(await screen.findByRole('alert')).toHaveTextContent('compra mínima de S/ 150.00')
    })

    it('vacío: no consulta al servidor', async () => {
        const validar = jest.fn()
        render(<Checkout validar={validar} />)
        fireEvent.click(screen.getByText('¿Tienes un cupón de descuento?'))
        expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled()
        expect(validar).not.toHaveBeenCalled()
    })

    it('quitar: vuelve al total sin cupón', async () => {
        render(<Checkout validar={jest.fn().mockResolvedValue(VALIDO)} />)
        await abrirYAplicar('BIENVENIDA')
        await screen.findByTestId('cupon-aplicado')
        fireEvent.click(screen.getByRole('button', { name: 'Quitar' }))
        expect(screen.queryByTestId('cupon-aplicado')).toBeNull()
        expect(screen.getByText('S/ 110.00')).toBeInTheDocument()
    })

    it('envío gratis: el envío sale del total', async () => {
        const validar = jest.fn().mockResolvedValue(respuesta({ valido: true, codigo: 'ENVIOGRATIS', tipo: 'ENVIO_GRATIS', descuento: 0, subtotalElegible: 100, envioGratis: true }))
        render(<Checkout validar={validar} tipoEntrega="ENVIO" />)
        await abrirYAplicar('enviogratis')
        await screen.findByTestId('cupon-aplicado')
        expect(screen.getByTestId('linea-cupon')).toHaveTextContent('Envío gratis')
        expect(screen.getByText('S/ 100.00')).toBeInTheDocument()
    })

    it('si cambia el carrito se revalida con las cantidades nuevas', async () => {
        const validar = jest.fn()
            .mockResolvedValueOnce(VALIDO)
            .mockResolvedValueOnce(respuesta({ valido: true, codigo: 'BIENVENIDA', tipo: 'PORCENTAJE', descuento: 15, subtotalElegible: 150, envioGratis: false }))
        render(<Checkout validar={validar} />)
        await abrirYAplicar('BIENVENIDA')
        await screen.findByTestId('cupon-aplicado')
        fireEvent.click(screen.getByText('más'))
        await waitFor(() => expect(screen.getByTestId('linea-cupon')).toHaveTextContent('−S/ 15.00'))
        expect(validar).toHaveBeenLastCalledWith(expect.objectContaining({ items: [{ productoId: 1, cantidad: 3 }] }))
    })

    it('envío gratis y el cliente cambia a recojo: se quita con el motivo', async () => {
        const validar = jest.fn()
            .mockResolvedValueOnce(respuesta({ valido: true, codigo: 'ENVIOGRATIS', tipo: 'ENVIO_GRATIS', descuento: 0, envioGratis: true }))
            .mockResolvedValueOnce(respuesta({ valido: false, motivo: 'El cupón de envío gratis solo aplica a pedidos con delivery' }))
        render(<Checkout validar={validar} tipoEntrega="ENVIO" />)
        await abrirYAplicar('ENVIOGRATIS')
        await screen.findByTestId('cupon-aplicado')
        fireEvent.click(screen.getByText('recojo'))
        expect(await screen.findByRole('alert')).toHaveTextContent('solo aplica a pedidos con delivery')
        expect(screen.queryByTestId('cupon-aplicado')).toBeNull()
    })

    it('el pedido falla por el cupón: se quita y se avisa junto al campo', async () => {
        render(<Checkout validar={jest.fn().mockResolvedValue(VALIDO)} />)
        await abrirYAplicar('BIENVENIDA')
        await screen.findByTestId('cupon-aplicado')
        act(() => { fireEvent.click(screen.getByText('pedido-falla')) })
        expect(screen.queryByTestId('cupon-aplicado')).toBeNull()
        expect(screen.getByRole('alert')).toHaveTextContent('Este cupón ya se agotó')
        expect(screen.getByText('S/ 110.00')).toBeInTheDocument()
    })

    it('error de red: mensaje de reintento', async () => {
        render(<Checkout validar={jest.fn().mockRejectedValue(new Error('Network Error'))} />)
        await abrirYAplicar('BIENVENIDA')
        expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos validar el cupón')
    })

    it('mientras valida no se puede volver a enviar (una sola consulta)', async () => {
        let resolver: (v: unknown) => void = () => {}
        const validar = jest.fn().mockImplementationOnce(() => new Promise((r) => { resolver = r }))
        render(<Checkout validar={validar} />)
        await abrirYAplicar('BIENVENIDA')
        fireEvent.submit(screen.getByPlaceholderText('Ingresa tu código').closest('form')!)
        expect(validar).toHaveBeenCalledTimes(1)
        await act(async () => { resolver(VALIDO) })
        await screen.findByTestId('cupon-aplicado')
    })

    it('una revalidación que llega tarde no revive un cupón que el cliente quitó', async () => {
        let resolverTarde: (v: unknown) => void = () => {}
        const validar = jest.fn()
            .mockResolvedValueOnce(VALIDO)
            .mockImplementationOnce(() => new Promise((r) => { resolverTarde = r }))
        render(<Checkout validar={validar} />)
        await abrirYAplicar('BIENVENIDA')
        await screen.findByTestId('cupon-aplicado')
        fireEvent.click(screen.getByText('más'))
        await waitFor(() => expect(validar).toHaveBeenCalledTimes(2))
        fireEvent.click(screen.getByRole('button', { name: 'Quitar' }))
        await act(async () => { resolverTarde(VALIDO) })
        expect(screen.queryByTestId('cupon-aplicado')).toBeNull()
    })

    it('también aparece en el modal de la plantilla Moda', async () => {
        render(<Checkout validar={jest.fn().mockResolvedValue(VALIDO)} Modal={ModaConfirmOrderModal} />)
        await abrirYAplicar('BIENVENIDA')
        await screen.findByTestId('cupon-aplicado')
    })

    it('en el resumen del checkout el campo está abierto de entrada', () => {
        function Resumen() {
            const cupon = useCuponCheckout({ carrito: [{ productoId: 1, cantidad: 1 }], tipoEntrega: 'RECOJO', validar: jest.fn() })
            return <CuponTiendaContext.Provider value={cupon}><CuponTiendaSeccion variante="resumen" /></CuponTiendaContext.Provider>
        }
        render(<Resumen />)
        expect(screen.getByPlaceholderText('Ingresa tu código')).toBeInTheDocument()
    })
})
