import { db, schema } from '~/server/db'
import { requireAdmin } from '~/server/utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const users = await db.query.users.findMany({
    columns: {
      id: true,
      username: true,
      name: true,
      role: true,
      phone: true,
      email: true,
      isActive: true,
      createdAt: true,
    },
  })

  return { ok: true, data: users }
})
