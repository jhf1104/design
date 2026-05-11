import { eq } from 'drizzle-orm'
import { db, schema } from '~/server/db'
import { requireAdmin } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const id = Number(getRouterParam(event, 'id'))
  if (!id) throw createError({ statusCode: 400, message: '无效 ID' })

  // 检查分类下是否有产品
  const productsInCategory = await db.query.products.findFirst({
    where: eq(schema.products.categoryId, id),
  })
  if (productsInCategory) {
    throw createError({ statusCode: 400, message: '该分类下还有产品，请先移除或转移产品' })
  }

  db.delete(schema.productCategories).where(eq(schema.productCategories.id, id)).run()

  return { ok: true, message: '分类已删除' }
})
