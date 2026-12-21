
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
    favorite: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    apartment: {
      findUnique: vi.fn(),
    },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    $disconnect: vi.fn(),
  },
  passwordMock: {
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
  hashPassword: vi.fn(),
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

const apartment = {
  id: 'apartment-1',
  title: 'Уютная квартира',
  description: 'Квартира в центре города',
  city: 'Сыктывкар',
  address: 'ул. Ленина, 10',
  rooms: 2,
  area: 55,
  maxGuests: 4,
  pricePerDay: 3000,
  status: 'AVAILABLE',
  rating: 4.8,
  imageUrl: '/images/apartment-01.jpg',
  hasParking: true,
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

describe('Favorites API', () => {
  afterEach(() => {
    vi.clearAllMocks();
    passwordMock.verifyPassword.mockResolvedValue(true);
  });

  it('возвращает 401 без авторизации при получении избранного', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/favorites',
      });

      expect(response.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('возвращает список избранных квартир пользователя', async () => {
    prismaMock.favorite.findMany.mockResolvedValue([
      { apartment },
    ]);

    const app = await buildApp();

    try {
      const cookie = await loginAndGetCookie(app);

      const response = await app.inject({
        method: 'GET',
        url: '/api/favorites',
        headers: { cookie },
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toMatchObject({
        total: 1,
        items: [
          {
            id: 'apartment-1',
            title: 'Уютная квартира',
            city: 'Сыктывкар',
          },
        ],
      });

      expect(prismaMock.favorite.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1' },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('возвращает пустой список, если избранного нет', async () => {
    prismaMock.favorite.findMany.mockResolvedValue([]);

    const app = await buildApp();

    try {
      const cookie = await loginAndGetCookie(app);

      const response = await app.inject({
        method: 'GET',
        url: '/api/favorites',
        headers: { cookie },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        items: [],
        total: 0,
      });
    } finally {
      await app.close();
    }
  });

  it('успешно добавляет квартиру в избранное', async () => {
    const createdAt = new Date('2026-12-01T10:00:00.000Z');

    prismaMock.apartment.findUnique.mockResolvedValue({
      id: 'apartment-1',
    });

    prismaMock.favorite.upsert.mockResolvedValue({
      apartmentId: 'apartment-1',
      createdAt,
    });

    const app = await buildApp();

    try {
      const cookie = await loginAndGetCookie(app);

      const response = await app.inject({
        method: 'POST',
        url: '/api/favorites',
        headers: { cookie },
        payload: {
          apartmentId: 'apartment-1',
        },
      });

      expect(response.statusCode).toBe(201);

      expect(response.json()).toEqual({
        apartmentId: 'apartment-1',
        createdAt: createdAt.toISOString(),
      });

      expect(prismaMock.favorite.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId_apartmentId: {
              userId: 'user-1',
              apartmentId: 'apartment-1',
            },
          },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('возвращает 404 при добавлении несуществующей квартиры', async () => {
    prismaMock.apartment.findUnique.mockResolvedValue(null);

    const app = await buildApp();

    try {
      const cookie = await loginAndGetCookie(app);

      const response = await app.inject({
        method: 'POST',
        url: '/api/favorites',
        headers: { cookie },
        payload: {
          apartmentId: 'unknown-apartment',
        },
      });

      expect(response.statusCode).toBe(404);
      expect(prismaMock.favorite.upsert).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('возвращает 401 без авторизации при добавлении избранного', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/favorites',
        payload: {
          apartmentId: 'apartment-1',
        },
      });

      expect(response.statusCode).toBe(401);
      expect(prismaMock.favorite.upsert).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('успешно удаляет квартиру из избранного', async () => {
    prismaMock.favorite.deleteMany.mockResolvedValue({
      count: 1,
    });

    const app = await buildApp();

    try {
      const cookie = await loginAndGetCookie(app);

      const response = await app.inject({
        method: 'DELETE',
        url: '/api/favorites/apartment-1',
        headers: { cookie },
      });

      expect(response.statusCode).toBe(204);

      expect(prismaMock.favorite.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
          apartmentId: 'apartment-1',
        },
      });
    } finally {
      await app.close();
    }
  });

  it('возвращает 401 без авторизации при удалении избранного', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'DELETE',
        url: '/api/favorites/apartment-1',
      });

      expect(response.statusCode).toBe(401);
      expect(prismaMock.favorite.deleteMany).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
