export default {
    preset: 'ts-jest',
    testEnvironment: 'jsdom',
    setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
    moduleNameMapper: {
        '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
        '\\.(jpg|jpeg|png|gif|webp|svg)$': '<rootDir>/__mocks__/fileMock.js',
        '^@/(.*)$': '<rootDir>/src/$1',
        // Varios componentes (Select, Datatable…) importan el ícono por su ruta
        // ESM `dist/iconify.js`, que Jest no transforma: se resuelve a la build
        // CommonJS del mismo paquete (la que ya carga `@iconify/react`), así un
        // `jest.mock('@iconify/react')` también la cubre.
        '^@iconify/react/dist/iconify\\.js$': '<rootDir>/node_modules/@iconify/react/dist/iconify.cjs',
    },
    transform: {
        // ts-jest envuelto para que entienda `import.meta.env` de Vite.
        '^.+\\.tsx?$': '<rootDir>/jest/viteEnvTransformer.cjs',
    },
};
