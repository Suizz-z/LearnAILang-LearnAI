<template>
    <div class="app-container">
        <header-bar v-if="!shouldHideHeader" />
        <router-view />
    </div>
</template>

<script setup>
import HeaderBar from '@/components/HeaderBar.vue';
import { useRoute } from 'vue-router'
import { computed } from 'vue'

const route = useRoute()

const shouldHideHeader = computed(() => {
  return route.meta.hideHeader === true
})
</script>


<style scoped>
.app-container {
  width: 100%;
  height: 100%;
}
</style>
