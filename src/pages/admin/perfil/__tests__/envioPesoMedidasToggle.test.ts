/**
 * Perfil → Ventas y caja → "Peso y medidas en los envíos"
 * (Empresa.envioPesoMedidas). El interruptor va junto a "Preventas en notas de
 * pedido" y se guarda con el mismo handler. La página entera es muy pesada
 * para montarla, así que el guardián lee el archivo (como
 * perfilSinComponentesAnidados).
 */
import * as fs from 'fs';
import * as path from 'path';

const fuente = fs.readFileSync(path.join(__dirname, '..', 'Index.tsx'), 'utf-8');
const viewModel = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', '..', 'features', 'admin', 'perfil', 'usePerfilViewModel.ts'),
    'utf-8',
);

describe('Perfil · interruptor "Peso y medidas en los envíos"', () => {
    it('está, con su texto de ayuda, justo después del de preventas', () => {
        const preventas = fuente.indexOf('data-testid="flag-preventa-en-pedidos"');
        const envio = fuente.indexOf('data-testid="flag-envio-peso-medidas"');
        expect(preventas).toBeGreaterThan(-1);
        expect(envio).toBeGreaterThan(preventas);
        // Ningún otro interruptor en medio.
        expect(fuente.slice(preventas + 10, envio)).not.toContain('data-testid="flag-');
        expect(fuente).toContain('Peso y medidas en los envíos');
        expect(fuente).toContain('Los productos guardan peso y medidas, y al coordinar un envío se completan solos');
    });

    it('lee y guarda Empresa.envioPesoMedidas con el handler de los flags de control', () => {
        expect(fuente).toContain('checked={Boolean((perfil.empresa as any).envioPesoMedidas)}');
        expect(fuente).toContain("vm.handleControlFlagToggle('envioPesoMedidas', e.target.checked)");
        expect(viewModel).toMatch(/flag: [^\n]*'envioPesoMedidas'/);
    });
});
