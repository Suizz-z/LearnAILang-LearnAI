<template>
    
    <div class="common-layout">
        <notes-main />
    </div>
</template>
<script setup>
import NotesMain from '@/components/NotesMain.vue'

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