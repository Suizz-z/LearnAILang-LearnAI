<template>
    
    <div class="common-layout">
        <ProblemMain />
    </div>
</template>
<script setup>
import ProblemMain from '@/components/ProblemMain.vue'

</script>

<style scoped>
.common-layout {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.main-content {
  flex: 1;
  overflow-y: auto;
}
</style>