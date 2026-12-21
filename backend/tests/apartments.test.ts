
import { afterEach, describe, expect, it, vi } from 'vitest';

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    apartment: {
      count: vi.fn(),
      findMany: vi.fn(),
      aggregate: vi.fn(),
      findUnique: vi.fn(),
    },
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

import { buildApp } from '../src/app.js';

const apartment = {
  id: '1',
  title: 'Уютная квартира',
  description: 'Квартира в центре города',
  city: 'Сыктывкар',
  address: 'ул. Ленина, 10',
  rooms: 2,
  area: 50,
  maxGuests: 4,
  pricePerDay: 3000,
  status: 'AVAILABLE',
  rating: 4.8,
  imageUrl: '/images/apartment-01.jpg',
  hasParking: true,
};

describe('GET /api/apartments', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('возвращает список квартир с пагинацией', async () => {
    prismaMock.apartment.count.mockResolvedValue(1);
    prismaMock.apartment.findMany.mockResolvedValue([apartment]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments',
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toMatchObject({
        page: 1,
        pageSize: 10,
        total: 1,
        totalPages: 1,
        items: [
          {
            id: '1',
            title: 'Уютная квартира',
            city: 'Сыктывкар',
            pricePerDay: 3000,
          },
        ],
      });

      expect(prismaMock.apartment.count).toHaveBeenCalledOnce();
      expect(prismaMock.apartment.findMany).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });

  it('фильтрует квартиры по городу', async () => {
    prismaMock.apartment.count.mockResolvedValue(1);
    prismaMock.apartment.findMany.mockResolvedValue([]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments?city=Сыктывкар',
      });

      expect(response.statusCode).toBe(200);

      expect(prismaMock.apartment.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            city: {
              contains: 'Сыктывкар',
              mode: 'insensitive',
            },
          },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('фильтрует квартиры по названию и параметрам', async () => {
    prismaMock.apartment.count.mockResolvedValue(1);
    prismaMock.apartment.findMany.mockResolvedValue([apartment]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments?q=Уютная&city=Сыктывкар&status=AVAILABLE&parking=true&guests=3&minPrice=1000&maxPrice=5000&minRooms=1&maxRooms=3',
      });

      expect(response.statusCode).toBe(200);

      expect(prismaMock.apartment.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            title: {
              contains: 'Уютная',
              mode: 'insensitive',
            },
            city: {
              contains: 'Сыктывкар',
              mode: 'insensitive',
            },
            status: 'AVAILABLE',
            hasParking: true,
            maxGuests: { gte: 3 },
            pricePerDay: {
              gte: 1000,
              lte: 5000,
            },
            rooms: {
              gte: 1,
              lte: 3,
            },
          },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('сортирует квартиры по возрастанию цены', async () => {
    prismaMock.apartment.count.mockResolvedValue(1);
    prismaMock.apartment.findMany.mockResolvedValue([apartment]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments?sort=priceAsc',
      });

      expect(response.statusCode).toBe(200);

      expect(prismaMock.apartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [
            { pricePerDay: 'asc' },
            { id: 'asc' },
          ],
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('сортирует квартиры по убыванию цены', async () => {
    prismaMock.apartment.count.mockResolvedValue(1);
    prismaMock.apartment.findMany.mockResolvedValue([apartment]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments?sort=priceDesc',
      });

      expect(response.statusCode).toBe(200);

      expect(prismaMock.apartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [
            { pricePerDay: 'desc' },
            { id: 'asc' },
          ],
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('ограничивает размер страницы максимумом в 50 и корректирует номер страницы', async () => {
    prismaMock.apartment.count.mockResolvedValue(120);
    prismaMock.apartment.findMany.mockResolvedValue([]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments?page=99&pageSize=100',
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toMatchObject({
        page: 3,
        pageSize: 50,
        total: 120,
        totalPages: 3,
      });

      expect(prismaMock.apartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 100,
          take: 50,
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('возвращает пустой список, если дата выезда раньше даты заезда', async () => {
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments?checkIn=2027-01-15&checkOut=2027-01-10',
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toMatchObject({
        items: [],
        page: 1,
        pageSize: 10,
        total: 0,
        totalPages: 1,
      });

      expect(prismaMock.apartment.count).not.toHaveBeenCalled();
      expect(prismaMock.apartment.findMany).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('исключает квартиры с пересекающимися бронированиями при поиске по датам', async () => {
    prismaMock.apartment.count.mockResolvedValue(1);
    prismaMock.apartment.findMany.mockResolvedValue([apartment]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments?checkIn=2027-01-10&checkOut=2027-01-15',
      });

      expect(response.statusCode).toBe(200);

      expect(prismaMock.apartment.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              { status: 'AVAILABLE' },
              {
                bookings: {
                  none: {
                    status: {
                      in: ['PENDING', 'CONFIRMED'],
                    },
                    startDate: {
                      lt: expect.any(Date),
                    },
                    endDate: {
                      gt: expect.any(Date),
                    },
                  },
                },
              },
            ],
          },
        }),
      );
    } finally {
      await app.close();
    }
  });
});

describe('GET /api/apartments/stats', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('возвращает статистику каталога квартир', async () => {
    prismaMock.apartment.aggregate
      .mockResolvedValueOnce({
        _count: { _all: 5 },
        _max: { pricePerDay: 7000, maxGuests: 6 },
      })
      .mockResolvedValueOnce({
        _count: { _all: 4 },
        _min: { pricePerDay: 2000 },
      });

    prismaMock.apartment.findMany.mockResolvedValue([
      { city: 'Сыктывкар' },
      { city: 'Киров' },
      { city: 'Москва' },
    ]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments/stats',
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toEqual({
        total: 5,
        availableCount: 4,
        minPrice: 2000,
        maxPrice: 7000,
        maxGuests: 6,
        cities: ['Киров', 'Москва', 'Сыктывкар'],
      });

      expect(prismaMock.apartment.aggregate).toHaveBeenCalledTimes(2);
      expect(prismaMock.apartment.findMany).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });

  it('корректно обрабатывает пустой каталог', async () => {
    prismaMock.apartment.aggregate
      .mockResolvedValueOnce({
        _count: { _all: 0 },
        _max: { pricePerDay: null, maxGuests: null },
      })
      .mockResolvedValueOnce({
        _count: { _all: 0 },
        _min: { pricePerDay: null },
      });

    prismaMock.apartment.findMany.mockResolvedValue([]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments/stats',
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toEqual({
        total: 0,
        availableCount: 0,
        minPrice: null,
        maxPrice: null,
        maxGuests: 1,
        cities: [],
      });
    } finally {
      await app.close();
    }
  });
});

describe('GET /api/apartments/:id', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('возвращает квартиру по ID', async () => {
    prismaMock.apartment.findUnique.mockResolvedValue(apartment);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments/1',
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        id: '1',
        title: 'Уютная квартира',
        city: 'Сыктывкар',
        pricePerDay: 3000,
      });

      expect(prismaMock.apartment.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: '1' },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('возвращает 404, если квартира не найдена', async () => {
    prismaMock.apartment.findUnique.mockResolvedValue(null);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/apartments/999',
      });

      expect(response.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });
});
