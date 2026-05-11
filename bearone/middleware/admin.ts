/**
 * 路由中间件：要求管理员
 */
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return

  const token = localStorage.getItem('bearone-token')
  if (!token) {
    return navigateTo('/auth/login')
  }

  // 检查用户角色（从 state 获取）
  const { user } = useAuth()
  if (user.value && user.value.role !== 'admin') {
    return navigateTo('/workspace')
  }
})
