import { db, schema } from '~/server/db'
import { requireAdmin, hashPassword } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const body = await readBody(event)

  if (!body?.username || !body?.password || !body?.name) {
    throw createError({ statusCode: 400, message: '用户名、密码和姓名为必填项' })
  }

  // 检查用户名是否已存在
  const existing = await db.query.users.findFirst({
    where: (users, { eq }) => eq(users.username, body.username),
  })
  if (existing) {
    throw createError({ statusCode: 400, message: '用户名已存在' })
  }

  const hashedPassword = await hashPassword(body.password)

  const result = db.insert(schema.users).values({
    username: body.username,
    password: hashedPassword,
    name: body.name,
    role: body.role || 'sales',
    phone: body.phone || null,
    email: body.email || null,
  }).returning().get()

  return {
    ok: true,
    data: {
      id: result.id,
      username: result.username,
      name: result.name,
      role: result.role,
    },
  }
})
