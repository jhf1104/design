<template>
  <div class="min-h-screen flex">
    <!-- 侧边栏 -->
    <aside class="w-64 bg-neutral text-neutral-content flex flex-col shrink-0">
      <!-- Logo -->
      <div class="p-6 border-b border-white/10">
        <NuxtLink to="/admin" class="flex items-center gap-3">
          <div class="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center">
            <span class="font-black text-sm text-secondary-content">BO</span>
          </div>
          <div>
            <div class="font-bold text-sm">BEAR ONE</div>
            <div class="text-xs opacity-60">管理后台</div>
          </div>
        </NuxtLink>
      </div>

      <!-- 导航菜单 -->
      <nav class="flex-1 p-4 space-y-1">
        <NuxtLink
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-colors hover:bg-white/10"
          active-class="bg-white/15 text-secondary"
        >
          <Icon :name="item.icon" class="w-5 h-5" />
          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <!-- 底部用户信息 -->
      <div class="p-4 border-t border-white/10">
        <div class="flex items-center gap-3 px-2">
          <div class="avatar placeholder">
            <div class="bg-secondary text-secondary-content rounded-full w-8 h-8">
              <span class="text-xs">{{ user?.name?.[0] || 'U' }}</span>
            </div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium truncate">{{ user?.name }}</div>
            <div class="text-xs opacity-60">{{ roleLabel }}</div>
          </div>
          <button class="btn btn-ghost btn-xs" @click="logout" title="退出登录">
            <Icon name="lucide:log-out" class="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>

    <!-- 主内容区 -->
    <main class="flex-1 overflow-auto">
      <!-- 顶栏 -->
      <header class="bg-base-100 border-b border-base-300 px-8 py-4 sticky top-0 z-10">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-lg font-bold">{{ pageTitle }}</h1>
            <p class="text-sm text-base-content/60" v-if="pageDescription">{{ pageDescription }}</p>
          </div>
          <div class="flex items-center gap-3">
            <NuxtLink to="/workspace" class="btn btn-sm btn-outline gap-2">
              <Icon name="lucide:layout-dashboard" class="w-4 h-4" />
              工作台
            </NuxtLink>
          </div>
        </div>
      </header>

      <!-- 页面内容 -->
      <div class="p-8">
        <slot />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
const { user, logout } = useAuth()
const route = useRoute()

const navItems = [
  { path: '/admin', label: '概览', icon: 'lucide:home' },
  { path: '/admin/products', label: '产品管理', icon: 'lucide:package' },
  { path: '/admin/categories', label: '分类管理', icon: 'lucide:tags' },
  { path: '/admin/users', label: '用户管理', icon: 'lucide:users' },
  { path: '/admin/settings', label: '系统设置', icon: 'lucide:settings' },
]

const roleLabel = computed(() => {
  const map: Record<string, string> = { admin: '管理员', sales: '业务员', viewer: '只读' }
  return map[user.value?.role || ''] || ''
})

const pageTitle = computed(() => {
  const titles: Record<string, string> = {
    '/admin': '概览',
    '/admin/products': '产品管理',
    '/admin/categories': '分类管理',
    '/admin/users': '用户管理',
    '/admin/settings': '系统设置',
  }
  return titles[route.path] || '管理后台'
})

const pageDescription = computed(() => {
  const descs: Record<string, string> = {
    '/admin': '系统运行状态一览',
    '/admin/products': '管理所有产品的信息、图片、价格',
    '/admin/categories': '管理产品分类',
    '/admin/users': '管理系统用户和权限',
    '/admin/settings': 'AI 配置、系统参数等',
  }
  return descs[route.path] || ''
})
</script>
