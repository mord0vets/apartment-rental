
import { afterEach, describe, expect, it, vi } from 'vitest';

const { prismaMock, passwordMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
    booking: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    apartment: {
      findUnique: vi.fn(),
    },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    $disconnect: vi.fn(),
  },
  passwordMock: {
    hashPassword: vi.fn().mockResolvedValue('hashed-password'),
    verifyPassword: vi.fn().mockResolvedValue(true),
  },
}));

vi.mock('../src/plugins/prisma.js', async () => {
  const fp = (await import('fastify-plugin')).default;

  return {
    default: fp(async (app) => {
      app.decorate('prisma', prismaMock as any);
      app.addHook('onClose', async () => {
        await prismaMock.$disconnect();
      });
    }),
  };
});

vi.mock('../src/utils/password.js', () => ({
  hashPassword: passwordMock.hashPassword,
  verifyPassword: passwordMock.verifyPassword,
}));

import { buildApp } from '../src/app.js';

const user = {
  id: 'user-1',
  name: 'Тестовый пользователь',
  email: 'test@example.com',
  passwordHash: 'hashed-password',
  createdAt: new Date('2026-01-01T10:00:00.000Z'),
  updatedAt: new Date('2026-01-01T10:00:00.000Z'),
};

async function loginAndGetCookie(app: Awaited<ReturnType<typeof buildApp>>) {
  prismaMock.user.findUnique.mockResolvedValue(user);
  passwordMock.verifyPassword.mockResolvedValue(true);

  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: {
      email: user.email,
      password: 'password123',
    },
  });

  expect(response.statusCode).toBe(200);

  const cookie = response.cookies.find((item) => item.name === 'sid');

  expect(cookie).toBeDefined();

  return `sid=${cookie!.value}`;
}

describe('Auth API', () => {
  afterEach(() => {
    vi.clearAllMocks();
    passwordMock.verifyPassword.mockResolvedValue(true);
    passwordMock.hashPassword.mockResolvedValue('hashed-password');
  });

  it('успешно регистрирует пользователя', async () => {
    prismaMock.user.create.mockResolvedValue(user);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Тестовый пользователь',
          email: 'test@example.com',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(201);

      expect(response.json()).toMatchObject({
        user: {
          id: 'user-1',
          name: 'Тестовый пользователь',
          email: 'test@example.com',
        },
      });

      expect(response.cookies.some((item) => item.name === 'sid')).toBe(true);

      expect(passwordMock.hashPassword).toHaveBeenCalledWith('password123');

      expect(prismaMock.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            name: 'Тестовый пользователь',
            email: 'test@example.com',
            passwordHash: 'hashed-password',
          },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('приводит email к нижнему регистру при регистрации', async () => {
    prismaMock.user.create.mockResolvedValue({
      ...user,
      email: 'test@example.com',
    });

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Тестовый пользователь',
          email: 'TEST@EXAMPLE.COM',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(201);

      expect(prismaMock.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'test@example.com',
          }),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('возвращает 409, если пользователь с таким email уже существует', async () => {
    prismaMock.user.create.mockRejectedValue({
      code: 'P2002',
    });

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: 'Тестовый пользователь',
          email: 'test@example.com',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(409);
    } finally {
      await app.close();
    }
  });

  it('отклоняет регистрацию с некорректным именем', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {
          name: ' A',
          email: 'test@example.com',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(400);
      expect(prismaMock.user.create).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('успешно выполняет вход', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'test@example.com',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toMatchObject({
        user: {
          id: 'user-1',
          name: 'Тестовый пользователь',
          email: 'test@example.com',
        },
      });

      expect(response.cookies.some((item) => item.name === 'sid')).toBe(true);

      expect(passwordMock.verifyPassword).toHaveBeenCalledWith(
        'password123',
        'hashed-password',
      );
    } finally {
      await app.close();
    }
  });

  it('приводит email к нижнему регистру при входе', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: '  TEST@EXAMPLE.COM  ',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(200);

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: {
          email: 'test@example.com',
        },
      });
    } finally {
      await app.close();
    }
  });

  it('отклоняет вход с неправильным паролем', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);
    passwordMock.verifyPassword.mockResolvedValue(false);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'test@example.com',
          password: 'wrong-password',
        },
      });

      expect(response.statusCode).toBe(401);
      expect(response.cookies.some((item) => item.name === 'sid')).toBe(false);
    } finally {
      await app.close();
    }
  });

  it('отклоняет вход, если пользователь не найден', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {
          email: 'unknown@example.com',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(401);
      expect(passwordMock.verifyPassword).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('возвращает текущего пользователя после авторизации', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user);

    const app = await buildApp();

    try {
      const cookie = await loginAndGetCookie(app);

      const response = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { cookie },
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toMatchObject({
        user: {
          id: 'user-1',
          name: 'Тестовый пользователь',
          email: 'test@example.com',
        },
      });
    } finally {
      await app.close();
    }
  });

  it('возвращает 401 при запросе текущего пользователя без авторизации', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
      });

      expect(response.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('завершает сессию при выходе', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
      });

      expect(response.statusCode).toBe(204);
      expect(response.headers['set-cookie']).toBeDefined();
    } finally {
      await app.close();
    }
  });
});
