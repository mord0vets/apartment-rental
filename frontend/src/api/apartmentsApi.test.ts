import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  fetchApartments,
  fetchApartment,
  fetchApartmentStats,
} from './apartmentsApi';

import { mockApartments } from '@/mocks/data/apartments';

describe('apartmentsApi', () => {
  it('получает список квартир', async () => {
    const result = await fetchApartments();

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(10);
    expect(result.total).toBe(mockApartments.length);
    expect(result.totalPages).toBeGreaterThan(0);
  });

  it('получает квартиру по ID', async () => {
    const result = await fetchApartment('1');

    expect(result.id).toBe('1');
    expect(result.title).toBeTruthy();
    expect(result.pricePerDay).toBeGreaterThan(0);
  });

  it('возвращает ошибку 404 для несуществующей квартиры', async () => {
    await expect(
      fetchApartment('999999'),
    ).rejects.toMatchObject({
      response: {
        status: 404,
      },
    });
  });

  it('получает статистику квартир', async () => {
    const result = await fetchApartmentStats();

    expect(result.total).toBe(mockApartments.length);
    expect(result.availableCount).toBeGreaterThan(0);
    expect(result.minPrice).not.toBeNull();
    expect(result.maxPrice).not.toBeNull();
    expect(result.maxGuests).toBeGreaterThan(0);
    expect(result.cities.length).toBeGreaterThan(0);
  });

  it('фильтрует квартиры по городу', async () => {
    const result = await fetchApartments({
      city: mockApartments[0].city,
    });

    expect(result.items.length).toBeGreaterThan(0);

    expect(
      result.items.every(
        (apartment) =>
          apartment.city.toLowerCase().includes(
            mockApartments[0].city.toLowerCase(),
          ),
      ),
    ).toBe(true);
  });

  it('сортирует квартиры по возрастанию цены', async () => {
    const result = await fetchApartments({
      sort: 'priceAsc',
      pageSize: 50,
    });

    const prices = result.items.map(
      (apartment) => apartment.pricePerDay,
    );

    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('сортирует квартиры по убыванию цены', async () => {
    const result = await fetchApartments({
      sort: 'priceDesc',
      pageSize: 50,
    });

    const prices = result.items.map(
      (apartment) => apartment.pricePerDay,
    );

    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  it('учитывает размер страницы', async () => {
    const result = await fetchApartments({
      page: 1,
      pageSize: 3,
    });

    expect(result.items).toHaveLength(3);
    expect(result.pageSize).toBe(3);
  });
});