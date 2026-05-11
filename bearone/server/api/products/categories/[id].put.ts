import { eq } from 'drizzle-orm'
import { db, schema } from '~/server/db'
import { requireAdmin } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const id = Number(getRouterParam(event, 'id'))
  if (!id) throw createError({ statusCode: 400, message: '无效 ID' })

  const body = await readBody(event)

  db.update(schema.productCategories).set({
    name: body.name,
    slug: body.slug,
    icon: body.icon || null,
    sortOrder: body.sortOrder ?? 0,
  }).where(eq(schema.productCategories.id, id)).run()

  return { ok: true }
})
