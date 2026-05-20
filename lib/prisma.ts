import { PrismaClient } from '@/app/generated/prisma/client'
import path from 'path'

// Prisma CLI resolves SQLite paths relative to the schema file (prisma/schema.prisma).
// In Next.js webpack mode __dirname is unreliable, so we use process.cwd() (project root)
// and manually prefix 'prisma/' to match where the CLI put the database file.
function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not defined in .env')
  if (url.startsWith('file:') && !path.isAbsolute(url.slice(5))) {
    const relativePath = url.slice(5)
    return `file:${path.resolve(process.cwd(), 'prisma', relativePath)}`
  }
  return url
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: { db: { url: getDatabaseUrl() } },
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
