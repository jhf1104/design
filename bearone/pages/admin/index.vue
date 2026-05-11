<template>
  <div>
    <!-- 统计卡片 -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
      <div class="stat bg-base-100 rounded-xl shadow-sm">
        <div class="stat-figure text-secondary">
          <Icon name="lucide:package" class="w-8 h-8" />
        </div>
        <div class="stat-title">产品数量</div>
        <div class="stat-value text-2xl">{{ stats.products }}</div>
      </div>
      <div class="stat bg-base-100 rounded-xl shadow-sm">
        <div class="stat-figure text-accent">
          <Icon name="lucide:folder" class="w-8 h-8" />
        </div>
        <div class="stat-title">项目数量</div>
        <div class="stat-value text-2xl">{{ stats.projects }}</div>
      </div>
      <div class="stat bg-base-100 rounded-xl shadow-sm">
        <div class="stat-figure text-info">
          <Icon name="lucide:users" class="w-8 h-8" />
        </div>
        <div class="stat-title">用户数量</div>
        <div class="stat-value text-2xl">{{ stats.users }}</div>
      </div>
      <div class="stat bg-base-100 rounded-xl shadow-sm">
        <div class="stat-figure text-warning">
          <Icon name="lucide:image" class="w-8 h-8" />
        </div>
        <div class="stat-title">AI 生成次数</div>
        <div class="stat-value text-2xl">{{ stats.generations }}</div>
      </div>
    </div>

    <!-- 快捷入口 -->
    <div class="card bg-base-100 shadow-sm">
      <div class="card-body">
        <h2 class="card-title text-base mb-4">快捷操作</h2>
        <div class="flex flex-wrap gap-3">
          <NuxtLink to="/admin/products" class="btn btn-sm btn-outline gap-2">
            <Icon name="lucide:plus" class="w-4 h-4" />
            添加产品
          </NuxtLink>
          <NuxtLink to="/admin/categories" class="btn btn-sm btn-outline gap-2">
            <Icon name="lucide:tags" class="w-4 h-4" />
            管理分类
          </NuxtLink>
          <NuxtLink to="/admin/users" class="btn btn-sm btn-outline gap-2">
            <Icon name="lucide:user-plus" class="w-4 h-4" />
            添加用户
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })

const stats = reactive({
  products: 0,
  projects: 0,
  users: 0,
  generations: 0,
})
</script>
