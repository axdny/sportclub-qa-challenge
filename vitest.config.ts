import { defineConfig } from 'vitest/config';

// Dos proyectos para separar claramente niveles de prueba:
//  - unit: una sola función/componente, sin dependencias reales (todo lo externo se reemplaza).
//  - integration: dos o más componentes reales colaborando; solo se simula el borde (red).
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['web/tests/unit/**/*.test.ts', 'mobile/tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'integration',
          include: [
            'web/tests/integration/**/*.test.ts',
            'mobile/tests/integration/**/*.test.ts',
          ],
          environment: 'node',
        },
      },
    ],
  },
});
