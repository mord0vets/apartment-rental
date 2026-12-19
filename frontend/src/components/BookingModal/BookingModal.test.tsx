
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { BookingModal } from './BookingModal';
import { createBooking } from '@/api/bookingsApi';
import type { ApartmentCardData } from '@/components/ApartmentCard/apartmentCard.types';

vi.mock('@/api/bookingsApi', () => ({
  createBooking: vi.fn(),
}));

const apartment: ApartmentCardData = {
  id: '1',
  title: 'Уютная квартира в центре',
  city: 'Сыктывкар',
  address: 'ул. Ленина, 10',
  rooms: 2,
  area: 55,
  guests: 4,
  price: 3500,
  rating: 4.8,
  image: '/images/apartments/apartment-01.jpg',
  parking: true,
  description: 'Уютная квартира рядом с центром.',
  status: 'AVAILABLE',
};

const booking = {
  id: 'booking-1',
  apartmentId: '1',
  startDate: '2099-06-10',
  endDate: '2099-06-12',
  guests: 2,
  status: 'PENDING',
};

describe('BookingModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('не отображается, если квартира не выбрана', () => {
    const { container } = render(
      <BookingModal
        apartment={null}
        onClose={vi.fn()}
        onBooked={vi.fn()}
      />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('отображает информацию о квартире', () => {
    render(
      <BookingModal
        apartment={apartment}
        onClose={vi.fn()}
        onBooked={vi.fn()}
      />,
    );

    expect(screen.getByText(apartment.title)).toBeInTheDocument();
    expect(screen.getByText(/Сыктывкар/)).toBeInTheDocument();
  });

  it('правильно рассчитывает количество ночей и стоимость', () => {
    render(
      <BookingModal
        apartment={apartment}
        initialCheckIn="2099-06-10"
        initialCheckOut="2099-06-12"
        onClose={vi.fn()}
        onBooked={vi.fn()}
      />,
    );

    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText(/7\s?000/)).toBeInTheDocument();
  });

  it('ограничивает количество гостей вместимостью квартиры', () => {
    render(
      <BookingModal
        apartment={apartment}
        initialGuests={10}
        onClose={vi.fn()}
        onBooked={vi.fn()}
      />,
    );

    const guestsSelect = screen.getByRole('combobox');

    expect(guestsSelect).toHaveValue('4');
    expect(guestsSelect.querySelectorAll('option')).toHaveLength(4);
  });

  it('не отправляет бронирование с некорректными датами', () => {
    render(
      <BookingModal
        apartment={apartment}
        initialCheckIn="2099-06-12"
        initialCheckOut="2099-06-10"
        onClose={vi.fn()}
        onBooked={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /забронировать/i })).toBeDisabled();
    expect(createBooking).not.toHaveBeenCalled();
  });

  it('создаёт бронирование с правильными данными', async () => {
    vi.mocked(createBooking).mockResolvedValue(booking as never);

    const onBooked = vi.fn();

    render(
      <BookingModal
        apartment={apartment}
        initialCheckIn="2099-06-10"
        initialCheckOut="2099-06-12"
        initialGuests={2}
        onClose={vi.fn()}
        onBooked={onBooked}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /забронировать/i }),
    );

    await waitFor(() => {
      expect(createBooking).toHaveBeenCalledWith({
        apartmentId: '1',
        startDate: '2099-06-10',
        endDate: '2099-06-12',
        guests: 2,
      });
    });

    expect(onBooked).toHaveBeenCalledWith(booking);
  });

  it('закрывает окно по нажатию Escape', () => {
    const onClose = vi.fn();

    render(
      <BookingModal
        apartment={apartment}
        onClose={onClose}
        onBooked={vi.fn()}
      />,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('закрывает окно по нажатию кнопки отмены', () => {
    const onClose = vi.fn();

    render(
      <BookingModal
        apartment={apartment}
        onClose={onClose}
        onBooked={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /отмена/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
