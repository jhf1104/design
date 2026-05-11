<template>
  <div class="min-h-screen bg-base-200">
    <!-- 顶栏 -->
    <header class="bg-base-100 border-b border-base-300 px-6 h-16 flex items-center justify-between sticky top-0 z-10">
      <div class="flex items-center gap-4">
        <NuxtLink to="/" class="font-black text-lg">BEAR ONE</NuxtLink>
        <span class="text-sm text-base-content/40">|</span>
        <span class="text-sm font-medium">方案工作台</span>
      </div>
      <div class="flex items-center gap-3">
        <NuxtLink v-if="isAdmin" to="/admin" class="btn btn-sm btn-ghost gap-2">
          <Icon name="lucide:settings" class="w-4 h-4" />
          管理后台
        </NuxtLink>
        <div class="dropdown dropdown-end">
          <div tabindex="0" class="flex items-center gap-2 cursor-pointer">
            <div class="avatar placeholder">
              <div class="bg-primary text-primary-content rounded-full w-8 h-8">
                <span class="text-xs">{{ user?.name?.[0] || 'U' }}</span>
              </div>
            </div>
            <span class="text-sm">{{ user?.name }}</span>
          </div>
          <ul tabindex="0" class="dropdown-content menu p-2 shadow-lg bg-base-100 rounded-box w-40 mt-2">
            <li><button @click="logout">退出登录</button></li>
          </ul>
        </div>
      </div>
    </header>

    <!-- 主内容 -->
    <div class="max-w-7xl mx-auto p-6">
      <!-- 欢迎 & 快速操作 -->
      <div class="mb-8">
        <h1 class="text-2xl font-bold mb-2">你好，{{ user?.name }} 👋</h1>
        <p class="text-base-content/60">选择一个项目继续，或创建新项目开始工作。</p>
      </div>

      <!-- 快捷操作卡片 -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <button @click="showNewProject = true" class="card bg-base-100 hover:shadow-lg transition cursor-pointer text-left">
          <div class="card-body flex-row items-center gap-4">
            <div class="w-12 h-12 bg-secondary/20 rounded-xl flex items-center justify-center shrink-0">
              <Icon name="lucide:plus" class="w-6 h-6 text-secondary" />
            </div>
            <div>
              <h3 class="font-bold text-sm">新建项目</h3>
              <p class="text-xs text-base-content/60">为新客户创建方案项目</p>
            </div>
          </div>
        </button>

        <NuxtLink to="/workspace/products" class="card bg-base-100 hover:shadow-lg transition cursor-pointer text-left">
          <div class="card-body flex-row items-center gap-4">
            <div class="w-12 h-12 bg-accent/20 rounded-xl flex items-center justify-center shrink-0">
              <Icon name="lucide:package" class="w-6 h-6 text-accent" />
            </div>
            <div>
              <h3 class="font-bold text-sm">产品库</h3>
              <p class="text-xs text-base-content/60">浏览全部产品选型</p>
            </div>
          </div>
        </NuxtLink>

        <div class="card bg-base-100">
          <div class="card-body flex-row items-center gap-4">
            <div class="w-12 h-12 bg-info/20 rounded-xl flex items-center justify-center shrink-0">
              <Icon name="lucide:bar-chart-3" class="w-6 h-6 text-info" />
            </div>
            <div>
              <h3 class="font-bold text-sm">本月统计</h3>
              <p class="text-xs text-base-content/60">已完成 0 个方案</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 项目列表 -->
      <div class="card bg-base-100">
        <div class="card-body">
          <div class="flex items-center justify-between mb-4">
            <h2 class="font-bold text-lg">我的项目</h2>
            <div class="flex gap-2">
              <input
                v-model="searchQuery"
                type="search"
                placeholder="搜索项目..."
                class="input input-bordered input-sm w-48"
              />
            </div>
          </div>

          <!-- 空状态 -->
          <div class="text-center py-16">
            <Icon name="lucide:folder-open" class="w-16 h-16 mx-auto opacity-20 mb-4" />
            <p class="text-base-content/60 mb-4">还没有项目，创建第一个吧</p>
            <button @click="showNewProject = true" class="btn btn-primary btn-sm gap-2">
              <Icon name="lucide:plus" class="w-4 h-4" />
              新建项目
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 新建项目弹窗 -->
    <dialog :open="showNewProject" class="modal" :class="{ 'modal-open': showNewProject }">
      <div class="modal-box">
        <h3 class="font-bold text-lg mb-4">新建项目</h3>
        <form @submit.prevent="createProject" class="space-y-4">
          <div class="form-control">
            <label class="label"><span class="label-text">项目名称 *</span></label>
            <input v-model="newProject.name" type="text" class="input input-bordered" placeholder="例如：XX科技总经理办公室" required />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">客户姓名</span></label>
            <input v-model="newProject.clientName" type="text" class="input input-bordered" placeholder="客户联系人" />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">客户公司</span></label>
            <input v-model="newProject.clientCompany" type="text" class="input input-bordered" placeholder="公司名称" />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">备注</span></label>
            <textarea v-model="newProject.notes" class="textarea textarea-bordered" rows="2" placeholder="项目备注"></textarea>
          </div>
          <div class="modal-action">
            <button type="button" class="btn btn-ghost" @click="showNewProject = false">取消</button>
            <button type="submit" class="btn btn-primary">创建项目</button>
          </div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="showNewProject = false">close</button>
      </form>
    </dialog>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const { user, isAdmin, logout } = useAuth()
const searchQuery = ref('')
const showNewProject = ref(false)

const newProject = reactive({
  name: '',
  clientName: '',
  clientCompany: '',
  notes: '',
})

function createProject() {
  // TODO: Phase 2 实现
  showNewProject.value = false
}
</script>
