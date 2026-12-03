// ============================================================
// 路由定义
// ============================================================
import type { RouteRecordRaw } from 'vue-router'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import BlankLayout from '@/layouts/BlankLayout.vue'

/** 全部角色（用于不需要限制的菜单） */
const ALL = [
  'SUPER_ADMIN', 'SYS_ADMIN', 'TEST_ENGINEER', 'FIRMWARE_ENGINEER',
  'SUPPORT_ENGINEER', 'SERVICE_DESK', 'FIELD_ENGINEER', 'OPERATOR', 'CUSTOMER'
]

export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', hidden: true }
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/403.vue'),
    meta: { title: '无访问权限', hidden: true }
  },
  {
    path: '/redirect/:pathMatch(.*)*',
    name: 'Redirect',
    component: () => import('@/views/redirect/index.vue'),
    meta: { title: '跳转中', hidden: true }
  }
]

export const asyncRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: DefaultLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '工作台', icon: 'Odometer', menuId: 'M0100', affix: true, roles: ALL }
      }
    ]
  },
  // ---------------- 设备资产管理 ----------------
  {
    path: '/device',
    component: DefaultLayout,
    redirect: '/device/list',
    meta: { title: '设备资产管理', icon: 'Cpu', menuId: 'M0200' },
    children: [
      {
        path: 'list',
        name: 'DeviceList',
        component: () => import('@/views/device/list.vue'),
        meta: { title: '设备台账', icon: 'List', menuId: 'M0201', keepAlive: true, roles: ALL }
      },
      {
        path: 'detail/:id',
        name: 'DeviceDetail',
        component: () => import('@/views/device/detail.vue'),
        meta: { title: '设备详情', hidden: true, activeMenu: '/device/list', menuId: 'M0201', roles: ALL }
      },
      {
        path: 'monitor',
        name: 'DeviceMonitor',
        component: () => import('@/views/device/monitor.vue'),
        meta: { title: '设备监控', icon: 'Monitor', menuId: 'M0202', keepAlive: true, roles: ALL }
      },
      {
        path: 'group',
        name: 'DeviceGroup',
        component: () => import('@/views/device/group.vue'),
        meta: { title: '分组与标签', icon: 'FolderOpened', menuId: 'M0203', roles: ['SUPER_ADMIN', 'SYS_ADMIN', 'FIRMWARE_ENGINEER', 'TEST_ENGINEER'] }
      },
      {
        path: 'config',
        name: 'DeviceConfig',
        component: () => import('@/views/device/config.vue'),
        meta: { title: '远程配置', icon: 'Setting', menuId: 'M0204', roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER', 'SUPPORT_ENGINEER'] }
      }
    ]
  },
  // ---------------- 固件与 OTA ----------------
  {
    path: '/firmware',
    component: DefaultLayout,
    redirect: '/firmware/version',
    meta: { title: '固件与 OTA 管理', icon: 'Files', menuId: 'M0300' },
    children: [
      {
        path: 'version',
        name: 'FirmwareVersion',
        component: () => import('@/views/firmware/version-list.vue'),
        meta: { title: '固件版本库', icon: 'Document', menuId: 'M0301', keepAlive: true, roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER', 'OPERATOR', 'TEST_ENGINEER'] }
      },
      {
        path: 'version-detail/:id',
        name: 'FirmwareDetail',
        component: () => import('@/views/firmware/version-detail.vue'),
        meta: { title: '固件详情', hidden: true, activeMenu: '/firmware/version', menuId: 'M0301', roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER', 'OPERATOR', 'TEST_ENGINEER'] }
      },
      {
        path: 'compare',
        name: 'FirmwareCompare',
        component: () => import('@/views/firmware/version-compare.vue'),
        meta: { title: '版本对比', icon: 'Switch', menuId: 'M0303', roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER', 'OPERATOR'] }
      },
      {
        path: 'ota',
        name: 'OtaList',
        component: () => import('@/views/firmware/ota-list.vue'),
        meta: { title: 'OTA 任务', icon: 'Upload', menuId: 'M0302', keepAlive: true, roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER', 'OPERATOR'] }
      },
      {
        path: 'ota-create',
        name: 'OtaCreate',
        component: () => import('@/views/firmware/ota-create.vue'),
        meta: { title: '创建 OTA 任务', hidden: true, activeMenu: '/firmware/ota', menuId: 'M0302', roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER'] }
      },
      {
        path: 'ota-detail/:id',
        name: 'OtaDetail',
        component: () => import('@/views/firmware/ota-detail.vue'),
        meta: { title: 'OTA 任务详情', hidden: true, activeMenu: '/firmware/ota', menuId: 'M0302', roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER', 'OPERATOR'] }
      },
      {
        path: 'records',
        name: 'UpgradeRecords',
        component: () => import('@/views/firmware/upgrade-records.vue'),
        meta: { title: '升级记录', icon: 'Tickets', menuId: 'M0303', keepAlive: true, roles: ['SUPER_ADMIN', 'FIRMWARE_ENGINEER', 'OPERATOR', 'SUPPORT_ENGINEER'] }
      }
    ]
  },
  // ---------------- 终端与兼容性 ----------------
  {
    path: '/terminal',
    component: DefaultLayout,
    redirect: '/terminal/matrix',
    meta: { title: '终端与兼容性', icon: 'Connection', menuId: 'M0400' },
    children: [
      {
        path: 'type',
        name: 'TerminalType',
        component: () => import('@/views/terminal/type-list.vue'),
        meta: { title: '终端类型', icon: 'Grid', menuId: 'M0401', roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'SYS_ADMIN'] }
      },
      {
        path: 'model',
        name: 'TerminalModel',
        component: () => import('@/views/terminal/model-list.vue'),
        meta: { title: '终端机型库', icon: 'Iphone', menuId: 'M0402', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'SYS_ADMIN'] }
      },
      {
        path: 'os',
        name: 'OsVersion',
        component: () => import('@/views/terminal/os-list.vue'),
        meta: { title: '系统版本库', icon: 'Platform', menuId: 'M0403', roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'SYS_ADMIN'] }
      },
      {
        path: 'matrix',
        name: 'CompatMatrix',
        component: () => import('@/views/terminal/matrix.vue'),
        meta: { title: '兼容性矩阵', icon: 'Grid', menuId: 'M0404', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'OPERATOR', 'FIRMWARE_ENGINEER'] }
      },
      {
        path: 'record',
        name: 'CompatRecord',
        component: () => import('@/views/terminal/compat-record.vue'),
        meta: { title: '兼容性记录', icon: 'Memo', menuId: 'M0405', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'OPERATOR', 'FIRMWARE_ENGINEER'] }
      }
    ]
  },
  // ---------------- 兼容性测试 ----------------
  {
    path: '/test',
    component: DefaultLayout,
    redirect: '/test/plan',
    meta: { title: '兼容性测试', icon: 'Notebook', menuId: 'M0500' },
    children: [
      {
        path: 'plan',
        name: 'TestPlan',
        component: () => import('@/views/test/plan-list.vue'),
        meta: { title: '测试计划', icon: 'Calendar', menuId: 'M0501', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER'] }
      },
      {
        path: 'plan-detail/:id',
        name: 'TestPlanDetail',
        component: () => import('@/views/test/plan-detail.vue'),
        meta: { title: '测试计划详情', hidden: true, activeMenu: '/test/plan', menuId: 'M0501', roles: ['SUPER_ADMIN', 'TEST_ENGINEER'] }
      },
      {
        path: 'execute/:id',
        name: 'TestExecute',
        component: () => import('@/views/test/execute.vue'),
        meta: { title: '用例执行', hidden: true, activeMenu: '/test/plan', menuId: 'M0501', roles: ['SUPER_ADMIN', 'TEST_ENGINEER'] }
      },
      {
        path: 'case',
        name: 'TestCase',
        component: () => import('@/views/test/case-list.vue'),
        meta: { title: '测试用例库', icon: 'DocumentChecked', menuId: 'M0502', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER'] }
      },
      {
        path: 'execution',
        name: 'TestExecution',
        component: () => import('@/views/test/execution-list.vue'),
        meta: { title: '执行记录', icon: 'Finished', menuId: 'M0503', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'OPERATOR'] }
      },
      {
        path: 'defect',
        name: 'TestDefect',
        component: () => import('@/views/test/defect-list.vue'),
        meta: { title: '缺陷管理', icon: 'Warning', menuId: 'M0504', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'FIRMWARE_ENGINEER'] }
      },
      {
        path: 'report',
        name: 'TestReport',
        component: () => import('@/views/test/report-list.vue'),
        meta: { title: '测试报告', icon: 'DataAnalysis', menuId: 'M0505', keepAlive: true, roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'OPERATOR'] }
      },
      {
        path: 'report-detail/:id',
        name: 'TestReportDetail',
        component: () => import('@/views/test/report-detail.vue'),
        meta: { title: '测试报告详情', hidden: true, activeMenu: '/test/report', menuId: 'M0505', roles: ['SUPER_ADMIN', 'TEST_ENGINEER', 'OPERATOR'] }
      }
    ]
  },
  // ---------------- 技术服务与工单 ----------------
  {
    path: '/service',
    component: DefaultLayout,
    redirect: '/service/workorder',
    meta: { title: '技术服务与工单', icon: 'Service', menuId: 'M0600' },
    children: [
      {
        path: 'workorder',
        name: 'WorkorderList',
        component: () => import('@/views/service/workorder-list.vue'),
        meta: { title: '工单管理', icon: 'Tickets', menuId: 'M0601', keepAlive: true, roles: ALL }
      },
      {
        path: 'workorder-detail/:id',
        name: 'WorkorderDetail',
        component: () => import('@/views/service/workorder-detail.vue'),
        meta: { title: '工单详情', hidden: true, activeMenu: '/service/workorder', menuId: 'M0601', roles: ALL }
      },
      {
        path: 'sla',
        name: 'SlaManage',
        component: () => import('@/views/service/sla.vue'),
        meta: { title: 'SLA 管理', icon: 'Timer', menuId: 'M0602', roles: ['SUPER_ADMIN', 'SERVICE_DESK', 'SUPPORT_ENGINEER'] }
      },
      {
        path: 'remote',
        name: 'RemoteAssist',
        component: () => import('@/views/service/remote.vue'),
        meta: { title: '远程协助', icon: 'Monitor', menuId: 'M0603', keepAlive: true, roles: ['SUPER_ADMIN', 'SUPPORT_ENGINEER', 'FIELD_ENGINEER'] }
      },
      {
        path: 'knowledge',
        name: 'KnowledgeList',
        component: () => import('@/views/service/knowledge-list.vue'),
        meta: { title: '服务知识库', icon: 'Reading', menuId: 'M0604', keepAlive: true, roles: ALL }
      },
      {
        path: 'knowledge-detail/:id',
        name: 'KnowledgeDetail',
        component: () => import('@/views/service/knowledge-detail.vue'),
        meta: { title: '文章详情', hidden: true, activeMenu: '/service/knowledge', menuId: 'M0604', roles: ALL }
      }
    ]
  },
  // ---------------- 客户与合作方 ----------------
  {
    path: '/partner',
    component: DefaultLayout,
    redirect: '/partner/customer',
    meta: { title: '客户与合作方', icon: 'OfficeBuilding', menuId: 'M0700' },
    children: [
      {
        path: 'customer',
        name: 'CustomerList',
        component: () => import('@/views/partner/customer-list.vue'),
        meta: { title: '客户管理', icon: 'User', menuId: 'M0701', keepAlive: true, roles: ['SUPER_ADMIN', 'SERVICE_DESK', 'SUPPORT_ENGINEER'] }
      },
      {
        path: 'customer-detail/:id',
        name: 'CustomerDetail',
        component: () => import('@/views/partner/customer-detail.vue'),
        meta: { title: '客户详情', hidden: true, activeMenu: '/partner/customer', menuId: 'M0701', roles: ['SUPER_ADMIN', 'SERVICE_DESK', 'SUPPORT_ENGINEER'] }
      },
      {
        path: 'outlet',
        name: 'ServiceOutlet',
        component: () => import('@/views/partner/outlet.vue'),
        meta: { title: '服务网点', icon: 'Shop', menuId: 'M0702', keepAlive: true, roles: ['SUPER_ADMIN', 'SERVICE_DESK'] }
      },
      {
        path: 'engineer',
        name: 'EngineerList',
        component: () => import('@/views/partner/engineer.vue'),
        meta: { title: '工程师管理', icon: 'Avatar', menuId: 'M0703', keepAlive: true, roles: ['SUPER_ADMIN', 'SERVICE_DESK', 'SUPPORT_ENGINEER'] }
      },
      {
        path: 'engineer-detail/:id',
        name: 'EngineerDetail',
        component: () => import('@/views/partner/engineer-detail.vue'),
        meta: { title: '工程师详情', hidden: true, activeMenu: '/partner/engineer', menuId: 'M0703', roles: ['SUPER_ADMIN', 'SERVICE_DESK', 'SUPPORT_ENGINEER'] }
      }
    ]
  },
  // ---------------- 数据分析 ----------------
  {
    path: '/analysis',
    component: DefaultLayout,
    redirect: '/analysis/compat',
    meta: { title: '数据分析', icon: 'TrendCharts', menuId: 'M0800' },
    children: [
      {
        path: 'compat',
        name: 'AnalysisCompat',
        component: () => import('@/views/analysis/compat.vue'),
        meta: { title: '兼容性分析', icon: 'PieChart', menuId: 'M0801', keepAlive: true, roles: ['SUPER_ADMIN', 'OPERATOR', 'TEST_ENGINEER'] }
      },
      {
        path: 'device',
        name: 'AnalysisDevice',
        component: () => import('@/views/analysis/device.vue'),
        meta: { title: '设备分析', icon: 'DataLine', menuId: 'M0802', keepAlive: true, roles: ['SUPER_ADMIN', 'OPERATOR', 'SUPPORT_ENGINEER'] }
      },
      {
        path: 'ota',
        name: 'AnalysisOta',
        component: () => import('@/views/analysis/ota.vue'),
        meta: { title: 'OTA 分析', icon: 'Histogram', menuId: 'M0803', keepAlive: true, roles: ['SUPER_ADMIN', 'OPERATOR', 'FIRMWARE_ENGINEER'] }
      },
      {
        path: 'workorder',
        name: 'AnalysisWorkorder',
        component: () => import('@/views/analysis/workorder.vue'),
        meta: { title: '工单分析', icon: 'DataAnalysis', menuId: 'M0804', keepAlive: true, roles: ['SUPER_ADMIN', 'OPERATOR', 'SERVICE_DESK'] }
      },
      {
        path: 'defect',
        name: 'AnalysisDefect',
        component: () => import('@/views/analysis/defect.vue'),
        meta: { title: '缺陷分析', icon: 'Warning', menuId: 'M0805', keepAlive: true, roles: ['SUPER_ADMIN', 'OPERATOR', 'TEST_ENGINEER'] }
      }
    ]
  },
  // ---------------- 系统管理 ----------------
  {
    path: '/system',
    component: DefaultLayout,
    redirect: '/system/user',
    meta: { title: '系统管理', icon: 'Setting', menuId: 'M0900' },
    children: [
      {
        path: 'dept',
        name: 'SysDept',
        component: () => import('@/views/system/dept.vue'),
        meta: { title: '组织架构', icon: 'OfficeBuilding', menuId: 'M0901', roles: ['SUPER_ADMIN', 'SYS_ADMIN'] }
      },
      {
        path: 'user',
        name: 'SysUser',
        component: () => import('@/views/system/user.vue'),
        meta: { title: '用户管理', icon: 'UserFilled', menuId: 'M0902', keepAlive: true, roles: ['SUPER_ADMIN', 'SYS_ADMIN'] }
      },
      {
        path: 'role',
        name: 'SysRole',
        component: () => import('@/views/system/role.vue'),
        meta: { title: '角色权限', icon: 'Lock', menuId: 'M0903', roles: ['SUPER_ADMIN', 'SYS_ADMIN'] }
      },
      {
        path: 'dict',
        name: 'SysDict',
        component: () => import('@/views/system/dict.vue'),
        meta: { title: '数据字典', icon: 'Collection', menuId: 'M0904', roles: ['SUPER_ADMIN', 'SYS_ADMIN'] }
      },
      {
        path: 'log',
        name: 'SysLog',
        component: () => import('@/views/system/log.vue'),
        meta: { title: '操作日志', icon: 'Document', menuId: 'M0905', keepAlive: true, roles: ['SUPER_ADMIN', 'SYS_ADMIN'] }
      },
      {
        path: 'login-log',
        name: 'SysLoginLog',
        component: () => import('@/views/system/login-log.vue'),
        meta: { title: '登录日志', icon: 'Key', menuId: 'M0906', keepAlive: true, roles: ['SUPER_ADMIN', 'SYS_ADMIN'] }
      },
      {
        path: 'notification',
        name: 'SysNotification',
        component: () => import('@/views/system/notification.vue'),
        meta: { title: '消息通知', icon: 'Bell', menuId: 'M0907', roles: ALL }
      },
      {
        path: 'setting',
        name: 'SysSetting',
        component: () => import('@/views/system/setting.vue'),
        meta: { title: '系统设置', icon: 'Tools', menuId: 'M0908', roles: ['SUPER_ADMIN', 'SYS_ADMIN'] }
      }
    ]
  },
  // ---------------- 个人中心 ----------------
  {
    path: '/profile',
    component: DefaultLayout,
    meta: { hidden: true },
    children: [
      {
        path: '',
        name: 'Profile',
        component: () => import('@/views/profile/index.vue'),
        meta: { title: '个人中心', icon: 'User', hidden: true, roles: ALL }
      },
      {
        path: 'password',
        name: 'ProfilePassword',
        component: () => import('@/views/profile/password.vue'),
        meta: { title: '修改密码', hidden: true, roles: ALL }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: { hidden: true }
  }
]

/** 无需登录即可访问的白名单 */
export const WHITE_LIST = ['/login', '/403']

export { BlankLayout, DefaultLayout }
