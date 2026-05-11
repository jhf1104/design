import { eq } from 'drizzle-orm'
import { db, schema } from '~/server/db'
import { requireAdmin } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const id = Number(getRouterParam(event, 'id'))
  if (!id) {
    throw createError({ statusCode: 400, message: '无效的产品 ID' })
  }

  const body = await readBody(event)

  const existing = await db.query.products.findFirst({
    where: eq(schema.products.id, id),
  })

  if (!existing) {
    throw createError({ statusCode: 404, message: '产品不存在' })
  }

  const result = db.update(schema.products).set({
    name: body.name ?? existing.name,
    categoryId: body.categoryId ?? existing.categoryId,
    sku: body.sku ?? existing.sku,
    spec: body.spec ?? existing.spec,
    color: body.color ?? existing.color,
    material: body.material ?? existing.material,
    factoryPrice: body.factoryPrice ?? existing.factoryPrice,
    retailPrice: body.retailPrice ?? existing.retailPrice,
    unit: body.unit ?? existing.unit,
    image: body.image ?? existing.image,
    images: body.images ? JSON.stringify(body.images) : existing.images,
    description: body.description ?? existing.description,
    note: body.note ?? existing.note,
    updatedAt: new Date().toISOString(),
  }).where(eq(schema.products.id, id)).returning().get()

  return { ok: true, data: result }
})
