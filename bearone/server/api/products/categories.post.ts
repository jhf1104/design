import { db, schema } from '~/server/db'
import { requireAdmin } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event)

  if (!body?.name || !body?.slug) {
    throw createError({ statusCode: 400, message: '分类名称和标识为必填项' })
  }

  const result = db.insert(schema.productCategories).values({
    name: body.name,
    slug: body.slug,
    icon: body.icon || null,
    sortOrder: body.sortOrder || 0,
  }).returning().get()

  return { ok: true, data: result }
})
