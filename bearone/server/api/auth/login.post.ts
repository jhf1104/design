import { eq } from 'drizzle-orm'
import { db, schema } from '~/server/db'
import { verifyPassword, signToken } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  if (!body?.username || !body?.password) {
    throw createError({ statusCode: 400, message: '请输入用户名和密码' })
  }

  // 查找用户
  const user = await db.query.users.findFirst({
    where: eq(schema.users.username, body.username),
  })

  if (!user || !user.isActive) {
    throw createError({ statusCode: 401, message: '用户名或密码错误' })
  }

  // 验证密码
  const valid = await verifyPassword(body.password, user.password)
  if (!valid) {
    throw createError({ statusCode: 401, message: '用户名或密码错误' })
  }

  // 生成 token
  const token = signToken({
    userId: user.id,
    username: user.username,
    role: user.role as 'admin' | 'sales' | 'viewer',
  })

  return {
    ok: true,
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      avatar: user.avatar,
    },
  }
})
