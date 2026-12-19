import fp from 'fastify-plugin'
import { PrismaClient } from '../generated/prisma/client.js'

// После регистрации плагина у экземпляра Fastify появляется свойство prisma.
declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient
  }
}

// fastify-plugin снимает инкапсуляцию, чтобы decorate был виден всему приложению.
export default fp(async (app) => {
  const prisma = new PrismaClient()
  app.decorate('prisma', prisma)

  // При остановке сервера закрываем соединение с БД.
  app.addHook('onClose', async (inst) => {
    await inst.prisma.$disconnect()
  })
})