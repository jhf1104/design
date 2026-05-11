import { eq, like, and, desc } from 'drizzle-orm'
import { db, schema } from '~/server/db'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20))
  const offset = (page - 1) * limit
  const categoryId = query.categoryId ? Number(query.categoryId) : undefined
  const search = query.search ? String(query.search) : undefined

  // 构建条件
  const conditions = []
  if (categoryId) {
    conditions.push(eq(schema.products.categoryId, categoryId))
  }
  if (search) {
    conditions.push(like(schema.products.name, `%${search}%`))
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const items = await db.query.products.findMany({
    where,
    limit,
    offset,
    orderBy: [desc(schema.products.createdAt)],
    with: {
      category: true,
    },
  })

  // 简单计数
  const allProducts = await db.query.products.findMany({ where })
  const total = allProducts.length

  return {
    ok: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
})
