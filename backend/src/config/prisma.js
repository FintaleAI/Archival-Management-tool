/**
 * Prisma Client singleton.
 *
 * Importing this file anywhere in the app always returns
 * the same PrismaClient instance — no multiple connections.
 *
 * In development, the instance is attached to `globalThis` to
 * survive hot-reloads without exhausting the connection pool.
 */

const { PrismaClient } = require('@prisma/client');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development'
      ? ['warn', 'error']
      : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = prisma;
