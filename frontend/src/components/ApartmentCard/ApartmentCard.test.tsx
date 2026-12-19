
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { ApartmentCard } from './ApartmentCard';
import type { ApartmentCardData } from './apartmentCard.types';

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
  description: 'Уютная квартира рядом с центром города.',
  status: 'AVAILABLE',
};

describe('ApartmentCard', () => {
  it('отображает название и адрес квартиры', () => {
    render(<ApartmentCard apartment={apartment} />);

    expect(screen.getByText(apartment.title)).toBeInTheDocument();
    expect(screen.getByText(/Сыктывкар/)).toBeInTheDocument();
    expect(screen.getByText(/ул\. Ленина, 10/)).toBeInTheDocument();
  });

  it('отображает цену, рейтинг и характеристики', () => {
    render(<ApartmentCard apartment={apartment} />);

    expect(screen.getByText(/3\s?500/)).toBeInTheDocument();
    expect(screen.getByText(/4\.8/)).toBeInTheDocument();
    expect(screen.getByText(/2/)).toBeInTheDocument();
    expect(screen.getByText(/55/)).toBeInTheDocument();
    expect(screen.getByText(/до\s*4\s*гостей/)).toBeInTheDocument();
  });

  it('вызывает добавление в избранное', () => {
    const onFavoriteChange = vi.fn();

    render(
      <ApartmentCard
        apartment={apartment}
        onFavoriteChange={onFavoriteChange}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /добавить/i }),
    );

    expect(onFavoriteChange).toHaveBeenCalledWith(apartment, true);
  });

  it('вызывает удаление из избранного', () => {
    const onFavoriteChange = vi.fn();

    render(
      <ApartmentCard
        apartment={apartment}
        isFavorite
        onFavoriteChange={onFavoriteChange}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /удалить/i }),
    );

    expect(onFavoriteChange).toHaveBeenCalledWith(apartment, false);
  });

  it('открывает подробности квартиры при клике', () => {
    const onDetails = vi.fn();

    render(
      <ApartmentCard
        apartment={apartment}
        onDetails={onDetails}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Уютная квартира/i }));

    expect(onDetails).toHaveBeenCalledWith(apartment);
  });

  it('открывает подробности при нажатии Enter', () => {
    const onDetails = vi.fn();

    render(
      <ApartmentCard
        apartment={apartment}
        onDetails={onDetails}
      />,
    );

    fireEvent.keyDown(
      screen.getByRole('button', { name: /Уютная квартира/i }),
      { key: 'Enter' },
    );

    expect(onDetails).toHaveBeenCalledWith(apartment);
  });

  it('не открывает подробности при клике на избранное', () => {
    const onDetails = vi.fn();

    render(
      <ApartmentCard
        apartment={apartment}
        onDetails={onDetails}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /добавить/i }),
    );

    expect(onDetails).not.toHaveBeenCalled();
  });
});
