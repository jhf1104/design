<template>
  <div>
    <!-- 操作栏 -->
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center gap-3">
        <input
          v-model="searchQuery"
          type="search"
          placeholder="搜索产品名称..."
          class="input input-bordered input-sm w-64"
        />
        <select v-model="filterCategory" class="select select-bordered select-sm">
          <option value="">全部分类</option>
          <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
        </select>
      </div>
      <button @click="openAddModal" class="btn btn-primary btn-sm gap-2">
        <Icon name="lucide:plus" class="w-4 h-4" />
        添加产品
      </button>
    </div>

    <!-- 产品表格 -->
    <div class="card bg-base-100 shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="table table-sm">
          <thead>
            <tr>
              <th>图片</th>
              <th>产品名称</th>
              <th>分类</th>
              <th>型号</th>
              <th>规格</th>
              <th>出厂价</th>
              <th>零售价</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="product in products" :key="product.id" class="hover">
              <td>
                <div class="w-12 h-12 bg-base-200 rounded-lg overflow-hidden">
                  <img
                    v-if="product.image"
                    :src="product.image"
                    :alt="product.name"
                    class="w-full h-full object-cover"
                  />
                  <div v-else class="w-full h-full flex items-center justify-center">
                    <Icon name="lucide:image" class="w-5 h-5 opacity-30" />
                  </div>
                </div>
              </td>
              <td class="font-medium">{{ product.name }}</td>
              <td>
                <span class="badge badge-sm badge-ghost">{{ product.category?.name || '-' }}</span>
              </td>
              <td class="text-sm text-base-content/60">{{ product.sku || '-' }}</td>
              <td class="text-sm text-base-content/60">{{ product.spec || '-' }}</td>
              <td class="text-sm">{{ product.factoryPrice ? `¥${product.factoryPrice}` : '-' }}</td>
              <td class="text-sm">{{ product.retailPrice ? `¥${product.retailPrice}` : '-' }}</td>
              <td>
                <div class="flex gap-1">
                  <button @click="editProduct(product)" class="btn btn-ghost btn-xs" title="编辑">
                    <Icon name="lucide:pencil" class="w-3.5 h-3.5" />
                  </button>
                  <button @click="deleteProduct(product)" class="btn btn-ghost btn-xs text-error" title="删除">
                    <Icon name="lucide:trash-2" class="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 空状态 -->
      <div v-if="products.length === 0" class="text-center py-12">
        <Icon name="lucide:package-open" class="w-12 h-12 mx-auto opacity-20 mb-3" />
        <p class="text-base-content/60">暂无产品数据</p>
        <p class="text-sm text-base-content/40">运行 seed 脚本导入现有产品，或手动添加</p>
      </div>

      <!-- 分页 -->
      <div v-if="pagination.totalPages > 1" class="p-4 border-t border-base-200 flex justify-center">
        <div class="join">
          <button
            v-for="p in pagination.totalPages"
            :key="p"
            class="join-item btn btn-sm"
            :class="{ 'btn-active': p === pagination.page }"
            @click="pagination.page = p"
          >
            {{ p }}
          </button>
        </div>
      </div>
    </div>

    <!-- 添加/编辑产品弹窗 -->
    <dialog class="modal" :class="{ 'modal-open': showModal }">
      <div class="modal-box max-w-2xl">
        <h3 class="font-bold text-lg mb-4">{{ editingId ? '编辑产品' : '添加产品' }}</h3>
        <form @submit.prevent="saveProduct" class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div class="form-control">
              <label class="label"><span class="label-text">产品名称 *</span></label>
              <input v-model="form.name" type="text" class="input input-bordered" required />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">分类 *</span></label>
              <select v-model="form.categoryId" class="select select-bordered" required>
                <option value="" disabled>选择分类</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
              </select>
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">型号</span></label>
              <input v-model="form.sku" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">规格尺寸</span></label>
              <input v-model="form.spec" type="text" class="input input-bordered" placeholder="如：1800x900x750mm" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">颜色</span></label>
              <input v-model="form.color" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">材质</span></label>
              <input v-model="form.material" type="text" class="input input-bordered" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">出厂价 (¥)</span></label>
              <input v-model.number="form.factoryPrice" type="number" class="input input-bordered" step="0.01" />
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text">零售价 (¥)</span></label>
              <input v-model.number="form.retailPrice" type="number" class="input input-bordered" step="0.01" />
            </div>
          </div>

          <div class="form-control">
            <label class="label"><span class="label-text">产品图片</span></label>
            <input type="file" accept="image/*" class="file-input file-input-bordered w-full" @change="handleImageUpload" />
            <div v-if="form.image" class="mt-2">
              <img :src="form.image" class="w-20 h-20 object-cover rounded-lg" />
            </div>
          </div>

          <div class="form-control">
            <label class="label"><span class="label-text">备注</span></label>
            <textarea v-model="form.note" class="textarea textarea-bordered" rows="2"></textarea>
          </div>

          <div class="modal-action">
            <button type="button" class="btn btn-ghost" @click="showModal = false">取消</button>
            <button type="submit" class="btn btn-primary">{{ editingId ? '保存修改' : '添加产品' }}</button>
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

const { get, post, put, del, upload } = useApi()

const searchQuery = ref('')
const filterCategory = ref('')
const showModal = ref(false)
const editingId = ref<number | null>(null)

const products = ref<any[]>([])
const categories = ref<any[]>([])
const pagination = reactive({ page: 1, limit: 20, total: 0, totalPages: 0 })

const form = reactive({
  name: '',
  categoryId: '' as any,
  sku: '',
  spec: '',
  color: '',
  material: '',
  factoryPrice: null as number | null,
  retailPrice: null as number | null,
  image: '',
  note: '',
})

// 加载分类
async function loadCategories() {
  try {
    const res = await get('/api/products/categories')
    if (res.ok) categories.value = res.data
  } catch {}
}

// 加载产品
async function loadProducts() {
  try {
    const res = await get('/api/products', {
      page: pagination.page,
      limit: pagination.limit,
      search: searchQuery.value || undefined,
      categoryId: filterCategory.value || undefined,
    })
    if (res.ok) {
      products.value = res.data
      Object.assign(pagination, res.pagination)
    }
  } catch {}
}

// 打开添加弹窗
function openAddModal() {
  editingId.value = null
  Object.assign(form, { name: '', categoryId: '', sku: '', spec: '', color: '', material: '', factoryPrice: null, retailPrice: null, image: '', note: '' })
  showModal.value = true
}

// 编辑产品
function editProduct(product: any) {
  editingId.value = product.id
  Object.assign(form, {
    name: product.name,
    categoryId: product.categoryId,
    sku: product.sku || '',
    spec: product.spec || '',
    color: product.color || '',
    material: product.material || '',
    factoryPrice: product.factoryPrice,
    retailPrice: product.retailPrice,
    image: product.image || '',
    note: product.note || '',
  })
  showModal.value = true
}

// 保存产品
async function saveProduct() {
  try {
    if (editingId.value) {
      await put(`/api/products/${editingId.value}`, form)
    } else {
      await post('/api/products', form)
    }
    showModal.value = false
    await loadProducts()
  } catch (e: any) {
    alert(e?.data?.message || '操作失败')
  }
}

// 删除产品
async function deleteProduct(product: any) {
  if (!confirm(`确定删除「${product.name}」吗？`)) return
  try {
    await del(`/api/products/${product.id}`)
    await loadProducts()
  } catch (e: any) {
    alert(e?.data?.message || '删除失败')
  }
}

// 图片上传
async function handleImageUpload(e: Event) {
  const input = e.target as HTMLInputElement
  if (!input.files?.length) return
  try {
    const res = await upload(Array.from(input.files))
    if (res.ok && res.files.length > 0) {
      form.image = res.files[0]
    }
  } catch {
    alert('图片上传失败')
  }
}

// 监听搜索和筛选
watch([searchQuery, filterCategory], () => {
  pagination.page = 1
  loadProducts()
})

watch(() => pagination.page, loadProducts)

// 初始化
onMounted(async () => {
  await loadCategories()
  await loadProducts()
})
</script>
