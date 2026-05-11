/**
 * 数据库初始化 & 种子数据脚本
 * 运行方式: node scripts/seed.mjs
 *
 * 功能:
 * 1. 创建所有数据库表
 * 2. 创建默认管理员账号 (admin / admin123)
 * 3. 导入产品分类
 * 4. 从旧版 products-data.js 导入产品数据
 */

import Database from 'better-sqlite3'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { readFileSync, existsSync } from 'fs'
import { hash } from 'bcrypt'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = join(__dirname, '..')
const dbPath = join(rootDir, 'data.db')

console.log('🐻 BEAR ONE - 数据库初始化')
console.log(`📁 数据库路径: ${dbPath}`)

const sqlite = new Database(dbPath)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

// ========== 1. 创建表 ==========
console.log('\n📋 创建数据表...')

const tables = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'sales' CHECK(role IN ('admin', 'sales', 'viewer')),
    phone TEXT,
    email TEXT,
    avatar TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS product_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    icon TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category_id INTEGER NOT NULL REFERENCES product_categories(id),
    sku TEXT,
    spec TEXT,
    color TEXT,
    material TEXT,
    factory_price REAL,
    retail_price REAL,
    unit TEXT NOT NULL DEFAULT '套',
    image TEXT,
    images TEXT,
    description TEXT,
    note TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    client_name TEXT,
    client_phone TEXT,
    client_company TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'in_progress', 'completed', 'archived')),
    user_id INTEGER NOT NULL REFERENCES users(id),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS spaces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL REFERENCES projects(id),
    name TEXT NOT NULL,
    room_type TEXT,
    style TEXT,
    area REAL,
    description TEXT,
    floor_plan TEXT,
    color_plan TEXT,
    render_image TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'generating', 'completed')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS space_products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id INTEGER NOT NULL REFERENCES spaces(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL,
    note TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS generations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id INTEGER NOT NULL REFERENCES spaces(id),
    type TEXT NOT NULL CHECK(type IN ('color_plan', 'render', 'layout')),
    provider TEXT NOT NULL CHECK(provider IN ('openai', 'gemini')),
    prompt TEXT,
    result TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'processing', 'success', 'failed')),
    error_message TEXT,
    duration_ms INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
]

for (const sql of tables) {
  sqlite.exec(sql)
}
console.log('✅ 数据表创建完成')

// ========== 2. 创建默认管理员 ==========
console.log('\n👤 创建默认管理员...')

const existingAdmin = sqlite.prepare('SELECT id FROM users WHERE username = ?').get('admin')
if (!existingAdmin) {
  const hashedPassword = await hash('admin123', 10)
  sqlite.prepare(
    'INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)'
  ).run('admin', hashedPassword, '系统管理员', 'admin')
  console.log('✅ 管理员已创建: admin / admin123')
} else {
  console.log('⏭️  管理员已存在，跳过')
}

// ========== 3. 导入产品分类 ==========
console.log('\n📂 导入产品分类...')

const categories = [
  { name: '班台', slug: 'bantai', icon: 'lucide:monitor', sortOrder: 1 },
  { name: '会议桌', slug: 'meeting-table', icon: 'lucide:users', sortOrder: 2 },
  { name: '办公椅', slug: 'chair', icon: 'lucide:armchair', sortOrder: 3 },
  { name: '工位', slug: 'workstation', icon: 'lucide:grid-3x3', sortOrder: 4 },
  { name: '文件柜', slug: 'cabinet', icon: 'lucide:archive', sortOrder: 5 },
  { name: '沙发', slug: 'sofa', icon: 'lucide:sofa', sortOrder: 6 },
  { name: '茶几', slug: 'coffee-table', icon: 'lucide:coffee', sortOrder: 7 },
]

const insertCategory = sqlite.prepare(
  'INSERT OR IGNORE INTO product_categories (name, slug, icon, sort_order) VALUES (?, ?, ?, ?)'
)

for (const cat of categories) {
  insertCategory.run(cat.name, cat.slug, cat.icon, cat.sortOrder)
}
console.log(`✅ ${categories.length} 个分类已导入`)

// ========== 4. 从旧项目导入产品 ==========
console.log('\n📦 导入产品数据...')

// 尝试读取旧版 products-data.js
const oldProductsPath = join(rootDir, '..', 'products-data.js')
let importedCount = 0

if (existsSync(oldProductsPath)) {
  const content = readFileSync(oldProductsPath, 'utf-8')
  // 提取 JSON 数组
  const match = content.match(/window\.PRODUCT_LIBRARY\s*=\s*(\[[\s\S]*?\]);?\s*$/)
  if (match) {
    try {
      const products = JSON.parse(match[1])

      // 获取分类 ID 映射
      const categoryMap = {}
      const allCats = sqlite.prepare('SELECT id, name FROM product_categories').all()
      for (const c of allCats) {
        categoryMap[c.name] = c.id
      }

      const insertProduct = sqlite.prepare(
        `INSERT OR IGNORE INTO products (name, category_id, spec, color, image, note, unit)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )

      for (const p of products) {
        const catId = categoryMap[p.type]
        if (!catId) {
          console.log(`  ⚠️  跳过: ${p.name} (未知分类: ${p.type})`)
          continue
        }

        // 调整图片路径：旧路径是相对旧项目的，新项目中需要复制
        const imagePath = p.img ? `/images/products/${p.img.replace('assets/products/', '')}` : null

        insertProduct.run(
          p.name,
          catId,
          p.spec || null,
          p.color || null,
          imagePath,
          p.note || null,
          '套'
        )
        importedCount++
      }

      console.log(`✅ ${importedCount} 个产品已导入`)
    } catch (e) {
      console.log(`⚠️  解析产品数据失败: ${e.message}`)
    }
  }
} else {
  console.log('⏭️  未找到旧版产品数据文件，跳过导入')
}

// ========== 完成 ==========
sqlite.close()

console.log('\n🎉 数据库初始化完成！')
console.log('   运行 pnpm dev 启动开发服务器')
console.log('   默认管理员: admin / admin123')
