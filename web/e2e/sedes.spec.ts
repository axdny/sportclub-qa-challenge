import { test, expect } from '@playwright/test';
import { SedesPage } from './pages/SedesPage';

/**
 * Flujo E2E elegido: "Encontrar mi sede".
 * Home -> Conocé las sedes -> buscar por zona -> abrir la sede -> ver dirección y horarios.
 * Por qué: es el flujo público de mayor valor para un no socio (decide si asociarse según
 * la cercanía), recorre 3 rutas, involucra una API (/v1/sedes) y no tiene efectos colaterales.
 * Rutas: /  ->  /sedes  ->  /sedes/50-palermo
 */
test.describe('Web E2E - Búsqueda de sedes', () => {
  test('SCENARIO 01: NO SOCIO ENCUENTRA UNA SEDE POR ZONA Y VE SU DETALLE @smoke', async ({
    page,
  }) => {
    const sedes = new SedesPage(page);

    await test.step('Home: navegar a "Conocé las sedes"', async () => {
      await page.goto('/');
      await expect(page).toHaveTitle('SportClub');
      const nav = page.getByRole('button', { name: 'Conocé las sedes' }).first();
      // En mobile el menú puede estar colapsado; si no es visible se navega por la URL pública.
      if (await nav.isVisible()) {
        await nav.click();
      } else {
        await page.goto('/sedes');
      }
      await expect(page).toHaveURL(/\/sedes\/?$/);
      await expect(sedes.verSedeButtons.first()).toBeVisible();
    });

    await test.step('Buscar "palermo" y validar resultados', async () => {
      const response = await sedes.searchFor('palermo');
      expect(response.status()).toBe(200);

      await expect(sedes.sedeTitle('SportClub Palermo')).toBeVisible();
      expect(await sedes.verSedeButtons.count()).toBeGreaterThan(0);
    });

    await test.step('Abrir la sede y validar el detalle', async () => {
      await sedes.sedeLink('50-palermo').click();

      await expect(page).toHaveURL(/\/sedes\/50-palermo\/?$/);
      await expect(page).toHaveTitle('SportClub Palermo');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(/sportclub palermo/i);
      await expect(page.getByRole('heading', { name: /Cabrera 4848/ })).toBeVisible();
      await expect(page.getByText(/Lunes a viernes:/i).first()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Actividades' })).toBeVisible();
      await expect(page.getByText('undefined')).toHaveCount(0);
    });
  });

  test('SCENARIO 02: FILTRO POR PROVINCIA MUESTRA SOLO SEDES DE ESA PROVINCIA', async ({ page }) => {
    const sedes = new SedesPage(page);
    await sedes.goto();

    await sedes.filterByProvince('Mendoza');

    await expect(sedes.breadcrumbs.first()).toContainText('Mendoza >');
    const crumbs = await sedes.uniqueBreadcrumbs();
    expect(crumbs.length).toBeGreaterThan(0);
    for (const crumb of crumbs) expect(crumb).toMatch(/^Mendoza > /);
  });

  test('SCENARIO 03: BÚSQUEDA INSENSIBLE A MAYÚSCULAS Y ACENTOS', async ({ page }) => {
    const sedes = new SedesPage(page);
    await sedes.goto();

    await sedes.searchFor('hipico');
    await expect(sedes.sedeLink('hipico-aleman')).toBeVisible();

    await sedes.searchFor('HÍPICO');
    await expect(sedes.sedeLink('hipico-aleman')).toBeVisible();
  });

  test('SCENARIO 04: LIMPIAR FILTROS RESTABLECE LA BÚSQUEDA', async ({ page }) => {
    // Observado en la ejecución: "Limpiar filtros" solo aparece cuando la búsqueda no
    // tiene resultados. Con resultados no se muestra (ver OBS-WEB-03 en docs/bugs.md).
    const sedes = new SedesPage(page);
    await sedes.goto();
    const initial = await sedes.verSedeButtons.count();

    await sedes.searchFor('hipico');
    await expect(sedes.verSedeButtons).not.toHaveCount(initial);
    await expect(sedes.clearFilters).toBeHidden();

    await sedes.searchFor('zzzxxyy');
    await expect(sedes.verSedeButtons).toHaveCount(0);
    await sedes.clearFilters.click();
    await expect(sedes.search).toHaveValue('');
    await expect(sedes.verSedeButtons).toHaveCount(initial);
  });

  test('SCENARIO 05: BÚSQUEDA SIN RESULTADOS DEBERÍA MOSTRAR UN MENSAJE (BUG-WEB-01)', async ({
    page,
  }) => {
    test.info().annotations.push({
      type: 'issue',
      description: 'BUG-WEB-01: sin resultados queda el skeleton de carga sin mensaje',
    });
    test.fail();

    const sedes = new SedesPage(page);
    await sedes.goto();
    await sedes.searchFor('zzzxxyy');

    await expect(sedes.verSedeButtons).toHaveCount(0);
    await expect(page.getByText(/no (se )?encontr|sin resultados|no hay sedes/i)).toBeVisible({
      timeout: 5_000,
    });
  });

  test('SCENARIO 06: SEDE INEXISTENTE DEBERÍA REDIRIGIR A 404 (BUG-WEB-02)', async ({ page }) => {
    test.info().annotations.push({
      type: 'issue',
      description: 'BUG-WEB-02: /sedes/<slug inexistente> muestra plantilla vacía con "undefined"',
    });
    test.fail();

    await page.goto('/sedes/sede-inexistente-qa');
    await expect(page).toHaveURL(/\/404$/, { timeout: 8_000 });
  });

  test('SCENARIO 07: RUTA INEXISTENTE REDIRIGE A LA PÁGINA 404', async ({ page }) => {
    await page.goto('/pagina-que-no-existe');
    await expect(page).toHaveURL(/\/404$/);
    await expect(page.getByText('Tu página no fue encontrada')).toBeVisible();
    await page.getByText('Volver a SportClub').click();
    await expect(page).toHaveTitle('SportClub');
  });
});
