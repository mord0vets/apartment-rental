import { afterEach, describe, expect, it, vi } from 'vitest';

const prismaMock = {
  $queryRaw: vi.fn(),
  $disconnect: vi.fn(),
};

vi.mock('../src/plugins/prisma.js', async () => {
  const fp = (await import('fastify-plugin')).default;

  return {
    default: fp(async (app) => {
      app.decorate('prisma', prismaMock);

      app.addHook('onClose', async () => {
        await prismaMock.$disconnect();
      });
    }),
  };
});

import { buildApp } from '../src/app.js';

describe('GET /api/health', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('возвращает 200, если база данных доступна', async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/health',
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });
      expect(prismaMock.$queryRaw).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });

  it('возвращает 503, если база данных недоступна', async () => {
    prismaMock.$queryRaw.mockRejectedValue(new Error('Database unavailable'));

    const app = await buildApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/health',
      });

      expect(response.statusCode).toBe(503);
      expect(response.json().detail).toBe('Database ping failed');
    } finally {
      await app.close();
    }
  });
});