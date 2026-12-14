/**
 * Gerni (04-12): INDRIVER agrupa a Pepe y Juan. Al coordinar el envío se elige
 * quién lo lleva y la lista lo muestra.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import PersonaRepartidorSelect from '../PersonaRepartidorSelect';
import { quienLlevaEnLista } from '../filtrosDespacho';

describe('persona del repartidor', () => {
    it('la lista muestra "INDRIVER · Pepe" con el color del repartidor', () => {
        expect(quienLlevaEnLista({ estadoDespacho: 'EN_CAMINO', repartidorId: 4, repartidor: 'INDRIVER', repartidorColor: '#16a34a', repartidorPersona: 'Pepe', courier: 'PROPIOS' }))
            .toEqual({ texto: 'INDRIVER · Pepe', color: '#16a34a' });
        expect(quienLlevaEnLista({ estadoDespacho: 'EN_CAMINO', repartidorId: 4, repartidor: 'INDRIVER', repartidorColor: '#16a34a', repartidorPersona: null, courier: 'PROPIOS' })?.texto)
            .toBe('INDRIVER');
    });

    it('sin personas cargadas no aparece el selector', () => {
        const { container } = render(<PersonaRepartidorSelect personas={[]} value="" onChange={() => {}} className="" />);
        expect(container).toBeEmptyDOMElement();
    });

    it('elige entre las personas del repartidor', () => {
        const onChange = jest.fn();
        render(<PersonaRepartidorSelect personas={['Pepe', 'Juan']} value="" onChange={onChange} className="" />);
        fireEvent.change(screen.getByLabelText('Quién lo lleva'), { target: { value: 'Juan' } });
        expect(onChange).toHaveBeenCalledWith('Juan');
    });

    it('una persona que ya no está en la lista se sigue viendo en el despacho', () => {
        render(<PersonaRepartidorSelect personas={['Juan']} value="Pepe" onChange={() => {}} className="" />);
        expect((screen.getByLabelText('Quién lo lleva') as HTMLSelectElement).value).toBe('Pepe');
    });
});
