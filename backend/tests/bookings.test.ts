
import { afterEach, describe, expect, it, vi } from 'vitest';

const { prismaMock } = vi.hoisted(() => ({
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
  verifyPassword: vi.fn().mockResolvedValue(true),
}));

import { buildApp } from '../src/app.js';

const user = {
  id: 'user-1',
  name: 'Тестовый пользователь',
  email: 'test@example.com',
  passwordHash: 'test-hash',
  createdAt: new Date('2026-01-01T10:00:00.000Z'),
  updatedAt: new Date('2026-01-01T10:00:00.000Z'),
};

const booking = {
  id: 'booking-1',
  apartmentId: 'apartment-1',
  userId: 'user-1',
  startDate: new Date('2027-01-10T00:00:00.000Z'),
  endDate: new Date('2027-01-15T00:00:00.000Z'),
  guests: 2,
  status: 'CONFIRMED',
  createdAt: new Date('2026-12-01T10:00:00.000Z'),
  updatedAt: new Date('2026-12-01T10:00:00.000Z'),
};

const bookingWithApartment = {
  ...booking,
  apartment: {
    title: 'Уютная квартира',
    city: 'Сыктывкар',
    address: 'ул. Ленина, 10',
    imageUrl: '/images/apartment-01.jpg',
    pricePerDay: 3000,
  },
};

async function login(app: Awaited<ReturnType<typeof buildApp>>) {
  prismaMock.user.findUnique.mockResolvedValue(user);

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

describe('Bookings API', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('возвращает 401 без авторизации', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/bookings',
      });

      expect(response.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('возвращает список бронирований пользователя', async () => {
    prismaMock.booking.findMany.mockResolvedValue([bookingWithApartment]);

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'GET',
        url: '/api/bookings',
        headers: { cookie },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        total: 1,
        items: [
          {
            id: 'booking-1',
            apartmentId: 'apartment-1',
            apartmentTitle: 'Уютная квартира',
            apartmentCity: 'Сыктывкар',
          },
        ],
      });

      expect(prismaMock.booking.findMany).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });

  it('возвращает 401 при запросе конкретного бронирования без авторизации', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/bookings/booking-1',
      });

      expect(response.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('возвращает 404, если бронирование не найдено', async () => {
    prismaMock.booking.findUnique.mockResolvedValue(null);

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'GET',
        url: '/api/bookings/unknown',
        headers: { cookie },
      });

      expect(response.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('запрещает просматривать чужое бронирование', async () => {
    prismaMock.booking.findUnique.mockResolvedValue({
      ...bookingWithApartment,
      userId: 'another-user',
    });

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'GET',
        url: '/api/bookings/booking-1',
        headers: { cookie },
      });

      expect(response.statusCode).toBe(403);
    } finally {
      await app.close();
    }
  });

  it('запрещает изменение бронирования на статус, отличный от CANCELLED', async () => {
    prismaMock.booking.findUnique.mockResolvedValue(booking);

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/bookings/booking-1',
        headers: { cookie },
        payload: { status: 'CONFIRMED' },
      });

      expect(response.statusCode).toBe(400);
    } finally {
      await app.close();
    }
  });

  it('успешно создаёт бронирование', async () => {
    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback({
        $queryRaw: vi.fn().mockResolvedValue([{ id: 'apartment-1' }]),
        apartment: {
          findUnique: vi.fn().mockResolvedValue({
            status: 'AVAILABLE',
            maxGuests: 4,
          }),
        },
        booking: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue(booking),
        },
      }),
    );

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'POST',
        url: '/api/bookings',
        headers: { cookie },
        payload: {
          apartmentId: 'apartment-1',
          startDate: '2027-01-10',
          endDate: '2027-01-15',
          guests: 2,
        },
      });

      expect(response.statusCode).toBe(201);
      expect(response.json()).toMatchObject({
        id: 'booking-1',
        apartmentId: 'apartment-1',
        userId: 'user-1',
        guests: 2,
        status: 'CONFIRMED',
      });
    } finally {
      await app.close();
    }
  });

  it('запрещает пересекающиеся бронирования', async () => {
    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback({
        $queryRaw: vi.fn().mockResolvedValue([{ id: 'apartment-1' }]),
        apartment: {
          findUnique: vi.fn().mockResolvedValue({
            status: 'AVAILABLE',
            maxGuests: 4,
          }),
        },
        booking: {
          findFirst: vi.fn().mockResolvedValue({ id: 'existing-booking' }),
          create: vi.fn(),
        },
      }),
    );

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'POST',
        url: '/api/bookings',
        headers: { cookie },
        payload: {
          apartmentId: 'apartment-1',
          startDate: '2027-01-10',
          endDate: '2027-01-15',
          guests: 2,
        },
      });

      expect(response.statusCode).toBe(409);
    } finally {
      await app.close();
    }
  });

  it('запрещает бронирование при превышении количества гостей', async () => {
    prismaMock.$transaction.mockImplementation(async (callback: any) =>
      callback({
        $queryRaw: vi.fn().mockResolvedValue([{ id: 'apartment-1' }]),
        apartment: {
          findUnique: vi.fn().mockResolvedValue({
            status: 'AVAILABLE',
            maxGuests: 4,
          }),
        },
        booking: {
          findFirst: vi.fn(),
          create: vi.fn(),
        },
      }),
    );

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'POST',
        url: '/api/bookings',
        headers: { cookie },
        payload: {
          apartmentId: 'apartment-1',
          startDate: '2027-01-10',
          endDate: '2027-01-15',
          guests: 5,
        },
      });

      expect(response.statusCode).toBe(400);
    } finally {
      await app.close();
    }
  });

  it('отменяет бронирование', async () => {
    prismaMock.booking.findUnique.mockResolvedValue(booking);

    prismaMock.booking.update.mockResolvedValue({
      ...booking,
      status: 'CANCELLED',
    });

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/bookings/booking-1',
        headers: { cookie },
        payload: { status: 'CANCELLED' },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json().status).toBe('CANCELLED');

      expect(prismaMock.booking.update).toHaveBeenCalledWith({
        where: { id: 'booking-1' },
        data: { status: 'CANCELLED' },
      });
    } finally {
      await app.close();
    }
  });

  it('запрещает отмену завершённого бронирования', async () => {
    prismaMock.booking.findUnique.mockResolvedValue({
      ...booking,
      status: 'COMPLETED',
    });

    const app = await buildApp();

    try {
      const cookie = await login(app);

      const response = await app.inject({
        method: 'PATCH',
        url: '/api/bookings/booking-1',
        headers: { cookie },
        payload: { status: 'CANCELLED' },
      });

      expect(response.statusCode).toBe(409);
      expect(prismaMock.booking.update).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
