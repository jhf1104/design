/**
 * 路由中间件：要求登录
 * 在需要登录的页面中使用 definePageMeta({ middleware: 'auth' })
 */
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return

  const token = localStorage.getItem('bearone-token')
  if (!token) {
    return navigateTo('/auth/login')
  }
})
