<template>
    
    <div class="common-layout main-content">
        <router-view />
    </div>
</template>
<script setup>
</script>

<style scoped>
.common-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

/* 主内容区自动填充剩余空间 */
.main-content {
  flex: 1; /* 占据剩余高度 */
  overflow-y: auto; /* 内容超出时内部滚动，不影响整体 */
}
</style>