import {
    cambiosParaEditar, camposParaCrear, formatoDia, formularioDe, hoyLima, paramsDeFiltros, problemaDelFormulario, totalPaginas,
    FILTROS_INICIALES, type FormularioGuia, type GuiaRecibida,
} from '../guiasRecibidasModelo'

const base: FormularioGuia = {
    cliente: { tipo: 'REGISTRADO', id: 5, nombre: 'JUAN PEREZ', nroDoc: '44556677' },
    numero: 'T001-9',
    fecha: '2026-11-30',
    equipo: 'Laptop',
    nota: '',
}

describe('hoyLima', () => {
    it('a las 9 p. m. de Lima sigue siendo el mismo día (en UTC ya es mañana)', () => {
        expect(hoyLima(new Date('2026-12-03T02:30:00.000Z'))).toBe('2026-12-02')
    })
})

describe('formatoDia', () => {
    it('no corre la fecha un día por la zona horaria', () => {
        expect(formatoDia('2026-11-30T00:00:00.000Z')).toBe('30/11/2026')
    })
    it('sin fecha muestra un guion', () => {
        expect(formatoDia(null)).toBe('—')
    })
})

describe('problemaDelFormulario', () => {
    it('listo con cliente y una foto', () => {
        expect(problemaDelFormulario(base, 1, { hoy: '2026-12-02' })).toBeNull()
    })
    it('pide el cliente primero', () => {
        expect(problemaDelFormulario({ ...base, cliente: null }, 1)).toMatch(/cliente/)
        expect(problemaDelFormulario({ ...base, cliente: { tipo: 'ESCRITO', nombre: '  ' } }, 1)).toMatch(/cliente/)
    })
    it('al registrar exige foto; al editar no', () => {
        expect(problemaDelFormulario(base, 0, { hoy: '2026-12-02' })).toMatch(/foto/)
        expect(problemaDelFormulario(base, 0, { exigirFotos: false, hoy: '2026-12-02' })).toBeNull()
    })
    it('no más de 6 fotos', () => {
        expect(problemaDelFormulario(base, 7, { hoy: '2026-12-02' })).toMatch(/hasta 6/)
    })
    it('no acepta una fecha posterior a hoy', () => {
        expect(problemaDelFormulario({ ...base, fecha: '2026-12-03' }, 1, { hoy: '2026-12-02' })).toMatch(/posterior/)
        expect(problemaDelFormulario({ ...base, fecha: '' }, 1, { hoy: '2026-12-02' })).toMatch(/fecha/)
    })
})

describe('camposParaCrear', () => {
    it('cliente registrado va por id; vacíos no se mandan', () => {
        expect(camposParaCrear(base)).toEqual({ fecha: '2026-11-30', clienteId: '5', numero: 'T001-9', equipo: 'Laptop' })
    })
    it('cliente escrito va por nombre', () => {
        expect(camposParaCrear({ ...base, cliente: { tipo: 'ESCRITO', nombre: ' Carlos ' }, numero: '', equipo: '' }))
            .toEqual({ fecha: '2026-11-30', clienteNombre: 'Carlos' })
    })
})

describe('cambiosParaEditar', () => {
    it('sin cambios no manda nada', () => {
        expect(cambiosParaEditar(base, { ...base, numero: ' T001-9 ' })).toEqual({})
    })
    it('vaciar un campo lo manda en null', () => {
        expect(cambiosParaEditar(base, { ...base, equipo: '' })).toEqual({ equipo: null })
    })
    it('pasar a un cliente escrito borra el registrado', () => {
        expect(cambiosParaEditar(base, { ...base, cliente: { tipo: 'ESCRITO', nombre: 'Ana' } }))
            .toEqual({ clienteId: null, clienteNombre: 'Ana' })
    })
    it('cambiar de cliente registrado manda el id nuevo', () => {
        expect(cambiosParaEditar(base, { ...base, cliente: { tipo: 'REGISTRADO', id: 9, nombre: 'X', nroDoc: null } }))
            .toEqual({ clienteId: 9 })
    })
})

describe('formularioDe', () => {
    it('arma el formulario desde la guía, con la fecha sin hora', () => {
        const g = {
            id: 1, numero: null, fecha: '2026-11-30T00:00:00.000Z', clienteId: null, clienteNombre: 'Carlos', cliente: null,
            equipo: null, nota: 'x', usuarioNombre: null, creadoEn: '', anuladaEn: null, anuladaPor: null, motivoAnulacion: null, fotos: [],
        } as GuiaRecibida
        expect(formularioDe(g)).toEqual({ cliente: { tipo: 'ESCRITO', nombre: 'Carlos' }, numero: '', fecha: '2026-11-30', equipo: '', nota: 'x' })
    })
})

describe('paramsDeFiltros y totalPaginas', () => {
    it('por defecto no manda estado ni filtros vacíos', () => {
        expect(paramsDeFiltros(FILTROS_INICIALES)).toEqual({ page: 1, limit: 20 })
    })
    it('manda lo que hay', () => {
        expect(paramsDeFiltros({ q: ' t001 ', desde: '2026-11-01', hasta: '', estado: 'ANULADAS', page: 2 }))
            .toEqual({ page: 2, limit: 20, q: 't001', desde: '2026-11-01', estado: 'ANULADAS' })
    })
    it('al menos una página', () => {
        expect(totalPaginas(0)).toBe(1)
        expect(totalPaginas(41)).toBe(3)
    })
})
