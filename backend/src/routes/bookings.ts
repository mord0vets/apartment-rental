import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { Type as T } from '@sinclair/typebox'
import { ProblemDetails } from '../types.js'
import { Booking, BookingWithApartment, IsoDate } from '../schemas.js'
import { badRequest, conflict, forbidden, notFound } from '../errors.js'
import { bookingInclude, toBooking, toBookingWithApartment } from '../mappers.js'
import { earliestCheckIn, parseIsoDate } from '../utils/dates.js'

const errors = { 400: ProblemDetails, 401: ProblemDetails, 403: ProblemDetails, 404: ProblemDetails }

const bookingsRoutes: FastifyPluginAsyncTypebox = async (app) => {
  // Все маршруты — только для авторизованных.
  app.addHook('preHandler', app.requireAuth)

  app.get(
    '/',
    {
      schema: {
        operationId: 'listMyBookings',
        tags: ['Bookings'],
        summary: 'Бронирования текущего пользователя',
        response: {
          200: T.Object({ items: T.Array(BookingWithApartment), total: T.Integer() }),
          401: ProblemDetails,
        },
      },
    },
    async (req) => {
      const rows = await app.prisma.booking.findMany({
        where: { userId: req.userId },
        include: bookingInclude,
        orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
      })
      const items = rows.map(toBookingWithApartment)
      return { items, total: items.length }
    },
  )

  app.get(
    '/:id',
    {
      schema: {
        operationId: 'getBooking',
        tags: ['Bookings'],
        summary: 'Бронирование по id',
        params: T.Object({ id: T.String() }),
        response: { 200: BookingWithApartment, ...errors },
      },
    },
    async (req) => {
      const row = await app.prisma.booking.findUnique({
        where: { id: req.params.id },
        include: bookingInclude,
      })
      if (!row) throw notFound('Бронирование не найдено.')
      if (row.userId !== req.userId) throw forbidden('Нет доступа к этому бронированию.')
      return toBookingWithApartment(row)
    },
  )

  app.post(
    '/',
    {
      schema: {
        operationId: 'createBooking',
        tags: ['Bookings'],
        summary: 'Создать бронирование',
        description:
          'Интервал [startDate, endDate): день выезда свободен для следующего заезда. ' +
          'Пересечение с активной бронью (PENDING/CONFIRMED) той же квартиры → 409.',
        body: T.Object({
          apartmentId: T.String(),
          startDate: IsoDate,
          endDate: IsoDate,
          guests: T.Optional(T.Integer()),
        }),
        response: { 201: Booking, 409: ProblemDetails, ...errors },
      },
    },
    async (req, reply) => {
      const { apartmentId } = req.body
      const guests = req.body.guests ?? 1
      const start = parseIsoDate(req.body.startDate)
      const end = parseIsoDate(req.body.endDate)

      if (start < earliestCheckIn()) {
        throw badRequest('Дата заезда не может быть раньше сегодняшнего дня.')
      }
      if (end <= start) throw badRequest('Дата выезда должна быть позже даты заезда.')

      const booking = await app.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "Apartment" WHERE "id" = ${apartmentId} FOR UPDATE
        `
        if (locked.length === 0) throw notFound('Квартира не найдена.')

        const apartment = await tx.apartment.findUnique({
          where: { id: apartmentId },
          select: { status: true, maxGuests: true },
        })
        if (!apartment) throw notFound('Квартира не найдена.')

        if (apartment.status !== 'AVAILABLE') {
          throw conflict('Квартира сейчас недоступна для бронирования.')
        }
        if (guests < 1 || guests > apartment.maxGuests) {
          throw badRequest(`Количество гостей должно быть от 1 до ${apartment.maxGuests}.`)
        }

        const overlap = await tx.booking.findFirst({
          where: {
            apartmentId,
            status: { in: ['PENDING', 'CONFIRMED'] },
            startDate: { lt: end },
            endDate: { gt: start },
          },
          select: { id: true },
        })
        if (overlap) throw conflict('Квартира уже забронирована на выбранные даты.')

        //return tx.booking.create({
          //data: { apartmentId, userId: req.userId, startDate: start, endDate: end, guests },
        //})

        return tx.booking.create({
          data: {
            apartmentId,
            userId: req.userId,
            startDate: start,
            endDate: end,
            guests,
            status: 'CONFIRMED',
          },
        })
      })

      return reply.code(201).send(toBooking(booking))
    },
  )

  app.patch(
    '/:id',
    {
      schema: {
        operationId: 'updateBooking',
        tags: ['Bookings'],
        summary: 'Отменить бронирование',
        description: 'Сейчас поддерживается только переход в статус CANCELLED.',
        params: T.Object({ id: T.String() }),
        body: T.Object({ status: T.String() }),
        response: { 200: Booking, 409: ProblemDetails, ...errors },
      },
    },
    async (req) => {
      const row = await app.prisma.booking.findUnique({ where: { id: req.params.id } })
      if (!row) throw notFound('Бронирование не найдено.')
      if (row.userId !== req.userId) throw forbidden('Нет доступа к этому бронированию.')

      if (req.body.status !== 'CANCELLED') {
        throw badRequest('Сейчас разрешена только отмена бронирования.')
      }
      if (row.status === 'CANCELLED') return toBooking(row) // идемпотентно
      if (row.status === 'COMPLETED') throw conflict('Завершённое бронирование нельзя отменить.')

      const updated = await app.prisma.booking.update({
        where: { id: row.id },
        data: { status: 'CANCELLED' },
      })
      return toBooking(updated)
    },
  )
}

export default bookingsRoutes
