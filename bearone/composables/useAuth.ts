interface User {
  id: number
  username: string
  name: string
  role: 'admin' | 'sales' | 'viewer'
  phone?: string
  email?: string
  avatar?: string
}

export const useAuth = () => {
  const user = useState<User | null>('auth-user', () => null)
  const token = useState<string>('auth-token', () => '')
  const isLoggedIn = computed(() => !!user.value)
  const isAdmin = computed(() => user.value?.role === 'admin')

  /** 初始化：从 localStorage 恢复登录状态 */
  async function init() {
    if (import.meta.server) return

    const savedToken = localStorage.getItem('bearone-token')
    if (!savedToken) return

    token.value = savedToken
    try {
      const res = await $fetch<{ ok: boolean; user: User }>('/api/auth/me', {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
      if (res.ok) {
        user.value = res.user
      }
    } catch {
      // Token 过期或无效
      logout()
    }
  }

  /** 登录 */
  async function login(username: string, password: string) {
    const res = await $fetch<{ ok: boolean; token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    })

    if (res.ok) {
      token.value = res.token
      user.value = res.user
      localStorage.setItem('bearone-token', res.token)
    }

    return res
  }

  /** 登出 */
  function logout() {
    user.value = null
    token.value = ''
    localStorage.removeItem('bearone-token')
    navigateTo('/auth/login')
  }

  /** 获取带 Auth 的 fetch headers */
  function authHeaders() {
    return token.value ? { Authorization: `Bearer ${token.value}` } : {}
  }

  return {
    user,
    token,
    isLoggedIn,
    isAdmin,
    init,
    login,
    logout,
    authHeaders,
  }
}
