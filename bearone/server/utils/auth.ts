import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'
import type { H3Event } from 'h3'

const SALT_ROUNDS = 10

export interface JwtPayload {
  userId: number
  username: string
  role: 'admin' | 'sales' | 'viewer'
}

/** 密码加密 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS)
}

/** 密码验证 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

/** 生成 JWT Token */
export function signToken(payload: JwtPayload): string {
  const config = useRuntimeConfig()
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '7d' })
}

/** 验证 JWT Token */
export function verifyToken(token: string): JwtPayload | null {
  try {
    const config = useRuntimeConfig()
    return jwt.verify(token, config.jwtSecret) as JwtPayload
  } catch {
    return null
  }
}

/** 从请求中获取当前用户 */
export function getUserFromEvent(event: H3Event): JwtPayload | null {
  const authHeader = getHeader(event, 'authorization')
  if (!authHeader?.startsWith('Bearer ')) return null
  const token = authHeader.slice(7)
  return verifyToken(token)
}

/** 要求登录的中间件辅助 */
export function requireAuth(event: H3Event): JwtPayload {
  const user = getUserFromEvent(event)
  if (!user) {
    throw createError({ statusCode: 401, message: '未登录或登录已过期' })
  }
  return user
}

/** 要求管理员权限 */
export function requireAdmin(event: H3Event): JwtPayload {
  const user = requireAuth(event)
  if (user.role !== 'admin') {
    throw createError({ statusCode: 403, message: '需要管理员权限' })
  }
  return user
}
