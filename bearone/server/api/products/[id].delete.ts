import { eq } from 'drizzle-orm'
import { db, schema } from '~/server/db'
import { requireAdmin } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const id = Number(getRouterParam(event, 'id'))
  if (!id) {
    throw createError({ statusCode: 400, message: '无效的产品 ID' })
  }

  const existing = await db.query.products.findFirst({
    where: eq(schema.products.id, id),
  })

  if (!existing) {
    throw createError({ statusCode: 404, message: '产品不存在' })
  }

  db.delete(schema.products).where(eq(schema.products.id, id)).run()

  return { ok: true, message: '产品已删除' }
})
