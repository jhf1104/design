# BEAR ONE - 办公家具方案工作台 v2.0

基于 Nuxt 3 全栈重写的办公家具智能方案生成平台。

## 快速开始

```bash
# 1. 安装依赖
pnpm install

# 2. 复制环境变量
cp .env.example .env
# 编辑 .env 填入 AI API Key

# 3. 初始化数据库（导入旧产品数据）
node scripts/seed.mjs

# 4. 启动开发服务器
pnpm dev
```

打开 http://localhost:3000

**默认管理员账号**: `admin` / `admin123`

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vue 3 + Nuxt 3 |
| 样式 | Tailwind CSS + daisyUI |
| 后端 | Nitro (Nuxt Server) |
| 数据库 | SQLite + Drizzle ORM |
| AI | OpenAI + Google Gemini |
| 文件生成 | pptxgenjs + ExcelJS |

## 目录结构

```
bearone/
├── pages/              页面（自动路由）
│   ├── index.vue       品牌首页
│   ├── auth/login.vue  登录页
│   ├── workspace/      方案工作台
│   └── admin/          CMS 管理后台
├── server/             后端代码
│   ├── api/            API 接口
│   ├── db/             数据库定义
│   ├── plugins/        服务启动插件
│   └── utils/          工具函数
├── components/         Vue 组件
├── composables/        可复用逻辑
├── public/             静态文件
└── scripts/            脚本工具
```

## 功能模块

- ✅ 用户认证（JWT）
- ✅ 产品 CMS（增删改查）
- ✅ 分类管理
- ✅ 用户管理
- ✅ 品牌首页
- 🚧 方案工作台（Phase 2）
- 🚧 AI 图片生成（Phase 3）
- 🚧 PPT/Excel 导出（Phase 4）

## 部署

```bash
# 构建生产版本
pnpm build

# 启动
node .output/server/index.mjs
```
