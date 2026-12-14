/**
 * "Agencias propias" (opción de la empresa, PUNTO FERRETERO 08-12): con la
 * opción, la tarjeta de otra agencia ofrece las agencias del administrador y
 * pide dirección, distrito, provincia, referencia y flete. Sin ella, nada cambia.
 */
import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@iconify/react', () => ({ Icon: () => null }));
const agencias = [{ id: 1, nombre: 'Marvisur Arequipa', direccion: 'Av. Parra 120', distrito: 'Cercado', provincia: 'Arequipa', referencia: 'frente al terminal', costoFlete: 18 }];
jest.mock('@/utils/fetch', () => ({
    get: (url: string) => Promise.resolve(url.includes('agencias-propias') ? { success: true, data: agencias } : { success: true, data: [] }),
}));
let empresa: any = {};
jest.mock('@/zustand/auth', () => ({ useAuthStore: () => ({ auth: { empresa } }) }));

import OtraAgenciaCard from '../OtraAgenciaCard';
import { olvidarAgenciasPropias } from '../agenciasPropias';

const Field = ({ label, children }: any) => <label>{label}{children}</label>;
let ultimo: any = null;
function Harness({ inicial = {} }: { inicial?: any }) {
    const [envio, setEnvio] = useState<any>({ agenciaTransporte: '', claveEnvio: '', ...inicial });
    ultimo = envio;
    return (
        <OtraAgenciaCard
            agenciaTransporte={envio.agenciaTransporte}
            claveEnvio={envio.claveEnvio}
            envio={envio}
            onChange={(campo, valor) => setEnvio((e: any) => ({ ...e, [campo]: valor }))}
            inputClass="x"
            Field={Field}
        />
    );
}

beforeEach(() => { olvidarAgenciasPropias(); });

it('sin la opción: ni agencias propias ni campos nuevos', async () => {
    empresa = {};
    render(<Harness />);
    await waitFor(() => expect(screen.getByTestId('otra-agencia')).toBeInTheDocument());
    expect(screen.queryByTestId('agencia-propia-opcion')).toBeNull();
    expect(screen.queryByTestId('envio-provincia')).toBeNull();
    expect(screen.queryByTestId('envio-costo-flete')).toBeNull();
});

it('con la opción: elige la agencia y completa solo lo vacío', async () => {
    empresa = { agenciasPropiasActivo: true };
    render(<Harness inicial={{ referencia: 'tienda azul' }} />);
    fireEvent.click(await screen.findByTestId('agencia-propia-opcion'));
    expect(ultimo.agenciaTransporte).toBe('Marvisur Arequipa');
    expect(ultimo.direccionDestino).toBe('Av. Parra 120');
    expect(ultimo.provincia).toBe('Arequipa');
    expect(ultimo.costoCourier).toBe('18');
    // Lo que ya había escrito la vendedora se respeta.
    expect(ultimo.referencia).toBe('tienda azul');
    fireEvent.change(screen.getByTestId('envio-distrito'), { target: { value: 'Yanahuara' } });
    expect(ultimo.distrito).toBe('Yanahuara');
});
