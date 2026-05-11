import { db, schema } from '~/server/db'
import { requireAdmin } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event)

  if (!body?.name || !body?.categoryId) {
    throw createError({ statusCode: 400, message: '产品名称和分类为必填项' })
  }

  const result = db.insert(schema.products).values({
    name: body.name,
    categoryId: body.categoryId,
    sku: body.sku || null,
    spec: body.spec || null,
    color: body.color || null,
    material: body.material || null,
    factoryPrice: body.factoryPrice || null,
    retailPrice: body.retailPrice || null,
    unit: body.unit || '套',
    image: body.image || null,
    images: body.images ? JSON.stringify(body.images) : null,
    description: body.description || null,
    note: body.note || null,
  }).returning().get()

  return { ok: true, data: result }
})
