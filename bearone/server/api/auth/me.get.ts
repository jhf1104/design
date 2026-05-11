import { eq } from 'drizzle-orm'
import { db, schema } from '~/server/db'
import { requireAuth } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const auth = requireAuth(event)

  const user = await db.query.users.findFirst({
    where: eq(schema.users.id, auth.userId),
  })

  if (!user) {
    throw createError({ statusCode: 404, message: '用户不存在' })
  }

  return {
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      phone: user.phone,
      email: user.email,
      avatar: user.avatar,
    },
  }
})
