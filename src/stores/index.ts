// ============================================================
// Pinia 实例
// 说明：为满足桌面端打包约束，持久化统一通过 utils/storage 手动实现
// （见 stores/modules/app.ts、stores/modules/user.ts），
// 不依赖任何浏览器专属存储 API，后续替换存储实现即可。
// ============================================================
import { createPinia } from 'pinia'

const pinia = createPinia()

export default pinia
