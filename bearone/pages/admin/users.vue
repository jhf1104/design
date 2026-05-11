<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <p class="text-sm text-base-content/60">管理系统用户和权限角色</p>
      <button @click="openAddModal" class="btn btn-primary btn-sm gap-2">
        <Icon name="lucide:user-plus" class="w-4 h-4" />
        添加用户
      </button>
    </div>

    <div class="card bg-base-100 shadow-sm">
      <div class="overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>用户</th>
              <th>用户名</th>
              <th>角色</th>
              <th>电话</th>
              <th>状态</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in userList" :key="u.id" class="hover">
              <td>
                <div class="flex items-center gap-3">
                  <div class="avatar placeholder">
                    <div class="bg-primary text-primary-content rounded-full w-8 h-8">
                      <span class="text-xs">{{ u.name?.[0] }}</span>
                    </div>
                  </div>
                  <span class="font-medium">{{ u.name }}</span>
                </div>
              </td>
              <td class="text-sm text-base-content/60">{{ u.username }}</td>
              <td>
                <span class="badge badge-sm" :class="roleBadgeClass(u.role)">{{ roleLabel(u.role) }}</span>
              </td>
              <td class="text-sm">{{ u.phone || '-' }}</td>
              <td>
                <span class="badge badge-sm" :class="u.isActive ? 'badge-success' : 'badge-error'">
                  {{ u.isActive ? '正常' : '禁用' }}
                </span>
              </td>
              <td class="text-sm text-base-content/60">{{ formatDate(u.createdAt) }}</td>
              <td>
                <button @click="editUser(u)" class="btn btn-ghost btn-xs">
                  <Icon name="lucide:pencil" class="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 添加/编辑弹窗 -->
    <dialog class="modal" :class="{ 'modal-open': showModal }">
      <div class="modal-box">
        <h3 class="font-bold text-lg mb-4">{{ editingId ? '编辑用户' : '添加用户' }}</h3>
        <form @submit.prevent="saveUser" class="space-y-4">
          <div class="form-control">
            <label class="label"><span class="label-text">姓名 *</span></label>
            <input v-model="form.name" type="text" class="input input-bordered" required />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">用户名 *</span></label>
            <input v-model="form.username" type="text" class="input input-bordered" required :disabled="!!editingId" />
          </div>
          <div class="form-control" v-if="!editingId">
            <label class="label"><span class="label-text">密码 *</span></label>
            <input v-model="form.password" type="password" class="input input-bordered" :required="!editingId" />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">角色</span></label>
            <select v-model="form.role" class="select select-bordered">
              <option value="admin">管理员</option>
              <option value="sales">业务员</option>
              <option value="viewer">只读</option>
            </select>
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">电话</span></label>
            <input v-model="form.phone" type="tel" class="input input-bordered" />
          </div>
          <div class="modal-action">
            <button type="button" class="btn btn-ghost" @click="showModal = false">取消</button>
            <button type="submit" class="btn btn-primary">保存</button>
          </div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button @click="showModal = false">close</button>
      </form>
    </dialog>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })

const { get, post, put } = useApi()

const userList = ref<any[]>([])
const showModal = ref(false)
const editingId = ref<number | null>(null)

const form = reactive({
  name: '',
  username: '',
  password: '',
  role: 'sales',
  phone: '',
})

function roleLabel(role: string) {
  return { admin: '管理员', sales: '业务员', viewer: '只读' }[role] || role
}

function roleBadgeClass(role: string) {
  return { admin: 'badge-warning', sales: 'badge-info', viewer: 'badge-ghost' }[role] || ''
}

function formatDate(dateStr: string) {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('zh-CN')
}

async function loadUsers() {
  try {
    const res = await get('/api/auth/users')
    if (res.ok) userList.value = res.data
  } catch {}
}

function openAddModal() {
  editingId.value = null
  Object.assign(form, { name: '', username: '', password: '', role: 'sales', phone: '' })
  showModal.value = true
}

function editUser(u: any) {
  editingId.value = u.id
  Object.assign(form, { name: u.name, username: u.username, password: '', role: u.role, phone: u.phone || '' })
  showModal.value = true
}

async function saveUser() {
  try {
    if (editingId.value) {
      await put(`/api/auth/users/${editingId.value}`, form)
    } else {
      await post('/api/auth/users', form)
    }
    showModal.value = false
    await loadUsers()
  } catch (e: any) {
    alert(e?.data?.message || '操作失败')
  }
}

onMounted(loadUsers)
</script>
