<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
// 应用初始化：恢复登录状态
const { init } = useAuth()
onMounted(() => {
  init()
})
</script>
