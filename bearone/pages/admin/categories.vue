<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <p class="text-sm text-base-content/60">管理产品分类，调整排序</p>
      <button @click="openAddModal" class="btn btn-primary btn-sm gap-2">
        <Icon name="lucide:plus" class="w-4 h-4" />
        添加分类
      </button>
    </div>

    <div class="card bg-base-100 shadow-sm">
      <div class="overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>排序</th>
              <th>分类名称</th>
              <th>标识 (slug)</th>
              <th>图标</th>
              <th>产品数</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cat in categories" :key="cat.id" class="hover">
              <td class="text-base-content/60">{{ cat.sortOrder }}</td>
              <td class="font-medium">{{ cat.name }}</td>
              <td class="text-sm text-base-content/60">{{ cat.slug }}</td>
              <td><Icon v-if="cat.icon" :name="cat.icon" class="w-5 h-5" /></td>
              <td>-</td>
              <td>
                <div class="flex gap-1">
                  <button @click="editCategory(cat)" class="btn btn-ghost btn-xs">
                    <Icon name="lucide:pencil" class="w-3.5 h-3.5" />
                  </button>
                  <button @click="deleteCategory(cat)" class="btn btn-ghost btn-xs text-error">
                    <Icon name="lucide:trash-2" class="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 添加/编辑弹窗 -->
    <dialog class="modal" :class="{ 'modal-open': showModal }">
      <div class="modal-box">
        <h3 class="font-bold text-lg mb-4">{{ editingId ? '编辑分类' : '添加分类' }}</h3>
        <form @submit.prevent="saveCategory" class="space-y-4">
          <div class="form-control">
            <label class="label"><span class="label-text">分类名称 *</span></label>
            <input v-model="form.name" type="text" class="input input-bordered" placeholder="如：班台" required />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">英文标识 (slug) *</span></label>
            <input v-model="form.slug" type="text" class="input input-bordered" placeholder="如：bantai" required />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">图标</span></label>
            <input v-model="form.icon" type="text" class="input input-bordered" placeholder="如：lucide:monitor" />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">排序（数字越小越靠前）</span></label>
            <input v-model.number="form.sortOrder" type="number" class="input input-bordered" />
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

const { get, post, put, del } = useApi()

const categories = ref<any[]>([])
const showModal = ref(false)
const editingId = ref<number | null>(null)

const form = reactive({
  name: '',
  slug: '',
  icon: '',
  sortOrder: 0,
})

async function loadCategories() {
  try {
    const res = await get('/api/products/categories')
    if (res.ok) categories.value = res.data
  } catch {}
}

function openAddModal() {
  editingId.value = null
  Object.assign(form, { name: '', slug: '', icon: '', sortOrder: 0 })
  showModal.value = true
}

function editCategory(cat: any) {
  editingId.value = cat.id
  Object.assign(form, { name: cat.name, slug: cat.slug, icon: cat.icon || '', sortOrder: cat.sortOrder })
  showModal.value = true
}

async function saveCategory() {
  try {
    if (editingId.value) {
      await put(`/api/products/categories/${editingId.value}`, form)
    } else {
      await post('/api/products/categories', form)
    }
    showModal.value = false
    await loadCategories()
  } catch (e: any) {
    alert(e?.data?.message || '操作失败')
  }
}

async function deleteCategory(cat: any) {
  if (!confirm(`确定删除分类「${cat.name}」吗？`)) return
  try {
    await del(`/api/products/categories/${cat.id}`)
    await loadCategories()
  } catch (e: any) {
    alert(e?.data?.message || '删除失败')
  }
}

onMounted(loadCategories)
</script>
