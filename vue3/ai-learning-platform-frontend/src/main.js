import './assets/main.css'

import { createApp } from 'vue'
import App from './App.vue'
import router from '@/router/index'
import { useAuthStore } from '@/store/user'
import axios from 'axios'
import VueAxios from 'vue-axios'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import 'element-plus/dist/index.css'
import ElementPlusX from 'vue-element-plus-x';


const pinia = createPinia()

const app = createApp(App);
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}
app.use(router);
app.use(VueAxios,axios);
app.use(pinia);
app.use(ElementPlus);
app.use(ElementPlusX);
const store = useAuthStore()
app.mount('#app');
