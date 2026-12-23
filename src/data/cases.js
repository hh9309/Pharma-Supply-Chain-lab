// 医药供应链智能管理实验室 —— 核心数据与业务计算引擎

// 确定性伪随机（保证每次刷新数据一致，便于实验复现）
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0)
export const std = (arr) => {
  if (arr.length < 2) return 0
  const m = mean(arr)
  return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1))
}
export const cv = (arr) => (mean(arr) ? std(arr) / mean(arr) : 0)
export const sum = (arr) => arr.reduce((a, b) => a + b, 0)
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
export const round = (v, d = 0) => Number(v.toFixed(d))
export const zForSL = (sl) => {
  // 服务水平 -> 标准正态分位数近似
  const table = [0.90, 0.91, 0.92, 0.93, 0.94, 0.95, 0.96, 0.97, 0.975, 0.98, 0.99, 0.995, 0.999]
  const zs = [1.282, 1.340, 1.405, 1.476, 1.555, 1.645, 1.751, 1.881, 1.960, 2.054, 2.326, 2.576, 3.090]
  if (sl <= table[0]) return zs[0]
  for (let i = 1; i < table.length; i++) {
    if (sl <= table[i]) {
      const r = (sl - table[i - 1]) / (table[i] - table[i - 1])
      return zs[i - 1] + r * (zs[i] - zs[i - 1])
    }
  }
  return zs[zs.length - 1]
}

// 生成 36 期月度需求序列
function buildDemand(seed, base, slope, seasonalAmp, peakMonth, noise, extra = () => 0) {
  const rnd = mulberry32(seed)
  const out = []
  for (let t = 0; t < 36; t++) {
    const month = (t % 12) + 1
    const trend = base + slope * t
    const season = seasonalAmp * Math.cos(((month - peakMonth) / 12) * 2 * Math.PI)
    const jitter = (rnd() - 0.5) * 2 * noise * base
    const spike = extra(t, month, rnd)
    out.push(Math.max(20, Math.round(trend * (1 + season) + jitter + spike)))
  }
  return out
}

const CASES_RAW = [
  {
    id: 'CASE-01',
    code: '生物制药 · 冷链',
    tag: '医药冷链',
    title: '生物制剂：2–8℃ 单抗注射液冷链配送量',
    item: '重组人源单克隆抗体注射液（100mg/支）',
    unit: '支',
    desc: '覆盖 36 个月医院与 DTP 药房冷链配送序列，受冬春呼吸道疾病高发驱动呈反夏季高峰，对冷链断链与效期损耗要求苛刻。',
    features: ['冬春高发周期', '2–8℃严格冷链', '高服务水平 99%', '近效期报废风险'],
    leadTime: 1.0,
    sl: 0.99,
    tempRange: '2–8℃',
    shelfLife: 18,
    storage: '冷藏库 / 冷链箱',
    painPoint: '缺货直接影响临床用药，而近效期报废成本极高，需高精度置信区间上限与批次 FEFO 联动控制。',
    price: 1860,
    seed: 101,
    gen: () => buildDemand(101, 1850, 12, 0.26, 2, 0.06, (t, m, r) => (m === 2 && t >= 24 ? 420 : 0)),
  },
  {
    id: 'CASE-02',
    code: '化学制药 · 慢病',
    tag: '化药制剂',
    title: '慢病用药：口服降压固体制剂区域出货',
    item: '苯磺酸氨氯地平片（5mg×28片/盒）',
    unit: '盒',
    desc: '面向基层医疗机构与连锁药房的 36 个月稳定出货序列，慢病刚需、波动小，季节性弱，适合 EOQ 与稳定补货策略。',
    features: ['刚需平稳需求', '低变异系数', '长保质期', '规模集采驱动'],
    leadTime: 0.8,
    sl: 0.97,
    tempRange: '常温 ≤25℃',
    shelfLife: 36,
    storage: '阴凉库',
    painPoint: '集采中标放量叠加低毛利，库存过量将直接侵蚀利润，需精准平衡经济订货批量与资金占用。',
    price: 22,
    seed: 202,
    gen: () => buildDemand(202, 5200, 26, 0.05, 1, 0.035),
  },
  {
    id: 'CASE-03',
    code: '疫苗制品 · 季节',
    tag: '疫苗',
    title: '公共卫生：季节性流感疫苗批签发与铺货',
    item: '四价流感病毒裂解疫苗（0.5ml/支）',
    unit: '支',
    desc: '典型的极强单峰季节脉冲，9–11 月集中接种，全年其余月份近乎停滞，效期仅 12 个月且不可逆。',
    features: ['秋季单峰脉冲', '强效期约束', '批签发节奏', '需求预测高风险'],
    leadTime: 2.5,
    sl: 0.96,
    tempRange: '2–8℃',
    shelfLife: 12,
    storage: '冷藏库 / 温控柜',
    painPoint: '接种季窗口短、需求爆发集中，铺货过早导致临期报废，过晚则错失接种高峰，需分波次滚动补货。',
    price: 128,
    seed: 303,
    gen: () => buildDemand(303, 900, 8, 0.0, 10, 0.08, (t, m, r) => {
      const w = { 8: 0.6, 9: 2.4, 10: 4.2, 11: 2.6, 12: 0.5 }[m] || 0.04
      return 1200 * w + (r() - 0.5) * 200 * w
    }),
  },
  {
    id: 'CASE-04',
    code: '医疗器械 · 耗材',
    tag: '器械耗材',
    title: '介入耗材：冠脉药物洗脱支架手术用量',
    item: '钴铬合金药物洗脱支架系统（2.75×24mm）',
    unit: '套',
    desc: '由三级医院介入手术量驱动，节假日手术排期回落，呈稳步增长与季度末冲量特征，需高值耗材 SPD 精细管理。',
    features: ['手术量驱动', '季度末冲量', '高值耗材 SPD', '器械唯一标识 UDI'],
    leadTime: 1.5,
    sl: 0.985,
    tempRange: '常温干燥',
    shelfLife: 24,
    storage: '高值耗材智能柜',
    painPoint: '高值耗材占用资金大、术式规格型号多，缺货延误手术，过剩则形成院内库存积压与追溯压力。',
    price: 3800,
    seed: 404,
    gen: () => buildDemand(404, 760, 9, 0.09, 11, 0.05, (t, m) => (m % 3 === 0 ? 110 : m === 2 ? -160 : 0)),
  },
  {
    id: 'CASE-05',
    code: '中成药 · 呼吸',
    tag: '中成药',
    title: '呼吸类中成药：冬春流感季颗粒剂需求',
    item: '连花清瘟颗粒（6g×10袋/盒）',
    unit: '盒',
    desc: '受流感与季节交替影响显著，冬春需求可达夏季 3 倍以上，并伴随突发公共卫生事件脉冲。',
    features: ['冬春爆发', '突发公共卫生脉冲', '多糖包材效期', '渠道备货博弈'],
    leadTime: 1.0,
    sl: 0.97,
    tempRange: '阴凉 ≤20℃',
    shelfLife: 24,
    storage: '阴凉库',
    painPoint: '突发需求难以用历史均值刻画，渠道恐慌性囤货放大牛鞭效应，需风险预警与应急产能协同。',
    price: 35,
    seed: 505,
    gen: () => buildDemand(505, 3200, 14, 0.34, 1, 0.08, (t, m) => (t === 26 && m === 3 ? 3600 : t === 27 ? 1800 : 0)),
  },
  {
    id: 'CASE-06',
    code: '医药流通 · OTC',
    tag: '医药流通',
    title: 'OTC 常备药：连锁药房区域仓补货量',
    item: '布洛芬缓释胶囊（0.3g×20粒/盒）',
    unit: '盒',
    desc: '覆盖 1200+ 连锁门店的 36 个月区域仓配货序列，高频短交期、多批次混发，需按门店客流与季节做切片补货。',
    features: ['高频短交期', '多门店切片', '多批次混发', '温和增长'],
    leadTime: 0.5,
    sl: 0.95,
    tempRange: '常温 ≤25℃',
    shelfLife: 36,
    storage: '平库 / 自动分拣线',
    painPoint: 'SKU 多、批次杂、门店要货碎片化，先进先出与近效期优先出库执行难度大，易产生跨店串批。',
    price: 26,
    seed: 606,
    gen: () => buildDemand(606, 6400, 32, 0.14, 1, 0.055),
  },
]

export const CASES = CASES_RAW.map((c) => {
  const demand = c.gen()
  return {
    ...c,
    price: c.price || 86, // 案例单价，各模块 EOQ/库存成本共用
    demand,
    avg: Math.round(mean(demand)),
    cv: round(cv(demand) * 100, 1),
    std: Math.round(std(demand)),
    min: Math.min(...demand),
    max: Math.max(...demand),
  }
})

export const PHASES = [
  { id: 'P1', name: '第一层 · 理论与案例', desc: '代数模型与行业场景认知', color: 'teal' },
  { id: 'P2', name: '第二层 · 采购与库存', desc: '供应资源、批次效期与智能补货', color: 'sea' },
  { id: 'P3', name: '第三层 · 冷链与器械', desc: '温控过程与医疗物资协同', color: 'cyan' },
  { id: 'P4', name: '第四层 · 质量与保障', desc: '全程追溯与短缺应急', color: 'amber' },
  { id: 'P5', name: '第五层 · 计算与决策', desc: '仿真诊断与知识成果', color: 'indigo' },
]

export const MODULES = [
  { id: 1, phase: 'P1', num: '01', title: '医药供应链代数与理论模型', short: '代数与理论模型', desc: '建立从库存、效期、冷链到供应保障的系统分析基础与参数联动沙盘。' },
  { id: 2, phase: 'P1', num: '02', title: '医药行业六大实战案例库', short: '六大实战案例', desc: '六大真实医药业务形态，一键载入实验工作台并贯穿全平台计算。' },
  { id: 3, phase: 'P2', num: '03', title: '药品采购与供应商管理', short: '采购与供应商', desc: 'EOQ、集采议价与供应商多维评分，优化供应资源配置。' },
  { id: 4, phase: 'P2', num: '04', title: '药品批次与效期管理', short: '批次与效期', desc: 'FEFO 出库、效期衰减与近效期预警，加强产品生命周期控制。' },
  { id: 5, phase: 'P2', num: '05', title: '医药库存与智能补货', short: '库存与智能补货', desc: '安全库存 SS、再订货点 ROP 与 ABC/XYZ 分类，实现合理储备。' },
  { id: 6, phase: 'P3', num: '06', title: '药品冷链运输监控', short: '冷链运输监控', desc: '温度偏离曲线、累计温时与断链风险，强化运输过程管理。' },
  { id: 7, phase: 'P3', num: '07', title: '医疗器械供应链管理', short: '医疗器械供应链', desc: '高值耗材 SPD、UDI 追溯与手术排程联动，拓展物资协同保障。' },
  { id: 8, phase: 'P4', num: '08', title: '药品质量与全程追溯', short: '质量与全程追溯', desc: '采购—仓储—流通—使用四环节质量信息链与召回影响追踪。' },
  { id: 9, phase: 'P4', num: '09', title: '医药供应风险与应急保障', short: '风险与应急保障', desc: '短缺预警、风险热力矩阵与应急调拨预案，提升突发事件响应。' },
  { id: 10, phase: 'P5', num: '10', title: 'Python 仿真与 AI 智能诊断', short: '仿真与 AI 诊断', desc: '库存优化、需求预测与风险分析脚本仿真，输出四部门协同诊断。' },
  { id: 11, phase: 'P5', num: '11', title: '知识导引与报告导出', short: '知识导引与报告', desc: '五层次学习主线追踪、六部分决策报告预览与多格式导出。' },
]

// ---------- 核心业务计算 ----------
// 统一参数中心：各模块共用，保证同一标的的 EOQ/SS/ROP 全平台一致
export const PARAMS = {
  orderCost: 1200, // S 单次订货成本（元）
  holdRate: 0.16, // h 年持有成本率
  basePrice: 86, // 无案例单价时的兜底单价
}

export function eoq(annualDemand, orderCost, holdingRate, unitPrice) {
  return Math.sqrt((2 * annualDemand * orderCost) / (holdingRate * unitPrice))
}

// 安全库存：需求侧 + 交期波动方差合成 SS = z·√(L·σ_d² + μ²·σ_L²)
// demandStd：需求标准差（单位/期）；leadTime：提前期（期）；z：服务水平分位数
// leadTimeStd：交期标准差（期，与 leadTime 同单位）；avgDemand：平均需求（单位/期）
export function safetyStock(demandStd, leadTime, z, leadTimeStd = 0, avgDemand = 0) {
  const demandTerm = leadTime * demandStd * demandStd
  const leadTerm = leadTimeStd > 0 && avgDemand > 0 ? avgDemand * avgDemand * leadTimeStd * leadTimeStd : 0
  return Math.round(z * Math.sqrt(demandTerm + leadTerm))
}

export function reorderPoint(avgDemand, leadTime, ss) {
  return Math.round(avgDemand * leadTime + ss)
}

// 简化的 Holt-Winters（加性季节）预测，用于各模块联动
// 注：初始季节项为教学级简化（未去趋势），非 statsmodels 严格初始化，数值仅供参考
export function holtWinters(series, horizon = 6, alpha = 0.35, beta = 0.1, gamma = 0.25, period = 12) {
  const n = series.length
  let level = mean(series.slice(0, period))
  let trend = (mean(series.slice(period, 2 * period)) - level) / period
  const seasonal = new Array(period).fill(0)
  // 初始季节项：前 period 期相对初始水平的偏移（教学简化，未去趋势）
  for (let i = 0; i < period; i++) seasonal[i] = series[i] - level
  const fitted = []
  for (let t = 0; t < n; t++) {
    const s = seasonal[t % period]
    const prev = level
    level = alpha * (series[t] - s) + (1 - alpha) * (level + trend)
    trend = beta * (level - prev) + (1 - beta) * trend
    seasonal[t % period] = gamma * (series[t] - level) + (1 - gamma) * s
    fitted.push(Math.max(0, level + trend + seasonal[t % period]))
  }
  const forecast = []
  for (let h = 1; h <= horizon; h++) {
    const idx = (n + h - 1) % period
    forecast.push(Math.max(0, Math.round(level + h * trend + seasonal[idx])))
  }
  return { fitted: fitted.map((v) => Math.round(v)), forecast }
}

export function fmt(n, d = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return Number(n).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d })
}

export function downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
