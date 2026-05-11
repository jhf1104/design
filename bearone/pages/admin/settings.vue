<template>
  <div class="space-y-6">
    <!-- AI 配置 -->
    <div class="card bg-base-100 shadow-sm">
      <div class="card-body">
        <h2 class="card-title text-base mb-4">
          <Icon name="lucide:brain" class="w-5 h-5" />
          AI 服务配置
        </h2>
        <p class="text-sm text-base-content/60 mb-4">
          配置 AI 图片生成服务的 API 密钥和模型。修改后需要重启服务生效。
        </p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-control">
            <label class="label"><span class="label-text">OpenAI API Key</span></label>
            <input type="password" class="input input-bordered" placeholder="sk-..." disabled value="●●●●●●●●" />
            <label class="label"><span class="label-text-alt text-base-content/40">在 .env 文件中配置</span></label>
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">OpenAI 模型</span></label>
            <input type="text" class="input input-bordered" disabled value="gpt-image-1" />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Gemini API Key</span></label>
            <input type="password" class="input input-bordered" placeholder="配置后显示" disabled value="●●●●●●●●" />
            <label class="label"><span class="label-text-alt text-base-content/40">在 .env 文件中配置</span></label>
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Gemini 模型</span></label>
            <input type="text" class="input input-bordered" disabled value="imagen-3.0-generate-002" />
          </div>
        </div>
      </div>
    </div>

    <!-- 系统信息 -->
    <div class="card bg-base-100 shadow-sm">
      <div class="card-body">
        <h2 class="card-title text-base mb-4">
          <Icon name="lucide:info" class="w-5 h-5" />
          系统信息
        </h2>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p class="text-sm text-base-content/60">版本</p>
            <p class="font-mono text-sm">v2.0.0</p>
          </div>
          <div>
            <p class="text-sm text-base-content/60">框架</p>
            <p class="font-mono text-sm">Nuxt 3</p>
          </div>
          <div>
            <p class="text-sm text-base-content/60">数据库</p>
            <p class="font-mono text-sm">SQLite</p>
          </div>
          <div>
            <p class="text-sm text-base-content/60">运行环境</p>
            <p class="font-mono text-sm">Node.js</p>
          </div>
        </div>
      </div>
    </div>

    <!-- 数据管理 -->
    <div class="card bg-base-100 shadow-sm">
      <div class="card-body">
        <h2 class="card-title text-base mb-4">
          <Icon name="lucide:database" class="w-5 h-5" />
          数据管理
        </h2>
        <div class="flex flex-wrap gap-3">
          <button class="btn btn-sm btn-outline gap-2" disabled>
            <Icon name="lucide:download" class="w-4 h-4" />
            导出数据库
          </button>
          <button class="btn btn-sm btn-outline gap-2" disabled>
            <Icon name="lucide:upload" class="w-4 h-4" />
            导入产品数据
          </button>
          <button class="btn btn-sm btn-outline btn-error gap-2" disabled>
            <Icon name="lucide:trash-2" class="w-4 h-4" />
            清除生成记录
          </button>
        </div>
        <p class="text-xs text-base-content/40 mt-2">高级操作将在后续版本开放</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
</script>
