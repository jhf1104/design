import { writeFile, mkdir } from 'fs/promises'
import { join, extname } from 'path'
import { requireAuth } from '~/server/utils/auth'

const UPLOAD_DIR = join(process.cwd(), 'public/uploads')
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif'])

export default defineEventHandler(async (event) => {
  requireAuth(event)

  const formData = await readMultipartFormData(event)
  if (!formData || formData.length === 0) {
    throw createError({ statusCode: 400, message: '请选择要上传的文件' })
  }

  await mkdir(UPLOAD_DIR, { recursive: true })

  const uploaded: string[] = []

  for (const file of formData) {
    if (!file.filename || !file.data) continue

    // 检查文件大小
    if (file.data.length > MAX_FILE_SIZE) {
      throw createError({ statusCode: 400, message: `文件 ${file.filename} 超过 10MB 限制` })
    }

    // 检查文件类型
    const ext = extname(file.filename).toLowerCase()
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw createError({ statusCode: 400, message: `不支持的文件格式: ${ext}` })
    }

    // 生成唯一文件名
    const timestamp = Date.now()
    const random = Math.random().toString(36).slice(2, 8)
    const safeName = `${timestamp}-${random}${ext}`
    const filePath = join(UPLOAD_DIR, safeName)

    await writeFile(filePath, file.data)
    uploaded.push(`/uploads/${safeName}`)
  }

  return { ok: true, files: uploaded }
})
