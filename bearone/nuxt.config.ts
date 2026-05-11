// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  devtools: { enabled: true },

  modules: [
    '@nuxtjs/tailwindcss',
    'nuxt-icon',
  ],

  tailwindcss: {
    configPath: 'tailwind.config.ts',
  },

  runtimeConfig: {
    // 服务器端环境变量
    jwtSecret: process.env.JWT_SECRET || 'bearone-dev-secret-change-in-production',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    openaiModel: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_IMAGE_MODEL || 'imagen-3.0-generate-002',
    // 公开到客户端的变量
    public: {
      appName: 'BEAR ONE',
      appVersion: '2.0.0',
    },
  },

  app: {
    head: {
      title: 'BEAR ONE - 办公家具方案工作台',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'BEAR ONE 办公家具智能方案生成平台' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      ],
    },
  },

  compatibilityDate: '2024-11-01',
})
