import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  cancelBooking,
  createBooking,
  fetchBooking,
  fetchBookings,
} from './bookingsApi';

import {
  mockBookings,
  persistMockBookings,
} from '@/mocks/data/bookings';

import { setCurrentMockUser } from '@/mocks/data/auth';

import type { Booking } from '@/types/booking';

// Сохраняем исходные бронирования,
// чтобы тесты не изменяли данные проекта.
const originalBookings: Booking[] =
  structuredClone(mockBookings);

// Получаем дату в будущем.
function futureDate(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

describe('bookingsApi', () => {
  beforeEach(() => {
    setCurrentMockUser('1');
  });

  afterEach(() => {
    mockBookings.splice(
      0,
      mockBookings.length,
      ...structuredClone(originalBookings),
    );

    persistMockBookings();
    setCurrentMockUser(null);
  });

  it('получает список бронирований пользователя', async () => {
    const result = await fetchBookings();

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.total).toBe(result.items.length);

    expect(
      result.items.every(
        (booking) => booking.userId === '1',
      ),
    ).toBe(true);
  });

  it('получает одно бронирование по ID', async () => {
    const result = await fetchBooking('1');

    expect(result.id).toBe('1');
    expect(result.apartmentId).toBe('1');
    expect(result.apartmentTitle).toBeTruthy();
  });

  it('возвращает ошибку 404 для отсутствующего бронирования', async () => {
    await expect(
      fetchBooking('999999'),
    ).rejects.toMatchObject({
      response: {
        status: 404,
      },
    });
  });

  it('создаёт новое бронирование', async () => {
    const result = await createBooking({
      apartmentId: '1',
      startDate: futureDate(40),
      endDate: futureDate(45),
      guests: 2,
    });

    expect(result).toMatchObject({
      apartmentId: '1',
      userId: '1',
      guests: 2,
      status: 'PENDING',
    });

    expect(result.id).toBeTruthy();
  });

  it('отменяет существующее бронирование', async () => {
    const result = await cancelBooking('2');

    expect(result.id).toBe('2');
    expect(result.status).toBe('CANCELLED');
  });

  it('возвращает ошибку 401 без авторизации', async () => {
    setCurrentMockUser(null);

    await expect(
      fetchBookings(),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });
  });
});
