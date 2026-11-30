import { test, expect } from '@playwright/test';
import { bearer, login } from '../helpers/auth';

interface Product {
  id: number;
  title: string;
  price: number;
  category: string;
  rating: number;
  stock: number;
}

interface ProductList {
  products: Product[];
  total: number;
  skip: number;
  limit: number;
}

/**
 * Bloque B - Products (DummyJSON)
 * Nota: DummyJSON simula las escrituras (POST/PUT/PATCH/DELETE): responde como si
 * hubiera persistido, pero el recurso no cambia. Se valida y se documenta.
 */
test.describe('Bloque B - Products', () => {
  test('SCENARIO 11: LISTADO DE PRODUCTOS CON ESTRUCTURA Y PAGINACIÓN POR DEFECTO @smoke', async ({
    request,
  }) => {
    const response = await request.get('/products');

    expect(response.status()).toBe(200);
    const body = (await response.json()) as ProductList;
    expect(body).toEqual(
      expect.objectContaining({
        products: expect.any(Array),
        total: expect.any(Number),
        skip: 0,
        limit: 30,
      }),
    );
    expect(body.products).toHaveLength(30);
    for (const p of body.products) {
      expect(p).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          title: expect.any(String),
          price: expect.any(Number),
          category: expect.any(String),
        }),
      );
      expect(p.price).toBeGreaterThan(0);
      expect(p.rating).toBeGreaterThanOrEqual(0);
      expect(p.rating).toBeLessThanOrEqual(5);
    }
  });

  test('SCENARIO 12: DETALLE COINCIDE CON EL ÍTEM DEL LISTADO', async ({ request }) => {
    const list = (await (await request.get('/products?limit=1&skip=4')).json()) as ProductList;
    const fromList = list.products[0];

    const detail = await request.get(`/products/${fromList.id}`);
    expect(detail.status()).toBe(200);
    expect(await detail.json()).toMatchObject({
      id: fromList.id,
      title: fromList.title,
      price: fromList.price,
      category: fromList.category,
    });
  });

  test('SCENARIO 13: PAGINACIÓN CON LIMIT, SKIP Y SELECT', async ({ request }) => {
    const response = await request.get('/products', {
      params: { limit: 5, skip: 10, select: 'title,price' },
    });
    expect(response.status()).toBe(200);
    const body = (await response.json()) as ProductList;

    expect(body.skip).toBe(10);
    expect(body.limit).toBe(5);
    expect(body.products.map((p) => p.id)).toEqual([11, 12, 13, 14, 15]);
    // select limita los campos devueltos (id siempre viene).
    for (const p of body.products) {
      expect(Object.keys(p).sort()).toEqual(['id', 'price', 'title']);
    }

    // Las páginas consecutivas no se superponen.
    const next = (await (
      await request.get('/products', { params: { limit: 5, skip: 15, select: 'title' } })
    ).json()) as ProductList;
    expect(next.products.map((p) => p.id)).toEqual([16, 17, 18, 19, 20]);
  });

  test('SCENARIO 14: BÚSQUEDA POR TEXTO DEVUELVE SOLO COINCIDENCIAS', async ({ request }) => {
    const response = await request.get('/products/search', { params: { q: 'phone' } });
    expect(response.status()).toBe(200);
    const body = (await response.json()) as ProductList & {
      products: (Product & { description: string })[];
    };

    expect(body.total).toBeGreaterThan(0);
    for (const p of body.products) {
      expect(`${p.title} ${p.description}`.toLowerCase()).toContain('phone');
    }
  });

  test('SCENARIO 15: ORDENAMIENTO POR PRECIO ASCENDENTE Y DESCENDENTE', async ({ request }) => {
    for (const order of ['asc', 'desc'] as const) {
      const body = (await (
        await request.get('/products', {
          params: { sortBy: 'price', order, limit: 20, select: 'price' },
        })
      ).json()) as ProductList;
      const prices = body.products.map((p) => p.price);
      const sorted = [...prices].sort((a, b) => (order === 'asc' ? a - b : b - a));
      expect(prices, `orden ${order}`).toEqual(sorted);
    }
  });

  test('SCENARIO 16: FILTRO POR CATEGORÍA (CATEGORÍA OBTENIDA DE /CATEGORIES)', async ({
    request,
  }) => {
    const categories = (await (await request.get('/products/categories')).json()) as {
      slug: string;
      url: string;
    }[];
    expect(categories.length).toBeGreaterThan(0);
    const { slug } = categories.find((c) => c.slug === 'smartphones') ?? categories[0];

    const body = (await (
      await request.get(`/products/category/${slug}`)
    ).json()) as ProductList;
    expect(body.total).toBeGreaterThan(0);
    expect(body.products.every((p) => p.category === slug)).toBe(true);
  });

  test('SCENARIO 17: ALTA DE PRODUCTO (SIMULADA) DEVUELVE 201 Y EL RECURSO CREADO', async ({
    request,
  }) => {
    const newProduct = { title: 'QA Challenge Product', price: 123.45, category: 'sports-accessories' };
    const total = ((await (await request.get('/products?limit=1')).json()) as ProductList).total;

    const response = await request.post('/products/add', { data: newProduct });

    expect(response.status()).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject(newProduct);
    // DummyJSON asigna el id siguiente al total, pero no persiste el recurso.
    expect(created.id).toBe(total + 1);
    const lookup = await request.get(`/products/${created.id}`);
    expect(lookup.status(), 'el producto creado no persiste (comportamiento simulado)').toBe(404);
  });

  test('SCENARIO 18: MODIFICACIÓN (PUT) DEVUELVE EL PRODUCTO ACTUALIZADO SIN PERSISTIR', async ({
    request,
  }) => {
    const original = await (await request.get('/products/1?select=title,price')).json();

    const response = await request.put('/products/1', { data: { title: 'Updated by QA' } });
    expect(response.status()).toBe(200);
    const updated = await response.json();
    expect(updated.id).toBe(1);
    expect(updated.title).toBe('Updated by QA');
    expect(updated.price).toBe(original.price); // los campos no enviados se mantienen

    const after = await (await request.get('/products/1?select=title,price')).json();
    expect(after.title).toBe(original.title);
  });

  test('SCENARIO 19: BAJA (DELETE) MARCA ISDELETED Y DELETEDON', async ({ request }) => {
    const response = await request.delete('/products/1');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ id: 1, isDeleted: true });
    expect(new Date(body.deletedOn).toString()).not.toBe('Invalid Date');
  });

  test('SCENARIO 20: PRODUCTO INEXISTENTE DEVUELVE 404 EN GET, PUT Y DELETE', async ({
    request,
  }) => {
    const id = 999_999;
    const expected = { message: `Product with id '${id}' not found` };

    const get = await request.get(`/products/${id}`);
    const put = await request.put(`/products/${id}`, { data: { title: 'x' } });
    const del = await request.delete(`/products/${id}`);

    for (const r of [get, put, del]) {
      expect(r.status()).toBe(404);
      expect(await r.json()).toEqual(expected);
    }
  });

  test('SCENARIO 21: PARÁMETROS INVÁLIDOS DE PAGINACIÓN Y ORDEN DEVUELVEN 400', async ({
    request,
  }) => {
    const badLimit = await request.get('/products', { params: { limit: -1 } });
    expect(badLimit.status()).toBe(400);
    expect((await badLimit.json()).message).toMatch(/limit/i);

    const badOrder = await request.get('/products', { params: { sortBy: 'price', order: 'xyz' } });
    expect(badOrder.status()).toBe(400);
    expect((await badOrder.json()).message).toMatch(/order/i);
  });

  test('SCENARIO 22: BÚSQUEDA SIN RESULTADOS DEVUELVE LISTA VACÍA', async ({ request }) => {
    const response = await request.get('/products/search', { params: { q: 'zzqqxxnotfound' } });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ products: [], total: 0, skip: 0, limit: 0 });
  });

  test('SCENARIO 23: /AUTH/PRODUCTS REQUIERE TOKEN', async ({ request }) => {
    const anonymous = await request.get('/auth/products?limit=1');
    expect(anonymous.status()).toBe(401);

    const session = await login(request);
    const authorized = await request.get('/auth/products?limit=1', {
      headers: bearer(session.accessToken),
    });
    expect(authorized.status()).toBe(200);
    expect(((await authorized.json()) as ProductList).products).toHaveLength(1);
  });

  test('SCENARIO 24: ALTA SIN CAMPOS OBLIGATORIOS DEBERÍA DEVOLVER 400 (BUG: DEVUELVE 201)', async ({
    request,
  }) => {
    test.info().annotations.push({
      type: 'issue',
      description: 'BUG-API-03: POST /products/add acepta body vacío y responde 201',
    });
    test.fail();

    const response = await request.post('/products/add', { data: {} });
    expect(response.status()).toBe(400);
  });

  test('SCENARIO 25: ID NO NUMÉRICO DEBERÍA DEVOLVER 400 (OBSERVACIÓN: DEVUELVE 404)', async ({
    request,
  }) => {
    test.info().annotations.push({
      type: 'observation',
      description: 'GET /products/abc responde 404 en vez de 400 (validación de tipo)',
    });
    test.fail();

    const response = await request.get('/products/abc');
    expect(response.status()).toBe(400);
  });
});
