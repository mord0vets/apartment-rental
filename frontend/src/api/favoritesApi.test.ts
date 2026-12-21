import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  addFavorite,
  fetchFavorites,
  removeFavorite,
} from './favoritesApi';

import { setCurrentMockUser } from '@/mocks/data/auth';

import {
  addMockFavorite,
  getUserFavorites,
  removeMockFavorite,
} from '@/mocks/data/favorites';

describe('favoritesApi', () => {
  beforeEach(() => {
    setCurrentMockUser('1');
  });

  afterEach(() => {
    // Восстанавливаем исходное избранное
    removeMockFavorite('1', '1');
    removeMockFavorite('1', '2');
    setCurrentMockUser(null);
  });

  it('получает список избранного пользователя', async () => {
    const result = await fetchFavorites();

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.total).toBe(result.items.length);

    expect(
      result.items.some(
        (apartment) => apartment.id === '3',
      ),
    ).toBe(true);
  });

  it('добавляет квартиру в избранное', async () => {
    const result = await addFavorite('1');

    expect(result.apartmentId).toBe('1');
    expect(result.createdAt).toBeTruthy();

    expect(
      getUserFavorites('1').some(
        (favorite) => favorite.apartmentId === '1',
      ),
    ).toBe(true);
  });

  it('не создаёт дубликат при повторном добавлении', async () => {
    const first = await addFavorite('1');
    const second = await addFavorite('1');

    expect(second.apartmentId).toBe(first.apartmentId);

    expect(
      getUserFavorites('1').filter(
        (favorite) => favorite.apartmentId === '1',
      ),
    ).toHaveLength(1);
  });

  it('возвращает ошибку 404 для несуществующей квартиры', async () => {
    await expect(
      addFavorite('999999'),
    ).rejects.toMatchObject({
      response: {
        status: 404,
      },
    });
  });

  it('удаляет квартиру из избранного', async () => {
    await addFavorite('1');

    await removeFavorite('1');

    expect(
      getUserFavorites('1').some(
        (favorite) => favorite.apartmentId === '1',
      ),
    ).toBe(false);
  });

  it('возвращает ошибку 401 без авторизации', async () => {
    setCurrentMockUser(null);

    await expect(
      fetchFavorites(),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });
  });
});