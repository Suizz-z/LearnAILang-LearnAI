<template>
    <div class="common-layout">
        <ProblemHistoryMain />
    </div>
</template>
<script setup>
import ProblemHistoryMain from '@/components/ProblemHistoryMain.vue';

</script>

<style scoped>
.common-layout {
  display: flex;
  flex-direction: column; /* 垂直排列子元素 */
  overflow: hidden; /* 避免整体溢出 */
}

/* 主内容区自动填充剩余空间 */
.main-content {
  flex: 1; /* 占据剩余高度 */
  overflow-y: auto; /* 内容超出时内部滚动，不影响整体 */
}
</style>