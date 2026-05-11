import { asc } from 'drizzle-orm'
import { db, schema } from '~/server/db'

export default defineEventHandler(async () => {
  const categories = await db.query.productCategories.findMany({
    orderBy: [asc(schema.productCategories.sortOrder)],
  })

  return { ok: true, data: categories }
})
