/**
 * Начальные данные: каталог квартир + демо-пользователи, брони и избранное из моков фронтенда.
 * Идемпотентен: повторный запуск обновляет квартиры и не дублирует остальное.
 *
 *   dev:  npm run db:seed
 *   prod: node dist/seed/run.js
 *
 * Демо-пользователи: ivan@example.com / anna@example.com, пароль 12345678.
 * Не запускайте на реальных данных — пароли общеизвестны.
 */
import 'dotenv/config'
import { PrismaClient } from '../generated/prisma/client.js'
import { hashPassword } from '../utils/password.js'
import { apartments } from './apartments.js'

const prisma = new PrismaClient()

const DEMO_PASSWORD = '12345678'

const users = [
  { id: '1', name: 'Иван Петров', email: 'ivan@example.com', createdAt: '2026-10-01T10:00:00.000Z' },
  { id: '2', name: 'Анна Смирнова', email: 'anna@example.com', createdAt: '2026-09-12T08:30:00.000Z' },
]

type Status = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED'

const bookings: {
  id: string
  apartmentId: string
  userId: string
  startDate: string
  endDate: string
  guests: number
  status: Status
  createdAt: string
  updatedAt: string
}[] = [
  { id: '1', apartmentId: '1', userId: '1', startDate: '2026-10-18', endDate: '2026-10-23', guests: 2, status: 'CONFIRMED', createdAt: '2026-10-01T10:00:00.000Z', updatedAt: '2026-10-01T10:00:00.000Z' },
  { id: '2', apartmentId: '2', userId: '1', startDate: '2026-11-02', endDate: '2026-11-05', guests: 1, status: 'PENDING', createdAt: '2026-10-02T12:00:00.000Z', updatedAt: '2026-10-02T12:00:00.000Z' },
  { id: '3', apartmentId: '3', userId: '1', startDate: '2026-09-10', endDate: '2026-09-15', guests: 4, status: 'COMPLETED', createdAt: '2026-09-01T09:00:00.000Z', updatedAt: '2026-09-15T12:00:00.000Z' },
  { id: '4', apartmentId: '9', userId: '2', startDate: '2026-10-08', endDate: '2026-10-14', guests: 5, status: 'CONFIRMED', createdAt: '2026-09-20T14:00:00.000Z', updatedAt: '2026-09-21T09:00:00.000Z' },
  { id: '5', apartmentId: '15', userId: '2', startDate: '2026-10-24', endDate: '2026-10-31', guests: 2, status: 'PENDING', createdAt: '2026-10-05T18:20:00.000Z', updatedAt: '2026-10-05T18:20:00.000Z' },
  { id: '6', apartmentId: '11', userId: '1', startDate: '2026-08-01', endDate: '2026-08-05', guests: 2, status: 'COMPLETED', createdAt: '2026-07-10T11:00:00.000Z', updatedAt: '2026-08-05T12:00:00.000Z' },
  { id: '7', apartmentId: '4', userId: '1', startDate: '2026-10-27', endDate: '2026-10-30', guests: 3, status: 'CANCELLED', createdAt: '2026-09-28T16:00:00.000Z', updatedAt: '2026-10-03T10:15:00.000Z' },
  { id: '8', apartmentId: '17', userId: '2', startDate: '2026-12-28', endDate: '2027-01-05', guests: 7, status: 'CONFIRMED', createdAt: '2026-10-04T09:45:00.000Z', updatedAt: '2026-10-04T12:00:00.000Z' },
  { id: '9', apartmentId: '7', userId: '2', startDate: '2026-10-16', endDate: '2026-10-20', guests: 2, status: 'CONFIRMED', createdAt: '2026-10-06T13:30:00.000Z', updatedAt: '2026-10-06T15:00:00.000Z' },
]

const favorites = [
  { userId: '1', apartmentId: '3', createdAt: '2026-10-02T10:00:00.000Z' },
  { userId: '1', apartmentId: '15', createdAt: '2026-10-03T19:30:00.000Z' },
  { userId: '2', apartmentId: '9', createdAt: '2026-09-18T08:00:00.000Z' },
]

async function main() {
  for (const a of apartments) {
    await prisma.apartment.upsert({ where: { id: a.id }, create: a, update: a })
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD)
  for (const u of users) {
    await prisma.user.upsert({
      where: { id: u.id },
      create: { ...u, passwordHash, createdAt: new Date(u.createdAt) },
      update: {},
    })
  }

  await prisma.booking.createMany({
    data: bookings.map((b) => ({
      ...b,
      startDate: new Date(b.startDate),
      endDate: new Date(b.endDate),
      createdAt: new Date(b.createdAt),
      updatedAt: new Date(b.updatedAt),
    })),
    skipDuplicates: true,
  })

  await prisma.favorite.createMany({
    data: favorites.map((f) => ({ ...f, createdAt: new Date(f.createdAt) })),
    skipDuplicates: true,
  })

  console.log(`Seed OK: ${apartments.length} квартир, ${users.length} пользователей`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
