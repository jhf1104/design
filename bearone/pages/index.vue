<template>
  <div class="min-h-screen">
    <!-- Header -->
    <header class="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-[#0d0d0d]/80 border-b border-white/[0.04]">
      <div class="max-w-7xl mx-auto px-8 h-20 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 bg-[#c8a45c] rounded-md flex items-center justify-center">
            <span class="text-xs font-black text-[#0d0d0d]">B</span>
          </div>
          <span class="font-bold text-white text-base tracking-tight">BEAR ONE</span>
        </div>
        <nav class="hidden md:flex items-center gap-10 text-[13px] font-medium">
          <a href="#products" class="text-white/50 hover:text-white transition-colors duration-300">产品</a>
          <a href="#scenes" class="text-white/50 hover:text-white transition-colors duration-300">空间</a>
          <a href="#process" class="text-white/50 hover:text-white transition-colors duration-300">服务流程</a>
          <a href="#about" class="text-white/50 hover:text-white transition-colors duration-300">关于</a>
        </nav>
        <NuxtLink to="/auth/login" class="px-5 py-2.5 bg-white text-[#0d0d0d] text-xs font-bold rounded-md hover:bg-[#c8a45c] hover:text-[#0d0d0d] transition-all duration-300">
          进入工作台
        </NuxtLink>
      </div>
    </header>

    <!-- Hero Section -->
    <section class="relative min-h-screen flex items-center bg-[#0d0d0d] overflow-hidden">
      <!-- 背景装饰 -->
      <div class="absolute inset-0">
        <div class="absolute top-1/4 right-1/4 w-[600px] h-[600px] bg-[#c8a45c]/[0.03] rounded-full blur-[120px]"></div>
        <div class="absolute bottom-1/4 left-1/6 w-[400px] h-[400px] bg-white/[0.02] rounded-full blur-[100px]"></div>
      </div>

      <div class="relative max-w-7xl mx-auto px-8 py-32 w-full">
        <div class="grid lg:grid-cols-12 gap-16 items-center">
          <!-- 左侧文案 -->
          <div class="lg:col-span-7">
            <div class="inline-flex items-center gap-2 px-3 py-1.5 bg-white/[0.06] border border-white/[0.08] rounded-full mb-8">
              <div class="w-1.5 h-1.5 bg-[#c8a45c] rounded-full"></div>
              <span class="text-[11px] text-white/60 font-medium tracking-wider uppercase">Since 2015 · 专注办公空间家具</span>
            </div>

            <h1 class="text-[clamp(2.5rem,5vw,4.5rem)] font-black text-white leading-[1.1] mb-8 tracking-tight">
              让每一间办公室，<br/>
              <span class="text-[#c8a45c]">都值得被认真对待。</span>
            </h1>

            <p class="text-lg text-white/45 leading-relaxed mb-10 max-w-xl">
              从班台到工位，从会议室到接待区。我们为企业提供完整的办公家具解决方案，用克制的设计和可靠的品质，打造高效而有温度的工作环境。
            </p>

            <div class="flex flex-wrap gap-4">
              <a href="#contact" class="group inline-flex items-center gap-2 px-7 py-4 bg-[#c8a45c] text-[#0d0d0d] font-bold text-sm rounded-lg hover:bg-[#d4b06a] transition-all duration-300">
                免费获取方案
                <svg class="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/></svg>
              </a>
              <a href="#products" class="inline-flex items-center gap-2 px-7 py-4 border border-white/15 text-white/80 font-medium text-sm rounded-lg hover:bg-white/[0.05] hover:border-white/25 transition-all duration-300">
                浏览产品系列
              </a>
            </div>

            <!-- 数据亮点 -->
            <div class="flex gap-12 mt-16 pt-8 border-t border-white/[0.06]">
              <div>
                <div class="text-2xl font-black text-white">800<span class="text-[#c8a45c]">+</span></div>
                <div class="text-xs text-white/40 mt-1">服务企业</div>
              </div>
              <div>
                <div class="text-2xl font-black text-white">50<span class="text-[#c8a45c]">+</span></div>
                <div class="text-xs text-white/40 mt-1">产品系列</div>
              </div>
              <div>
                <div class="text-2xl font-black text-white">9<span class="text-[#c8a45c]">年</span></div>
                <div class="text-xs text-white/40 mt-1">行业经验</div>
              </div>
            </div>
          </div>

          <!-- 右侧视觉 -->
          <div class="lg:col-span-5 hidden lg:block">
            <div class="relative">
              <div class="aspect-[3/4] bg-gradient-to-br from-white/[0.04] to-white/[0.01] rounded-2xl border border-white/[0.06] overflow-hidden flex items-center justify-center">
                <div class="text-center">
                  <div class="text-7xl font-black text-white/[0.06] mb-4">BO</div>
                  <div class="text-xs text-white/20 tracking-widest uppercase">Bear One Furniture</div>
                </div>
              </div>
              <!-- 浮动卡片装饰 -->
              <div class="absolute -bottom-4 -left-4 px-4 py-3 bg-white/[0.06] backdrop-blur-md border border-white/[0.08] rounded-xl">
                <div class="text-xs text-white/60">AI 方案生成</div>
                <div class="text-sm font-bold text-white mt-0.5">10 分钟交付</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 滚动指示 -->
      <div class="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <span class="text-[10px] text-white/30 tracking-widest uppercase">Scroll</span>
        <div class="w-px h-8 bg-gradient-to-b from-white/30 to-transparent"></div>
      </div>
    </section>

    <!-- Products Section -->
    <section id="products" class="py-28 px-8 bg-[#faf9f6]">
      <div class="max-w-7xl mx-auto">
        <div class="flex items-end justify-between mb-16">
          <div>
            <p class="text-[11px] text-[#c8a45c] font-bold tracking-widest uppercase mb-3">Product Lines</p>
            <h2 class="text-4xl font-black text-[#1a1a1a] tracking-tight">产品系列</h2>
            <p class="text-base text-[#1a1a1a]/50 mt-3 max-w-md">覆盖办公全场景的产品矩阵，从个人办公到公共空间，一站式配齐。</p>
          </div>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-5">
          <div v-for="cat in categories" :key="cat.slug"
               class="group relative bg-white rounded-2xl p-6 border border-[#1a1a1a]/[0.04] hover:border-[#c8a45c]/30 hover:shadow-[0_20px_60px_-15px_rgba(0,0,0,0.08)] transition-all duration-500 cursor-pointer">
            <div class="w-11 h-11 bg-[#1a1a1a]/[0.04] group-hover:bg-[#c8a45c]/10 rounded-xl flex items-center justify-center mb-5 transition-colors duration-300">
              <Icon :name="cat.icon" class="w-5 h-5 text-[#1a1a1a]/40 group-hover:text-[#c8a45c] transition-colors duration-300" />
            </div>
            <h3 class="font-bold text-[#1a1a1a] text-sm mb-1">{{ cat.name }}</h3>
            <p class="text-xs text-[#1a1a1a]/40">{{ cat.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Scenes Section -->
    <section id="scenes" class="py-28 px-8 bg-[#1a1a1a]">
      <div class="max-w-7xl mx-auto">
        <div class="text-center mb-16">
          <p class="text-[11px] text-[#c8a45c] font-bold tracking-widest uppercase mb-3">Space Solutions</p>
          <h2 class="text-4xl font-black text-white tracking-tight">一站式空间方案</h2>
          <p class="text-base text-white/40 mt-3 max-w-lg mx-auto">不只卖家具，更提供完整的办公空间规划。从平面布局到效果呈现，帮你搞定全流程。</p>
        </div>

        <div class="grid md:grid-cols-3 gap-6">
          <div v-for="scene in scenes" :key="scene.title"
               class="group relative bg-white/[0.03] border border-white/[0.06] rounded-2xl p-8 hover:bg-white/[0.05] hover:border-[#c8a45c]/20 transition-all duration-500">
            <div class="w-12 h-12 bg-[#c8a45c]/10 rounded-xl flex items-center justify-center mb-6">
              <Icon :name="scene.icon" class="w-6 h-6 text-[#c8a45c]" />
            </div>
            <h3 class="text-lg font-bold text-white mb-2">{{ scene.title }}</h3>
            <p class="text-sm text-white/40 leading-relaxed">{{ scene.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Process Section -->
    <section id="process" class="py-28 px-8 bg-[#faf9f6]">
      <div class="max-w-7xl mx-auto">
        <div class="text-center mb-16">
          <p class="text-[11px] text-[#c8a45c] font-bold tracking-widest uppercase mb-3">How It Works</p>
          <h2 class="text-4xl font-black text-[#1a1a1a] tracking-tight">AI 驱动，快速交付</h2>
          <p class="text-base text-[#1a1a1a]/50 mt-3 max-w-lg mx-auto">传统方案需要 2-3 天，我们的 AI 工具让业务员 10 分钟完成专业级提案。</p>
        </div>

        <div class="grid md:grid-cols-4 gap-8">
          <div v-for="(step, i) in steps" :key="i" class="text-center">
            <div class="relative inline-flex items-center justify-center w-16 h-16 bg-[#1a1a1a] rounded-2xl mb-5">
              <span class="text-[#c8a45c] font-black text-lg">{{ String(i + 1).padStart(2, '0') }}</span>
            </div>
            <h3 class="font-bold text-[#1a1a1a] text-sm mb-2">{{ step.title }}</h3>
            <p class="text-xs text-[#1a1a1a]/45 leading-relaxed">{{ step.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- About / Trust Section -->
    <section id="about" class="py-28 px-8 bg-white">
      <div class="max-w-7xl mx-auto">
        <div class="grid lg:grid-cols-2 gap-20 items-center">
          <div>
            <p class="text-[11px] text-[#c8a45c] font-bold tracking-widest uppercase mb-3">About Us</p>
            <h2 class="text-4xl font-black text-[#1a1a1a] tracking-tight mb-6">为什么选择我们</h2>
            <p class="text-base text-[#1a1a1a]/50 leading-relaxed mb-8">
              9 年专注办公家具领域，我们深知每一间办公室的需求都不同。从材料选择到空间规划，我们用专业和耐心，帮每一位客户找到最合适的方案。
            </p>
            <div class="space-y-4">
              <div v-for="point in trustPoints" :key="point.title" class="flex items-start gap-4">
                <div class="w-8 h-8 bg-[#c8a45c]/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                  <Icon :name="point.icon" class="w-4 h-4 text-[#c8a45c]" />
                </div>
                <div>
                  <h4 class="font-bold text-sm text-[#1a1a1a]">{{ point.title }}</h4>
                  <p class="text-xs text-[#1a1a1a]/45 mt-0.5">{{ point.desc }}</p>
                </div>
              </div>
            </div>
          </div>
          <div class="hidden lg:block">
            <div class="aspect-square bg-[#faf9f6] rounded-3xl border border-[#1a1a1a]/[0.04] flex items-center justify-center">
              <div class="text-center">
                <div class="text-8xl font-black text-[#1a1a1a]/[0.04]">BO</div>
                <div class="text-xs text-[#1a1a1a]/20 tracking-widest uppercase mt-2">Est. 2015</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- CTA / Contact Section -->
    <section id="contact" class="py-28 px-8 bg-[#0d0d0d]">
      <div class="max-w-4xl mx-auto text-center">
        <h2 class="text-4xl lg:text-5xl font-black text-white tracking-tight mb-5">
          准备好升级你的<span class="text-[#c8a45c]">办公空间</span>了吗？
        </h2>
        <p class="text-base text-white/40 mb-10 max-w-lg mx-auto">
          无论是整层办公室规划，还是单间总经理室配置，我们都能提供专业方案。现在联系我们，获取免费报价。
        </p>
        <div class="flex flex-col sm:flex-row gap-4 justify-center">
          <a href="tel:400-000-0000" class="inline-flex items-center justify-center gap-3 px-8 py-4 bg-[#c8a45c] text-[#0d0d0d] font-bold text-sm rounded-lg hover:bg-[#d4b06a] transition-all duration-300">
            <Icon name="lucide:phone" class="w-4 h-4" />
            400-000-0000
          </a>
          <a href="mailto:sales@bearone.cn" class="inline-flex items-center justify-center gap-3 px-8 py-4 border border-white/15 text-white/80 font-medium text-sm rounded-lg hover:bg-white/[0.05] transition-all duration-300">
            <Icon name="lucide:mail" class="w-4 h-4" />
            sales@bearone.cn
          </a>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="py-12 px-8 bg-[#0d0d0d] border-t border-white/[0.04]">
      <div class="max-w-7xl mx-auto">
        <div class="flex flex-col md:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <div class="w-6 h-6 bg-[#c8a45c] rounded flex items-center justify-center">
              <span class="text-[8px] font-black text-[#0d0d0d]">B</span>
            </div>
            <span class="text-sm font-bold text-white/60">BEAR ONE</span>
          </div>
          <p class="text-xs text-white/25">&copy; 2015 - 2025 BEAR ONE 熊一系统家具. All rights reserved.</p>
        </div>
      </div>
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

const scenes = [
  { title: '总经理办公室', icon: 'lucide:crown', desc: '沉稳大气的独立空间，班台+书柜+沙发组合，彰显企业格调。' },
  { title: '开放办公区', icon: 'lucide:layout-grid', desc: '高效的工位布局方案，兼顾协作与私密，提升团队生产力。' },
  { title: '会议/接待区', icon: 'lucide:message-square', desc: '专业的会议桌椅搭配，从 4 人小会议到 20 人大会议室一步到位。' },
]

const steps = [
  { title: '上传平面图', desc: 'CAD 截图或手绘草图，作为空间规划的几何依据' },
  { title: '选择产品', desc: '从产品库中选择合适的家具，配置数量和颜色' },
  { title: 'AI 生成方案', desc: '智能生成彩平图、效果图，实时预览空间效果' },
  { title: '导出交付', desc: '一键导出 PPT 方案和 Excel 报价单，直接给客户' },
]

const trustPoints = [
  { title: '工厂直供', icon: 'lucide:factory', desc: '自有生产线，去掉中间环节，性价比更高' },
  { title: '免费设计', icon: 'lucide:palette', desc: '专业设计师团队，免费出效果图和布局方案' },
  { title: '质保五年', icon: 'lucide:shield-check', desc: '核心产品五年质保，售后无忧' },
  { title: '快速交付', icon: 'lucide:truck', desc: '常规产品 7-15 天交付，急单可加急处理' },
]
</script>
