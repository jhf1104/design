<template>
  <div class="min-h-screen bg-primary text-primary-content">
    <!-- Header -->
    <header class="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-primary/90 border-b border-white/5">
      <div class="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <span class="font-black text-lg tracking-tight">BEAR ONE</span>
        <nav class="hidden md:flex items-center gap-8 text-sm">
          <a href="#products" class="opacity-70 hover:opacity-100 transition">产品</a>
          <a href="#scenes" class="opacity-70 hover:opacity-100 transition">场景</a>
          <a href="#service" class="opacity-70 hover:opacity-100 transition">服务</a>
          <a href="#contact" class="opacity-70 hover:opacity-100 transition">联系</a>
        </nav>
        <NuxtLink to="/auth/login" class="btn btn-sm btn-secondary">
          进入工作台
        </NuxtLink>
      </div>
    </header>

    <!-- Hero -->
    <section class="pt-32 pb-20 px-6">
      <div class="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
        <div>
          <p class="text-secondary font-medium text-sm mb-4 tracking-wide uppercase">Office furniture, simplified.</p>
          <h1 class="text-4xl lg:text-6xl font-black leading-tight mb-6">
            更简单的方案，<br />更快速的成交。
          </h1>
          <p class="text-lg opacity-70 leading-relaxed mb-8 max-w-lg">
            为办公空间提供班台、文件柜、工位、会议桌与接待家具。
            AI 驱动的方案生成，让业务员 10 分钟完成专业提案。
          </p>
          <div class="flex gap-4">
            <a href="#contact" class="btn btn-secondary btn-lg">咨询方案</a>
            <a href="#products" class="btn btn-outline btn-lg border-white/20 text-white hover:bg-white/10">了解产品</a>
          </div>
        </div>
        <div class="relative">
          <div class="aspect-[4/3] bg-white/5 rounded-2xl border border-white/10 flex items-center justify-center">
            <span class="text-6xl opacity-20">BO</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Products Section -->
    <section id="products" class="py-20 px-6 bg-base-100 text-base-content">
      <div class="max-w-7xl mx-auto">
        <p class="text-accent font-medium text-sm mb-2 tracking-wide uppercase">Products</p>
        <h2 class="text-3xl font-bold mb-12">产品系列</h2>
        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          <div v-for="cat in categories" :key="cat.slug" class="group cursor-pointer">
            <div class="aspect-square bg-base-200 rounded-xl flex items-center justify-center mb-3 group-hover:bg-base-300 transition">
              <Icon :name="cat.icon" class="w-12 h-12 opacity-40 group-hover:opacity-70 transition" />
            </div>
            <h3 class="font-medium">{{ cat.name }}</h3>
            <p class="text-sm opacity-60">{{ cat.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Service Section -->
    <section id="service" class="py-20 px-6 bg-base-200 text-base-content">
      <div class="max-w-7xl mx-auto text-center">
        <p class="text-accent font-medium text-sm mb-2 tracking-wide uppercase">Service</p>
        <h2 class="text-3xl font-bold mb-4">AI 智能方案</h2>
        <p class="text-base-content/60 max-w-2xl mx-auto mb-12">
          上传平面图、选择产品、一键生成彩平图和 3D 效果图，10 分钟完成传统 2 天的工作。
        </p>
        <div class="grid md:grid-cols-3 gap-8">
          <div class="card bg-base-100">
            <div class="card-body items-center text-center">
              <div class="w-12 h-12 bg-secondary/20 rounded-xl flex items-center justify-center mb-2">
                <Icon name="lucide:upload" class="w-6 h-6 text-secondary" />
              </div>
              <h3 class="font-bold">上传平面图</h3>
              <p class="text-sm opacity-60">CAD 截图或手绘平面图作为空间依据</p>
            </div>
          </div>
          <div class="card bg-base-100">
            <div class="card-body items-center text-center">
              <div class="w-12 h-12 bg-accent/20 rounded-xl flex items-center justify-center mb-2">
                <Icon name="lucide:wand-2" class="w-6 h-6 text-accent" />
              </div>
              <h3 class="font-bold">AI 生成方案</h3>
              <p class="text-sm opacity-60">智能生成彩平图、布局草图和效果图</p>
            </div>
          </div>
          <div class="card bg-base-100">
            <div class="card-body items-center text-center">
              <div class="w-12 h-12 bg-info/20 rounded-xl flex items-center justify-center mb-2">
                <Icon name="lucide:file-output" class="w-6 h-6 text-info" />
              </div>
              <h3 class="font-bold">导出交付</h3>
              <p class="text-sm opacity-60">一键导出 PPT 方案和 Excel 报价单</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Contact Section -->
    <section id="contact" class="py-20 px-6 bg-primary text-primary-content">
      <div class="max-w-3xl mx-auto text-center">
        <h2 class="text-3xl font-bold mb-4">联系我们</h2>
        <p class="opacity-70 mb-8">获取产品报价或定制方案，请联系我们的业务团队。</p>
        <div class="flex flex-col sm:flex-row gap-4 justify-center">
          <a href="tel:400-000-0000" class="btn btn-secondary btn-lg gap-2">
            <Icon name="lucide:phone" class="w-5 h-5" />
            400-000-0000
          </a>
          <a href="mailto:sales@bearone.cn" class="btn btn-outline btn-lg border-white/20 text-white gap-2">
            <Icon name="lucide:mail" class="w-5 h-5" />
            sales@bearone.cn
          </a>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="py-8 px-6 border-t border-white/10 text-center">
      <p class="text-sm opacity-40">&copy; 2024 BEAR ONE. All rights reserved.</p>
    </footer>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'default' })

const categories = [
  { name: '班台', slug: 'bantai', icon: 'lucide:monitor', desc: '总裁/经理办公桌' },
  { name: '会议桌', slug: 'meeting', icon: 'lucide:users', desc: '各尺寸会议桌' },
  { name: '办公椅', slug: 'chair', icon: 'lucide:armchair', desc: '人体工学座椅' },
  { name: '工位', slug: 'workstation', icon: 'lucide:grid-3x3', desc: '多人组合工位' },
  { name: '文件柜', slug: 'cabinet', icon: 'lucide:archive', desc: '储物/衣柜/书柜' },
  { name: '沙发', slug: 'sofa', icon: 'lucide:sofa', desc: '接待/休闲沙发' },
  { name: '茶几', slug: 'coffee-table', icon: 'lucide:coffee', desc: '方茶几/长茶几' },
  { name: '配件', slug: 'accessory', icon: 'lucide:puzzle', desc: '活动柜/线槽等' },
]
</script>
