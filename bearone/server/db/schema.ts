import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'

// ========== 用户表 ==========
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  password: text('password').notNull(), // bcrypt hashed
  name: text('name').notNull(),
  role: text('role', { enum: ['admin', 'sales', 'viewer'] }).notNull().default('sales'),
  phone: text('phone'),
  email: text('email'),
  avatar: text('avatar'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
})

// ========== 产品分类表 ==========
export const productCategories = sqliteTable('product_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),      // 如：班台、会议桌、办公椅
  slug: text('slug').notNull().unique(),       // 英文标识
  icon: text('icon'),                          // 图标
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
})

// ========== 产品表 ==========
export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  categoryId: integer('category_id').notNull().references(() => productCategories.id),
  sku: text('sku'),                            // 型号
  spec: text('spec'),                          // 尺寸规格
  color: text('color'),                        // 颜色
  material: text('material'),                  // 材质
  factoryPrice: real('factory_price'),         // 出厂价
  retailPrice: real('retail_price'),           // 零售价
  unit: text('unit').notNull().default('套'),
  image: text('image'),                        // 主图路径
  images: text('images'),                      // 多图 JSON 数组
  description: text('description'),
  note: text('note'),                          // 备注
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
})

// ========== 项目表 ==========
export const projects = sqliteTable('projects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),                // 项目/客户名称
  clientName: text('client_name'),             // 客户姓名
  clientPhone: text('client_phone'),           // 客户电话
  clientCompany: text('client_company'),       // 客户公司
  status: text('status', { enum: ['draft', 'in_progress', 'completed', 'archived'] }).notNull().default('draft'),
  userId: integer('user_id').notNull().references(() => users.id),
  notes: text('notes'),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
})

// ========== 空间表 ==========
export const spaces = sqliteTable('spaces', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  projectId: integer('project_id').notNull().references(() => projects.id),
  name: text('name').notNull(),                // 空间名称，如"总经理办公室"
  roomType: text('room_type'),                 // 空间类型
  style: text('style'),                        // 风格方向
  area: real('area'),                          // 面积（㎡）
  description: text('description'),            // 方案说明
  floorPlan: text('floor_plan'),               // 平面图路径
  colorPlan: text('color_plan'),               // 彩平图路径（AI生成）
  renderImage: text('render_image'),           // 效果图路径（AI生成）
  status: text('status', { enum: ['pending', 'generating', 'completed'] }).notNull().default('pending'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
})

// ========== 空间-产品关联表 ==========
export const spaceProducts = sqliteTable('space_products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  spaceId: integer('space_id').notNull().references(() => spaces.id),
  productId: integer('product_id').notNull().references(() => products.id),
  quantity: integer('quantity').notNull().default(1),
  unitPrice: real('unit_price'),               // 单价（可覆盖产品默认价格）
  note: text('note'),
})

// ========== AI 生成记录表 ==========
export const generations = sqliteTable('generations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  spaceId: integer('space_id').notNull().references(() => spaces.id),
  type: text('type', { enum: ['color_plan', 'render', 'layout'] }).notNull(),
  provider: text('provider', { enum: ['openai', 'gemini'] }).notNull(),
  prompt: text('prompt'),
  result: text('result'),                      // 生成结果图片路径
  status: text('status', { enum: ['pending', 'processing', 'success', 'failed'] }).notNull().default('pending'),
  errorMessage: text('error_message'),
  durationMs: integer('duration_ms'),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
})
