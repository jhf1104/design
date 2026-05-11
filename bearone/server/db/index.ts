import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { join } from 'path'
import * as schema from './schema'
import * as relations from './relations'

const dbPath = join(process.cwd(), 'data.db')
const sqlite = new Database(dbPath)

// 启用 WAL 模式，提升并发性能
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema: { ...schema, ...relations } })
export { schema }
