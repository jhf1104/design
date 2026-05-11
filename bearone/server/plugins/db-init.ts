import Database from 'better-sqlite3'
import { join } from 'path'
import { hashSync } from 'bcrypt'

/**
 * Nitro 插件：服务启动时自动初始化数据库
 * 确保表存在 + 默认管理员账号
 */
export default defineNitroPlugin(() => {
  const dbPath = join(process.cwd(), 'data.db')
  const sqlite = new Database(dbPath)

  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')

  // 创建核心表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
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
    );

    CREATE TABLE IF NOT EXISTS product_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      icon TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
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
    );

    CREATE TABLE IF NOT EXISTS projects (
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
    );

    CREATE TABLE IF NOT EXISTS spaces (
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
    );

    CREATE TABLE IF NOT EXISTS space_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL REFERENCES spaces(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL,
      note TEXT
    );

    CREATE TABLE IF NOT EXISTS generations (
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
    );
  `)

  // 确保默认管理员存在
  const admin = sqlite.prepare('SELECT id FROM users WHERE username = ?').get('admin')
  if (!admin) {
    const hashedPassword = hashSync('admin123', 10)
    sqlite.prepare(
      'INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)'
    ).run('admin', hashedPassword, '系统管理员', 'admin')
    console.log('[DB] 默认管理员已创建: admin / admin123')
  }

  sqlite.close()
  console.log('[DB] 数据库初始化完成')
})
