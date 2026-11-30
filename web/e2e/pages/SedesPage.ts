import { Locator, Page, expect } from '@playwright/test';

/**
 * Page Object de /sedes.
 * Estrategia de selectores (en orden de preferencia):
 *  1. Roles y nombres accesibles (getByRole) -> lo que percibe el usuario.
 *  2. Placeholder cuando el campo no tiene <label>.
 *  3. Atributos estables del dominio (href="/sedes/<slug>").
 * Se evitan clases CSS: el sitio usa CSS Modules con hash (ej. _main_503r9_1) que cambian
 * en cada build. No existen data-testid (ver informe: pedido al equipo de desarrollo).
 *
 * Estructura observada de cada card:  h3 "Provincia > Barrio"  /  h2 "Nombre de la sede"
 *                                      a[href="/sedes/<slug>"] > button "Ver Sede"
 */
export class SedesPage {
  readonly search: Locator;
  readonly province: Locator;
  readonly clearFilters: Locator;
  readonly verSedeButtons: Locator;
  readonly breadcrumbs: Locator;

  constructor(private readonly page: Page) {
    this.search = page.getByPlaceholder('Buscar por zona o sede...');
    this.province = page.locator('select').first(); // único <select>, sin label asociado
    this.clearFilters = page.getByRole('button', { name: 'Limpiar filtros' });
    this.verSedeButtons = page.getByRole('button', { name: 'Ver Sede' });
    this.breadcrumbs = page.getByRole('heading', { level: 3 }).filter({ hasText: ' > ' });
  }

  async goto() {
    await this.page.goto('/sedes');
    await expect(this.search).toBeVisible();
    await expect(this.verSedeButtons.first()).toBeVisible();
  }

  /** Cada cambio de filtro dispara GET .../v1/sedes; se espera esa respuesta en vez de sleeps. */
  private waitForSedesResponse() {
    return this.page.waitForResponse(
      (r) => r.url().includes('/v1/sedes') && r.request().method() === 'GET',
    );
  }

  async searchFor(term: string) {
    const response = this.waitForSedesResponse();
    await this.search.fill(term);
    return response;
  }

  async filterByProvince(name: string) {
    const response = this.waitForSedesResponse();
    await this.province.selectOption({ label: name });
    return response;
  }

  sedeLink(slug: string): Locator {
    return this.page.locator(`a[href="/sedes/${slug}"]`).getByRole('button', { name: 'Ver Sede' });
  }

  sedeTitle(name: string): Locator {
    return this.page.getByRole('heading', { level: 2, name, exact: true });
  }

  async uniqueBreadcrumbs(): Promise<string[]> {
    return [...new Set((await this.breadcrumbs.allInnerTexts()).map((t) => t.trim()))];
  }
}
