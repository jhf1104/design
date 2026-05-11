import { eq } from 'drizzle-orm'
import { db, schema } from '~/server/db'
import { requireAdmin, hashPassword } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const id = Number(getRouterParam(event, 'id'))
  if (!id) throw createError({ statusCode: 400, message: '无效 ID' })

  const body = await readBody(event)

  const updateData: any = {
    name: body.name,
    role: body.role,
    phone: body.phone || null,
    updatedAt: new Date().toISOString(),
  }

  // 如果提供了新密码
  if (body.password) {
    updateData.password = await hashPassword(body.password)
  }

  db.update(schema.users).set(updateData).where(eq(schema.users.id, id)).run()

  return { ok: true }
})
