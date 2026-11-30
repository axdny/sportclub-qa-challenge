import { APIRequestContext, expect } from '@playwright/test';

// Usuario de prueba público documentado por DummyJSON (no es una credencial real).
export const TEST_USER = {
  username: process.env.DUMMYJSON_USER ?? 'emilys',
  password: process.env.DUMMYJSON_PASS ?? 'emilyspass',
};

export interface LoginResponse {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  gender: string;
  image: string;
  accessToken: string;
  refreshToken: string;
}

export interface JwtPayload {
  id: number;
  username: string;
  email: string;
  iat: number;
  exp: number;
}

export async function login(
  request: APIRequestContext,
  expiresInMins = 30,
): Promise<LoginResponse> {
  const response = await request.post('/auth/login', {
    data: { ...TEST_USER, expiresInMins },
  });
  expect(response.status(), 'login debería responder 200').toBe(200);
  return (await response.json()) as LoginResponse;
}

export function decodeJwt(token: string): JwtPayload {
  const [, payload] = token.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as JwtPayload;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
