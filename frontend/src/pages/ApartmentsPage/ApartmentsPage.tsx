import {
  useEffect,
  useMemo,
  useState,
} from 'react';

import { ApartmentCard } from '@/components/ApartmentCard/ApartmentCard';
import type { ApartmentCardData } from '@/components/ApartmentCard/apartmentCard.types';
import { ApartmentModal } from '@/components/ApartmentModal/ApartmentModal';
import { BookingModal } from '@/components/BookingModal/BookingModal';
import { SearchForm } from '@/components/SearchForm/SearchForm';
import type { SearchFormValues } from '@/components/SearchForm/searchForm.types';
import {
  fetchApartments,
  fetchApartmentStats,
  type ApartmentStats,
  type FetchApartmentsParams,
} from '@/api/apartmentsApi';
import { useBookingFlow } from '@/hooks/useBookingFlow';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { mapApartmentToCardData } from '@/utils/mapApartmentToCardData';
import { pluralizeRu } from '@/utils/pluralize';

import s from './ApartmentsPage.module.css';

type Filter =
  | 'Все'
  | '1 комната'
  | '2 комнаты'
  | '3+ комнаты'
  | 'До 5 000 ₽/день'
  | 'С парковкой';

type SortMode = NonNullable<FetchApartmentsParams['sort']>;

const filters: Filter[] = [
  'Все',
  '1 комната',
  '2 комнаты',
  '3+ комнаты',
  'До 5 000 ₽/день',
  'С парковкой',
];

const PAGE_SIZE = 6;
const DEFAULT_GUESTS = '2';

function getQuickFilterParams(
  filter: Filter,
): Pick<
  FetchApartmentsParams,
  'minRooms' | 'maxRooms' | 'maxPrice' | 'parking'
> {
  switch (filter) {
    case '1 комната':
      return { minRooms: 1, maxRooms: 1 };
    case '2 комнаты':
      return { minRooms: 2, maxRooms: 2 };
    case '3+ комнаты':
      return { minRooms: 3 };
    case 'До 5 000 ₽/день':
      return { maxPrice: 5000 };
    case 'С парковкой':
      return { parking: true };
    default:
      return {};
  }
}

function toOptionalNumber(value: string) {
  if (!value.trim()) {
    return undefined;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : undefined;
}

export interface ApartmentsPageProps {
  searchValues: SearchFormValues;
  onSearchChange: (values: SearchFormValues) => void;
  onNavigate?: (id: string) => void;
  favoriteIds: string[];
  onFavoriteChange: (
    apartmentId: string,
    isFavorite: boolean,
  ) => void;
}

export function ApartmentsPage({
  searchValues,
  onSearchChange,
  onNavigate,
  favoriteIds,
  onFavoriteChange,
}: ApartmentsPageProps) {
  const [apartments, setApartments] = useState<
    ApartmentCardData[]
  >([]);

  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [stats, setStats] =
    useState<ApartmentStats | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [error, setError] = useState('');

  const [activeFilter, setActiveFilter] =
    useState<Filter>('Все');

  const [titleSearch, setTitleSearch] = useState('');

  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const [guests, setGuests] = useState(DEFAULT_GUESTS);
  const [parkingOnly, setParkingOnly] =
    useState(false);

  const [appliedMinPrice, setAppliedMinPrice] =
    useState('');
  const [appliedMaxPrice, setAppliedMaxPrice] =
    useState('');
  const [appliedGuests, setAppliedGuests] =
    useState(DEFAULT_GUESTS);
  const [appliedParkingOnly, setAppliedParkingOnly] =
    useState(false);

  const [sortMode, setSortMode] =
    useState<SortMode>('popular');

  const [selectedApartment, setSelectedApartment] =
    useState<ApartmentCardData | null>(null);

  const booking = useBookingFlow(onNavigate);

  const debouncedCity = useDebouncedValue(
    searchValues.city,
  );

  const debouncedTitleSearch =
    useDebouncedValue(titleSearch);

  const query = useMemo<FetchApartmentsParams>(() => {
    const quick = getQuickFilterParams(activeFilter);

    const appliedMax = toOptionalNumber(appliedMaxPrice);

    // Быстрый фильтр «До 5 000» и поле «Цена до» действуют вместе
    const effectiveMaxPrice =
      quick.maxPrice !== undefined &&
      appliedMax !== undefined
        ? Math.min(quick.maxPrice, appliedMax)
        : quick.maxPrice ?? appliedMax;

    return {
      pageSize: PAGE_SIZE,
      q: debouncedTitleSearch,
      city: debouncedCity,
      checkIn: searchValues.checkIn,
      checkOut: searchValues.checkOut,
      minPrice: toOptionalNumber(appliedMinPrice),
      maxPrice: effectiveMaxPrice,
      minRooms: quick.minRooms,
      maxRooms: quick.maxRooms,
      guests: toOptionalNumber(appliedGuests),
      parking:
        quick.parking || appliedParkingOnly || undefined,
      sort: sortMode,
    };
  }, [
    activeFilter,
    appliedMinPrice,
    appliedMaxPrice,
    appliedGuests,
    appliedParkingOnly,
    debouncedCity,
    debouncedTitleSearch,
    searchValues.checkIn,
    searchValues.checkOut,
    sortMode,
  ]);

  // При изменении фильтров/поиска возвращаемся на первую страницу
  const queryKey = JSON.stringify(query);
  const [page, setPage] = useState(1);
  const [pageQueryKey, setPageQueryKey] =
    useState(queryKey);

  if (pageQueryKey !== queryKey) {
    setPageQueryKey(queryKey);
    setPage(1);
  }

  useEffect(() => {
    let isMounted = true;

    async function loadStats() {
      try {
        const response = await fetchApartmentStats();

        if (isMounted) {
          setStats(response);
        }
      } catch (requestError) {
        console.error(
          'Не удалось загрузить статистику каталога:',
          requestError,
        );
      }
    }

    void loadStats();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadApartments() {
      try {
        setIsLoading(true);
        setError('');

        const response = await fetchApartments({
          ...query,
          page,
        });

        if (!isMounted) {
          return;
        }

        setApartments(
          response.items.map(
            mapApartmentToCardData,
          ),
        );
        setTotal(response.total);
        setTotalPages(response.totalPages);

        if (response.page !== page) {
          setPage(response.page);
        }
      } catch (requestError) {
        console.error(
          'Не удалось загрузить квартиры:',
          requestError,
        );

        if (!isMounted) {
          return;
        }

        setError(
          'Не удалось загрузить каталог квартир. Попробуйте обновить страницу.',
        );
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadApartments();

    return () => {
      isMounted = false;
    };
  }, [query, page]);

  const guestOptions = useMemo(
    () =>
      Array.from(
        { length: stats?.maxGuests ?? 6 },
        (_, index) => index + 1,
      ),
    [stats],
  );

  const maxApartmentPrice = stats?.maxPrice ?? null;

  function handleApplyFilters() {
    setAppliedMinPrice(minPrice);
    setAppliedMaxPrice(maxPrice);
    setAppliedGuests(guests);
    setAppliedParkingOnly(parkingOnly);
  }

  function handleResetFilters() {
    setActiveFilter('Все');

    setTitleSearch('');
    setMinPrice('');
    setMaxPrice('');
    setGuests(DEFAULT_GUESTS);
    setParkingOnly(false);

    setAppliedMinPrice('');
    setAppliedMaxPrice('');
    setAppliedGuests(DEFAULT_GUESTS);
    setAppliedParkingOnly(false);
  }

  function scrollToCatalog() {
    document
      .getElementById('apartments-catalog')
      ?.scrollIntoView({
        behavior: 'smooth',
      });
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    scrollToCatalog();
  }

  function handleBook(
    apartment: ApartmentCardData,
  ) {
    setSelectedApartment(null);
    booking.startBooking(apartment);
  }

  return (
    <main>
      <section className={s.hero}>
        <div className={s.container}>
          <div className={s.heroTop}>
            <div className={s.heroContent}>
              <div className={s.kicker}>
                Каталог DomRent
              </div>

              <h1>
                Квартиры, в которые
                <span>
                  {' '}
                  хочется вернуться.
                </span>
              </h1>

              <p>
                Выберите подходящий вариант
                для короткой поездки или
                долгосрочной аренды.
              </p>
            </div>

            <div className={s.heroPhoto}>
              <img
                src={`${import.meta.env.BASE_URL}images/hero/catalog-hero.jpg`}
                alt="Современная квартира DomRent"
              />

              <div className={s.photoBadge}>
                Подберём вариант
                <strong>
                  под ваши даты
                </strong>
              </div>
            </div>
          </div>

          <SearchForm
            values={searchValues}
            onChange={onSearchChange}
            onSearch={scrollToCatalog}
          />
        </div>
      </section>

      <section
        id="apartments-catalog"
        className={s.catalog}
      >
        <div className={s.container}>
          <div className={s.sectionHead}>
            <div>
              <div className={s.sectionKicker}>
                Каталог
              </div>

              <h2>
                Найдите свою квартиру
              </h2>

              <p>
                Сейчас найдено:{' '}
                <strong>
                  {total}
                </strong>
              </p>
            </div>

            <button
              type="button"
              className={s.sortButton}
              onClick={() => {
                setSortMode((current) => {
                  if (
                    current === 'popular'
                  ) {
                    return 'priceAsc';
                  }

                  if (
                    current === 'priceAsc'
                  ) {
                    return 'priceDesc';
                  }

                  return 'popular';
                });
              }}
            >
              {sortMode === 'popular' &&
                'По рейтингу ↓'}

              {sortMode === 'priceAsc' &&
                'Сначала дешевле ↓'}

              {sortMode === 'priceDesc' &&
                'Сначала дороже ↓'}
            </button>
          </div>

          <label className={s.titleSearch}>
            <span>Поиск по названию</span>

            <input
              type="search"
              placeholder="Поиск по названию, например «студия» или «у моря»"
              value={titleSearch}
              onChange={(event) =>
                setTitleSearch(event.target.value)
              }
              aria-label="Поиск по названию квартиры"
            />
          </label>

          <div className={s.filters}>
            {filters.map((filter) => (
              <button
                key={filter}
                type="button"
                className={`${s.filter} ${
                  activeFilter === filter
                    ? s.filterActive
                    : ''
                }`}
                onClick={() =>
                  setActiveFilter(filter)
                }
              >
                {filter}
              </button>
            ))}
          </div>

          <div className={s.content}>
            <aside className={s.sidebar}>
              <div className={s.sidebarTitle}>
                Фильтры
              </div>

              <label
                className={s.inputLabel}
              >
                Цена от

                <input
                  type="number"
                  min="0"
                  placeholder="0 ₽"
                  value={minPrice}
                  onChange={(event) =>
                    setMinPrice(
                      event.target.value,
                    )
                  }
                />
              </label>

              <label
                className={s.inputLabel}
              >
                Цена до

                <input
                  type="number"
                  min="0"
                  placeholder={
                    maxApartmentPrice !== null
                      ? `${maxApartmentPrice.toLocaleString('ru-RU')} ₽`
                      : 'Без ограничений'
                  }
                  value={maxPrice}
                  onChange={(event) =>
                    setMaxPrice(
                      event.target.value,
                    )
                  }
                />
              </label>

              <label
                className={s.inputLabel}
              >
                Гостей

                <select
                  value={guests}
                  onChange={(event) =>
                    setGuests(
                      event.target.value,
                    )
                  }
                >
                  {guestOptions.map(
                    (count) => (
                      <option
                        key={count}
                        value={String(count)}
                      >
                        {count}{' '}
                        {pluralizeRu(count, [
                          'гость',
                          'гостя',
                          'гостей',
                        ])}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label
                className={s.checkbox}
              >
                <input
                  type="checkbox"
                  checked={parkingOnly}
                  onChange={(event) =>
                    setParkingOnly(
                      event.target.checked,
                    )
                  }
                />

                <span>
                  Только с парковкой
                </span>
              </label>

              <button
                type="button"
                className={s.applyButton}
                onClick={
                  handleApplyFilters
                }
              >
                Применить фильтры
              </button>

              <button
                type="button"
                className={s.resetButton}
                onClick={
                  handleResetFilters
                }
              >
                Сбросить
              </button>
            </aside>

            <div className={s.results}>
              {isLoading ? (
                <div className={s.empty}>
                  <div
                    className={s.emptyIcon}
                  >
                    …
                  </div>

                  <h3>
                    Загружаем квартиры
                  </h3>

                  <p>
                    Получаем актуальный
                    каталог DomRent.
                  </p>
                </div>
              ) : error ? (
                <div className={s.empty}>
                  <div
                    className={s.emptyIcon}
                  >
                    !
                  </div>

                  <h3>
                    Не удалось загрузить
                    каталог
                  </h3>

                  <p>{error}</p>
                </div>
              ) : apartments.length >
                0 ? (
                <>
                <div className={s.cards}>
                  {apartments.map(
                    (apartment) => (
                      <ApartmentCard
                        key={apartment.id}
                        apartment={apartment}
                        isFavorite={favoriteIds.includes(
                          apartment.id,
                        )}
                        onFavoriteChange={(
                          item,
                          isFavorite,
                        ) =>
                          onFavoriteChange(
                            item.id,
                            isFavorite,
                          )
                        }
                        onDetails={
                          setSelectedApartment
                        }
                      />
                    ),
                  )}
                </div>

                {totalPages > 1 ? (
                  <nav
                    className={s.pagination}
                    aria-label="Страницы каталога"
                  >
                    <button
                      type="button"
                      className={s.pageButton}
                      disabled={page <= 1}
                      onClick={() =>
                        handlePageChange(page - 1)
                      }
                    >
                      ←
                    </button>

                    {Array.from(
                      { length: totalPages },
                      (_, index) => index + 1,
                    ).map((pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        className={`${s.pageButton} ${
                          pageNumber === page
                            ? s.pageButtonActive
                            : ''
                        }`}
                        aria-current={
                          pageNumber === page
                            ? 'page'
                            : undefined
                        }
                        onClick={() =>
                          handlePageChange(pageNumber)
                        }
                      >
                        {pageNumber}
                      </button>
                    ))}

                    <button
                      type="button"
                      className={s.pageButton}
                      disabled={page >= totalPages}
                      onClick={() =>
                        handlePageChange(page + 1)
                      }
                    >
                      →
                    </button>
                  </nav>
                ) : null}
                </>
              ) : (
                <div className={s.empty}>
                  <div
                    className={s.emptyIcon}
                  >
                    ⌂
                  </div>

                  <h3>
                    Ничего не нашли
                  </h3>

                  <p>
                    {debouncedTitleSearch.trim()
                      ? `Квартир с названием «${debouncedTitleSearch.trim()}» по заданным параметрам не найдено. `
                      : 'По заданным параметрам свободных квартир нет. '}
                    Попробуйте изменить даты
                    или параметры
                    фильтрации.
                  </p>

                  <button
                    type="button"
                    className={
                      s.emptyButton
                    }
                    onClick={
                      handleResetFilters
                    }
                  >
                    Сбросить фильтры
                  </button>
                </div>
              )}
            </div>
          </div>

          <div
            id="booking-message"
            className={s.infoBlock}
          >
            <div>
              <strong>
                Нужна помощь с выбором?
              </strong>

              <span>
                Менеджер DomRent поможет
                подобрать квартиру под ваши
                даты и количество гостей.
              </span>
            </div>

            <button
              type="button"
              onClick={scrollToCatalog}
            >
              Смотреть квартиры
            </button>
          </div>
        </div>
      </section>

      <ApartmentModal
        apartment={selectedApartment}
        onClose={() =>
          setSelectedApartment(null)
        }
        onBook={handleBook}
      />

      <BookingModal
        key={booking.bookingApartment?.id ?? 'none'}
        apartment={booking.bookingApartment}
        initialCheckIn={searchValues.checkIn}
        initialCheckOut={searchValues.checkOut}
        initialGuests={toOptionalNumber(appliedGuests)}
        onClose={booking.closeBooking}
        onBooked={booking.handleBooked}
      />
    </main>
  );
}