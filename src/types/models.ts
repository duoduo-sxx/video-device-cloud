// ============================================================
// 业务实体类型定义
// ============================================================

/** 通用附件 */
export interface Attachment {
  name: string
  size: number
  url: string
}

/** 变更项 */
export interface ChangeItem {
  type: 'FEATURE' | 'FIX' | 'OPTIMIZE'
  desc: string
}

// ---------------- 设备 ----------------
export interface BindTerminal {
  terminalModelId: string
  terminalModel: string
  osVersion: string
  version: string
  bindAt: string
}

export interface Device {
  id: string
  sn: string
  name: string
  productLineCode: string
  model: string
  hardwareVersion: string
  firmwareVersion: string
  chipModel: string
  status: string
  connectType: string
  online: boolean
  lastHeartbeat: string
  activatedAt: string
  signalStrength: number | null
  battery: number | null
  ip: string | null
  mac: string
  customerId: string
  customerName: string
  region: string
  groupId: string | null
  groupName: string
  tagIds: string[]
  bindTerminals: BindTerminal[]
  cpuUsage: number
  memUsage: number
  uptimeHours: number
  remark: string
  createdAt: string
  updatedAt: string
}

export interface DeviceGroup {
  id: string
  parentId: string | null
  name: string
  productLineCode: string
  deviceCount: number
  sort: number
}

export interface DeviceTag {
  id: string
  name: string
  color: string
  deviceCount: number
}

export interface ConfigTemplate {
  id: string
  name: string
  productLineCode: string
  version: string
  params: { key: string; label: string; type: 'string' | 'number' | 'boolean' | 'select'; value: string | number | boolean; required: boolean; options?: string[] }[]
  createdAt: string
}

export interface ConfigTask {
  id: string
  name: string
  templateId: string
  templateName: string
  productLineCode: string
  deviceIds: string[]
  deviceTotal: number
  successCount: number
  failCount: number
  pendingCount: number
  status: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'PARTIAL_FAILED' | 'FAILED'
  createdBy: string
  createdAt: string
  finishedAt: string | null
}

// ---------------- 固件与 OTA ----------------
export interface Firmware {
  id: string
  productLineCode: string
  model: string
  version: string
  type: string
  status: string
  fileSize: number
  md5: string
  sha256: string
  minHardwareVersion: string
  minFirmwareVersion: string
  releaseNotes: string
  changeLog: ChangeItem[]
  deviceCount: number
  upgradeSuccessRate: number
  releasedBy: string
  releasedAt: string
  downloadCount: number
}

export interface OtaTask {
  id: string
  name: string
  firmwareId: string
  firmwareVersion: string
  productLineCode: string
  deviceModel: string
  deviceScope: {
    type: 'GROUP' | 'FILTER' | 'MANUAL'
    groupIds?: string[]
    deviceIds?: string[]
    filterText?: string
  }
  deviceTotal: number
  deviceOnline: number
  strategy: string
  batchConfig: {
    batches: number[]
    pauseOnFailRate: number
    timeoutMinutes: number
    allowRollback: boolean
  }
  scheduledAt: string | null
  status: string
  progress: { success: number; failed: number; pending: number; total: number }
  successRate: number
  failReasonTop: { reason: string; count: number }[]
  createdBy: string
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
}

export interface UpgradeRecord {
  id: string
  otaTaskId: string
  deviceId: string
  deviceSn: string
  deviceName: string
  fromVersion: string
  toVersion: string
  result: 'SUCCESS' | 'FAILED' | 'PENDING'
  failReason: string | null
  duration: number
  startedAt: string
  finishedAt: string | null
}

// ---------------- 终端与兼容性 ----------------
export interface TerminalType {
  id: string
  code: string
  name: string
  description: string
  modelCount: number
  status: 'ACTIVE' | 'DISABLED'
  sort: number
}

export interface TerminalModel {
  id: string
  terminalTypeCode: string
  brand: string
  model: string
  platform: string
  osVersionId: string
  osVersion: string
  resolution: string
  cpuArch: string
  ram: string
  marketShare: number
  status: 'ACTIVE' | 'DISABLED'
  isMainTest: boolean
  remark: string
}

export interface OsVersion {
  id: string
  platform: string
  version: string
  codeName: string
  releaseDate: string
  marketShare: number
  status: 'ACTIVE' | 'DEPRECATED'
}

export interface CompatibilityRecord {
  id: string
  productLineCode: string
  deviceModel: string
  firmwareVersion: string
  terminalTypeCode: string
  terminalModelId: string
  terminalModel: string
  osVersionId: string
  osVersion: string
  level: string
  conclusion: string
  issueDesc: string
  solution: string
  defectIds: string[]
  testPlanId: string | null
  verifiedBy: string
  verifiedAt: string
  status: string
  attachments: Attachment[]
}

// ---------------- 测试 ----------------
export interface TestPlan {
  id: string
  name: string
  productLineCode: string
  deviceModel: string
  firmwareVersion: string
  terminalScope: string
  startDate: string
  endDate: string
  ownerId: string
  ownerName: string
  participants: string[]
  progress: { total: number; executed: number; passed: number; failed: number; blocked: number; skipped: number }
  passRate: number
  status: string
  defectCount: number
  description: string
  createdAt: string
}

export interface TestCaseStep {
  step: string
  expect: string
}

export interface TestCase {
  id: string
  module: string
  title: string
  precondition: string
  steps: TestCaseStep[]
  priority: string
  applicableTerminals: string[]
  tags: string[]
  autoTestable: boolean
  lastUpdatedBy: string
  lastUpdatedAt: string
  executionCount: number
  passRate: number
}

export interface TestExecution {
  id: string
  planId: string
  planName: string
  caseId: string
  caseTitle: string
  terminalModelId: string
  terminalModel: string
  osVersion: string
  result: string
  duration: number
  executorId: string
  executorName: string
  executedAt: string
  remark: string
  attachments: Attachment[]
}

export interface Defect {
  id: string
  title: string
  module: string
  severity: string
  priority: string
  status: string
  productLineCode: string
  deviceModel: string
  firmwareVersion: string
  terminalModelId: string
  terminalModel: string
  osVersion: string
  caseId: string
  planId: string
  reproduceSteps: string
  actualResult: string
  expectResult: string
  assigneeId: string
  assigneeName: string
  reporterId: string
  reporterName: string
  foundAt: string
  fixedAt: string | null
  closedAt: string | null
  reopenCount: number
  comments: { user: string; content: string; at: string }[]
  attachments: Attachment[]
}

export interface TestReport {
  id: string
  planId: string
  planName: string
  title: string
  passRate: number
  caseTotal: number
  caseExecuted: number
  defectTotal: number
  defectBySeverity: { severity: string; count: number }[]
  defectByModule: { module: string; count: number }[]
  conclusion: string
  generatedBy: string
  generatedAt: string
  status: 'DRAFT' | 'PUBLISHED'
}

// ---------------- 工单与服务 ----------------
export interface WorkorderLog {
  id: string
  workorderId: string
  type: string
  operatorName: string
  content: string
  fromStatus: string | null
  toStatus: string | null
  attachments: Attachment[]
  createdAt: string
}

export interface Workorder {
  id: string
  title: string
  source: string
  category: string
  priority: string
  status: string
  customerId: string
  customerName: string
  contactName: string
  contactPhone: string
  deviceId: string
  deviceSn: string
  deviceModel: string
  description: string
  attachments: Attachment[]
  assigneeId: string
  assigneeName: string
  creatorId: string
  creatorName: string
  slaPolicyId: string
  slaPolicyName: string
  responseDeadline: string
  resolveDeadline: string
  firstResponseAt: string | null
  resolvedAt: string | null
  closedAt: string | null
  slaState: string
  overdueMinutes: number
  satisfaction: number | null
  logs: WorkorderLog[]
  relatedKnowledgeIds: string[]
  relatedDefectIds: string[]
  createdAt: string
}

export interface SlaPolicy {
  id: string
  name: string
  customerLevel: string
  priority: string
  responseMinutes: number
  resolveMinutes: number
  businessHoursOnly: boolean
  enabled: boolean
}

export interface RemoteSession {
  id: string
  customerId: string
  customerName: string
  deviceId: string
  deviceSn: string
  workorderId: string | null
  engineerId: string
  engineerName: string
  startAt: string
  endAt: string | null
  durationMinutes: number
  status: string
  recordUrl: string
  commands: { command: string; at: string; result: string }[]
}

export interface KnowledgeArticle {
  id: string
  title: string
  category: string
  tags: string[]
  summary: string
  content: string
  author: string
  views: number
  likes: number
  collected: number
  status: string
  relatedDeviceModels: string[]
  relatedWorkorderIds: string[]
  publishedAt: string
  updatedAt: string
}

// ---------------- 客户与合作方 ----------------
export interface Customer {
  id: string
  name: string
  industry: string
  level: string
  contactName: string
  contactPhone: string
  contactEmail: string
  address: string
  region: string
  deviceCount: number
  contractNo: string
  serviceStartAt: string
  serviceEndAt: string
  managerId: string
  managerName: string
  remark: string
  createdAt: string
}

export interface ServiceOutlet {
  id: string
  name: string
  region: string
  address: string
  managerName: string
  managerPhone: string
  engineerCount: number
  monthOrders: number
  avgResponseMinutes: number
  avgScore: number
}

export interface Engineer {
  id: string
  name: string
  employeeNo: string
  outletId: string
  outletName: string
  level: string
  skillTags: string[]
  certs: string[]
  currentOrders: number
  totalOrders: number
  avgScore: number
  slaRate: number
  status: 'ACTIVE' | 'LEAVE' | 'DISABLED'
}

// ---------------- 系统 ----------------
export interface User {
  id: string
  username: string
  name: string
  avatar: string
  phone: string
  email: string
  deptId: string
  deptName: string
  roleIds: string[]
  roleNames: string[]
  roleCodes: string[]
  dataScope: string
  status: string
  lastLoginAt: string
  lastLoginIp: string
  createdAt: string
}

export interface Role {
  id: string
  code: string
  name: string
  description: string
  dataScope: string
  menuIds: string[]
  permissionCodes: string[]
  userCount: number
  builtin: boolean
  sort: number
}

export interface Department {
  id: string
  parentId: string | null
  name: string
  leaderId: string
  leaderName: string
  userCount: number
  sort: number
  status: 'ACTIVE' | 'DISABLED'
  children?: Department[]
}

export interface DictItemModel {
  id: string
  dictTypeCode: string
  label: string
  value: string
  color: string
  sort: number
  status: 'ACTIVE' | 'DISABLED'
  isDefault: boolean
}

export interface DictTypeModel {
  id: string
  code: string
  name: string
  itemCount: number
  remark: string
  status: 'ACTIVE' | 'DISABLED'
}

export interface OperationLog {
  id: string
  operatorId: string
  operatorName: string
  module: string
  action: string
  method: string
  url: string
  params: string
  result: 'SUCCESS' | 'FAIL'
  duration: number
  ip: string
  location: string
  createdAt: string
}

export interface LoginLog {
  id: string
  username: string
  ip: string
  location: string
  browser: string
  os: string
  result: 'SUCCESS' | 'FAIL'
  message: string
  createdAt: string
}

export interface Notification {
  id: string
  title: string
  type: string
  content: string
  level: string
  bizId: string
  bizType: string
  read: boolean
  receiverId: string
  createdAt: string
}

// ---------------- 通用分页 ----------------
export interface PageQuery {
  page?: number
  pageSize?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  keyword?: string
  [key: string]: unknown
}

export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}
