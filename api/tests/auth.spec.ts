import { test, expect } from '@playwright/test';
import { TEST_USER, bearer, decodeJwt, login } from '../helpers/auth';

/**
 * Bloque A - Auth / Users (DummyJSON)
 * Flujo encadenado: login -> token -> /auth/me -> refresh -> token nuevo -> /auth/me.
 * Cada request de Playwright va sin cookies previas (contexto nuevo por test), así se valida
 * el header Authorization y no la cookie accessToken que DummyJSON también setea.
 */
test.describe('Bloque A - Auth / Users', () => {
  test('SCENARIO 01: LOGIN VÁLIDO DEVUELVE TOKENS Y DATOS DEL USUARIO @smoke', async ({
    request,
  }) => {
    const response = await request.post('/auth/login', {
      data: { ...TEST_USER, expiresInMins: 30 },
    });

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');

    const body = await response.json();
    expect(body).toEqual(
      expect.objectContaining({
        id: expect.any(Number),
        username: TEST_USER.username,
        email: expect.stringContaining('@'),
        firstName: expect.any(String),
        lastName: expect.any(String),
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
      }),
    );
    // El login NO debería devolver la contraseña.
    expect(body).not.toHaveProperty('password');

    // El JWT es coherente con el usuario y respeta expiresInMins.
    const payload = decodeJwt(body.accessToken);
    expect(payload.id).toBe(body.id);
    expect(payload.username).toBe(TEST_USER.username);
    expect(payload.exp - payload.iat).toBe(30 * 60);
  });

  test('SCENARIO 02: /AUTH/ME CON TOKEN DEVUELVE EL MISMO USUARIO DEL LOGIN @smoke', async ({
    request,
  }) => {
    const session = await login(request);

    const response = await request.get('/auth/me', { headers: bearer(session.accessToken) });

    expect(response.status()).toBe(200);
    const me = await response.json();
    // Relación entre requests: los datos de /auth/me deben coincidir con los del login.
    expect(me).toMatchObject({
      id: session.id,
      username: session.username,
      email: session.email,
      firstName: session.firstName,
      lastName: session.lastName,
    });
    expect(me.address).toEqual(
      expect.objectContaining({ city: expect.any(String), country: expect.any(String) }),
    );
  });

  test('SCENARIO 03: REFRESH DEVUELVE UN TOKEN NUEVO Y USABLE', async ({ request }) => {
    const session = await login(request);

    const refresh = await request.post('/auth/refresh', {
      data: { refreshToken: session.refreshToken, expiresInMins: 15 },
    });

    expect(refresh.status()).toBe(200);
    const tokens = await refresh.json();
    expect(Object.keys(tokens).sort()).toEqual(['accessToken', 'refreshToken']);
    expect(tokens.accessToken).not.toBe(session.accessToken);
    expect(decodeJwt(tokens.accessToken).exp - decodeJwt(tokens.accessToken).iat).toBe(15 * 60);

    // El token renovado sigue identificando al mismo usuario.
    const me = await request.get('/auth/me', { headers: bearer(tokens.accessToken) });
    expect(me.status()).toBe(200);
    expect((await me.json()).id).toBe(session.id);
  });

  test('SCENARIO 04: TOKEN VENCIDO ES RECHAZADO', async ({ request }) => {
    test.slow(); // espera > 60 s a propósito
    const session = await login(request, 1);
    const ttl = decodeJwt(session.accessToken);
    expect(ttl.exp - ttl.iat).toBe(60);

    await new Promise((resolve) => setTimeout(resolve, 65_000));

    const response = await request.get('/auth/me', { headers: bearer(session.accessToken) });
    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ message: 'Token Expired!' });
  });

  test('SCENARIO 05: LOGIN CON CONTRASEÑA INCORRECTA DEVUELVE 400', async ({ request }) => {
    const response = await request.post('/auth/login', {
      data: { username: TEST_USER.username, password: 'wrong-password' },
    });
    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ message: 'Invalid credentials' });
  });

  test('SCENARIO 06: LOGIN SIN CREDENCIALES DEVUELVE 400', async ({ request }) => {
    const response = await request.post('/auth/login', { data: {} });
    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ message: 'Username and password required' });
  });

  test('SCENARIO 07: RECURSO PROTEGIDO SIN TOKEN DEVUELVE 401', async ({ request }) => {
    const response = await request.get('/auth/me');
    expect(response.status()).toBe(401);
    expect((await response.json()).message).toMatch(/access token is required/i);
  });

  test('SCENARIO 08: REFRESH TOKEN INVÁLIDO DEVUELVE 403', async ({ request }) => {
    const response = await request.post('/auth/refresh', {
      data: { refreshToken: 'not-a-valid-refresh-token' },
    });
    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual({ message: 'Invalid refresh token' });
  });

  test('SCENARIO 09: TOKEN MALFORMADO DEBERÍA DEVOLVER 401 (BUG: DEVUELVE 500)', async ({
    request,
  }) => {
    test.info().annotations.push({
      type: 'issue',
      description: 'BUG-API-01: token malformado responde 500 "invalid token" en vez de 401',
    });
    test.fail(); // Falla esperada: documenta el defecto sin romper la suite.

    const response = await request.get('/auth/me', { headers: bearer('abc.def.ghi') });
    expect(response.status()).toBe(401);
  });

  test('SCENARIO 10: /AUTH/ME NO DEBERÍA EXPONER DATOS SENSIBLES (BUG)', async ({ request }) => {
    test.info().annotations.push({
      type: 'issue',
      description: 'BUG-API-02: /auth/me devuelve password, datos de tarjeta e IBAN en texto plano',
    });
    test.fail();

    const session = await login(request);
    const me = await (await request.get('/auth/me', { headers: bearer(session.accessToken) })).json();
    expect(me).not.toHaveProperty('password');
    expect(me).not.toHaveProperty('bank');
  });
});
