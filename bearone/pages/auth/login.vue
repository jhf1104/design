<template>
  <div class="min-h-screen flex items-center justify-center bg-base-200 p-4">
    <div class="card w-full max-w-md bg-base-100 shadow-xl">
      <div class="card-body">
        <!-- Logo -->
        <div class="text-center mb-6">
          <div class="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
            <span class="text-2xl font-black text-primary-content">BO</span>
          </div>
          <h1 class="text-2xl font-bold">BEAR ONE</h1>
          <p class="text-base-content/60 text-sm mt-1">办公家具方案工作台</p>
        </div>

        <!-- 登录表单 -->
        <form @submit.prevent="handleLogin" class="space-y-4">
          <div class="form-control">
            <label class="label">
              <span class="label-text font-medium">用户名</span>
            </label>
            <input
              v-model="form.username"
              type="text"
              placeholder="请输入用户名"
              class="input input-bordered w-full"
              required
              autocomplete="username"
            />
          </div>

          <div class="form-control">
            <label class="label">
              <span class="label-text font-medium">密码</span>
            </label>
            <input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              class="input input-bordered w-full"
              required
              autocomplete="current-password"
            />
          </div>

          <div v-if="error" class="alert alert-error text-sm">
            <Icon name="lucide:alert-circle" class="w-4 h-4" />
            <span>{{ error }}</span>
          </div>

          <button
            type="submit"
            class="btn btn-primary w-full"
            :class="{ loading }"
            :disabled="loading"
          >
            {{ loading ? '登录中...' : '登录' }}
          </button>
        </form>

        <!-- 提示 -->
        <div class="text-center mt-4">
          <p class="text-xs text-base-content/40">
            默认管理员账号: admin / admin123
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'default' })

const { login } = useAuth()

const form = reactive({
  username: '',
  password: '',
})

const loading = ref(false)
const error = ref('')

async function handleLogin() {
  error.value = ''
  loading.value = true

  try {
    await login(form.username, form.password)
    navigateTo('/workspace')
  } catch (e: any) {
    error.value = e?.data?.message || '登录失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>
