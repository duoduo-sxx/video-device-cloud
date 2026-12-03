import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@/assets/styles/index.scss'

import App from './App.vue'
import router from './router'
import { setupRouterGuard } from '@/router/guard'
import pinia from './stores'
import { setupDirectives } from './directives/permission'

const app = createApp(App)

// 全局注册 Element Plus 图标（<el-icon><Odometer /></el-icon> 可直接使用）
Object.entries(ElementPlusIconsVue).forEach(([key, component]) => {
  app.component(key, component)
})

app.use(pinia)
// 显式注入 router 实例（避免 guard 与 router 的循环依赖导致 TDZ）
setupRouterGuard(router)
app.use(router)
app.use(ElementPlus, { locale: zhCn, size: 'default', zIndex: 3000 })
setupDirectives(app)

app.mount('#app')

// 移除首屏加载动画
const loading = document.getElementById('app-loading')
if (loading) loading.remove()
