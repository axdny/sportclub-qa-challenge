import { test, expect, Locator, Page } from '@playwright/test';

/**
 * Flujo complementario: "Elegir plan" (sin completar la contratación).
 * Valida el toggle Mensual/Anual, precios y que ASOCIATE lleve al checkout correcto.
 * No se hace clic en ASOCIATE ni se entra al checkout: solo se valida el href.
 */
const PLANS = {
  Mensual: {
    'PLAN PLUS': { price: '90.000', unit: '/mes', checkout: /promocion-plan-plus-mensual/ },
    'PLAN FLEX': { price: '57.000', unit: '/mes', checkout: /promocion-flex-mensual/ },
    'PLAN TOTAL': { price: '105.000', unit: '/mes', checkout: /promocion-plan-total-mensual/ },
  },
  Anual: {
    'PLAN PLUS': { price: '1.080.000', unit: '/año', checkout: /promocion-plan-plus-anual/ },
    'PLAN FLEX': { price: '684.000', unit: '/año', checkout: /promocion-flex-anual/ },
    'PLAN TOTAL': { price: '1.260.000', unit: '/año', checkout: /promocion-plan-total-anual/ },
  },
} as const;

function planCard(page: Page, name: string): Locator {
  // Card = contenedor más chico que tenga el nombre del plan y un link ASOCIATE.
  return page
    .locator('div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .filter({ has: page.getByRole('link', { name: 'ASOCIATE', exact: true }) })
    .last();
}

test.describe('Web E2E - Planes', () => {
  for (const period of ['Mensual', 'Anual'] as const) {
    test(`SCENARIO 08: PLANES ${period.toUpperCase()} MUESTRAN PRECIO Y CHECKOUT CORRECTOS`, async ({
      page,
    }) => {
      // Los precios son datos productivos que pueden cambiar: se parametrizan arriba.
      test.info().annotations.push({ type: 'data', description: 'precios observados 30/11/2026' });

      await page.goto('/');
      const toggle = page.getByRole('button', { name: period, exact: true });
      await toggle.scrollIntoViewIfNeeded();
      await toggle.click();

      for (const [name, plan] of Object.entries(PLANS[period])) {
        const card = planCard(page, name);
        await expect(card).toContainText(period.toUpperCase());
        await expect(card).toContainText(plan.price);
        await expect(card).toContainText(plan.unit);

        const asociate = card.getByRole('link', { name: 'ASOCIATE', exact: true });
        await expect(asociate).toHaveAttribute('href', plan.checkout);
        await expect(asociate).toHaveAttribute('href', /^https:\/\/checkout\.sportclub\.com\.ar\//);
        await expect(asociate).toHaveAttribute('target', '_blank');
      }
    });
  }

  test('SCENARIO 09: EL PRECIO ANUAL ES 12 VECES EL MENSUAL', async ({ page }) => {
    await page.goto('/');
    const read = async (period: 'Mensual' | 'Anual', name: string) => {
      await page.getByRole('button', { name: period, exact: true }).click();
      const text = await planCard(page, name).innerText();
      const match = text.match(/\$\s*([\d.]+)/);
      return Number(match![1].replace(/\./g, ''));
    };
    for (const name of ['PLAN PLUS', 'PLAN FLEX', 'PLAN TOTAL']) {
      const monthly = await read('Mensual', name);
      const annual = await read('Anual', name);
      expect(annual, name).toBe(monthly * 12);
    }
  });
});
