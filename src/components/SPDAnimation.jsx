import React, { useEffect, useState } from 'react'
import { PALETTE } from './Charts'
import { fmt } from '../data/cases'

// 贴近现实的案例：三甲医院心导管室「急诊 PCI 高值耗材 SPD 全链路实时协同」
// 标的：钴铬合金药物洗脱支架 2.75×24mm，¥3,800/套，UDI 全程可追溯
const STAGES = [
  {
    time: '14:02', node: 0, actor: '胸痛中心 · HIS',
    title: '急诊呼入，术式套包预锁',
    desc: 'STEMI 患者绿色通道激活，HIS 自动推送急诊 PCI 预约；SPD 据术式预锁「冠脉急诊定数包」，供应商端同步可见。',
    tag: '信息流触发', tone: 'sea', flow: 'info',
    stock: 18, udi: '—', op: '预约 1 台',
    truckX: 70, cargo: '待命', vehicle: 'SPD-07 · 待命', info: 'HIS 预约下发', temp: '2–8℃ 达标',
  },
  {
    time: '14:06', node: 1, actor: 'SPD 中心仓',
    title: '定数包预配与 UDI 绑定',
    desc: '按术式配齐药物洗脱支架 2.75×24mm、球囊与指引导管，扫码绑定 UDI-PI 生产批号与灭菌效期，装箱待发。',
    tag: '实物流备货', tone: 'teal', flow: 'goods',
    stock: 18, udi: '(01)06901234567892', op: '套包 1 份',
    truckX: 210, cargo: '定数包 ×1', vehicle: 'SPD-07 · 装车中', info: '批号校验通过', temp: '2–8℃ 达标',
  },
  {
    time: '14:11', node: 2, actor: '导管室智能柜',
    title: '车辆送达 · 刷工号扫码取用',
    desc: '配送车抵达导管室，器械护士刷工号 + 扫描 UDI 取走支架，智能柜库存即时 18→17，消耗数据回传 SPD 与耗材管理科。',
    tag: '即时核销', tone: 'teal', flow: 'both',
    stock: 17, udi: '(01)06901234567892', op: '出库 1 套',
    truckX: 430, cargo: '定数包 ×1', vehicle: 'SPD-07 · 已送达', info: '消耗实时回传', temp: '2–8℃ 达标',
  },
  {
    time: '14:18', node: 3, actor: '心导管室 3 号间',
    title: '术中植入与 UDI 关联计费',
    desc: '支架植入前降支病变段，UDI 码与患者住院号、术者、规格一一绑定，计费自动写入 HIS，杜绝漏记错记。',
    tag: '临床使用', tone: 'violet', flow: 'info',
    stock: 17, udi: '(01)06901234567892', op: '植入 1 枚',
    truckX: 470, cargo: '—', vehicle: 'SPD-07 · 待命', info: '术式/计费同步', temp: '—',
  },
  {
    time: '14:24', node: 2, actor: 'SPD 库存引擎',
    title: '库存触及再订货点 ROP',
    desc: '连续两台急诊消耗后库存降至 12 套（≤ ROP 14 套），系统自动判定补货需求，避免下一台手术延误。',
    tag: '短缺预警', tone: 'amber', flow: 'info',
    stock: 12, udi: 'ROP = 14 套', op: '触发补货',
    truckX: 470, cargo: '—', vehicle: 'SPD-07 · 待命', info: 'ROP 预警上送', temp: '—',
  },
  {
    time: '14:26', node: 1, actor: 'SPD 协同平台',
    title: '信息流回传，下发补货指令',
    desc: '补货需求沿信息流回传区域中心仓与寄售供应商，生成 24 套定数包配送单，全程电子留痕可审计。',
    tag: '信息流回传', tone: 'sea', flow: 'info',
    stock: 12, udi: '单号 SPD-261222-07', op: '补货 +24',
    truckX: 250, cargo: '备货中', vehicle: 'SPD-07 · 中心仓备货', info: '补货指令下发', temp: '2–8℃ 达标',
  },
  {
    time: '14:33', node: 1, actor: 'SPD 中心仓 · 智能柜',
    title: '7 分钟闭环配送上架',
    desc: '配送车满载 24 套定数包送达导管室，扫码上架补货，库存 12→36，UDI 批次与效期同步更新，恢复安全水位。',
    tag: '实物流闭环', tone: 'teal', flow: 'goods',
    stock: 36, udi: '(01)06901234567893', op: '入库 24 套',
    truckX: 430, cargo: '补货 ×24', vehicle: 'SPD-07 · 闭环送达', info: '上架扫码确认', temp: '2–8℃ 达标',
  },
  {
    time: '14:38', node: 4, actor: '质控科 · 物价结算',
    title: '全链路追溯归档与寄售结算',
    desc: '患者—耗材—批号—术者—效期双向可查，支持 2 小时内精准召回；寄售耗材按实际植入结算，库存资金占用下降。',
    tag: '追溯归档', tone: 'violet', flow: 'both',
    stock: 36, udi: '全链路闭环 ✓', op: '结算完成',
    truckX: 470, cargo: '—', vehicle: 'SPD-07 · 归位', info: '全链路归档', temp: '—',
  },
]

const NODES = [
  { name: '供应商 / 生产', sub: 'UDI-DI 赋码', color: PALETTE.sea, x: 90 },
  { name: 'SPD 中心仓', sub: '定数包预配', color: PALETTE.teal, x: 295 },
  { name: '导管室智能柜', sub: '扫码存取', color: PALETTE.violet, x: 500 },
  { name: '手术室 / 导管室', sub: '术中核销', color: PALETTE.amber, x: 705 },
  { name: '患者与追溯', sub: '临床归档', color: PALETTE.rose, x: 910 },
]

const TONE_BG = {
  teal: 'bg-teal-50 text-teal-700 border-teal-100',
  sea: 'bg-sea-50 text-sea-700 border-sea-100',
  amber: 'bg-amber-50 text-amber-700 border-amber-100',
  violet: 'bg-violet-50 text-violet-700 border-violet-100',
  rose: 'bg-rose-50 text-rose-700 border-rose-100',
}

const ESSAY = `本案例以一台急诊 PCI 手术为牵引，凝练了医疗器械供应链智能管理的精髓：以临床需求为终点，让信息流与实物流在心导管室、SPD 中心仓与供应商之间实时闭环。

高值耗材品种繁杂、单价高昂、容错极低，传统「经验备货、事后核销」常在手术延误与资金沉淀间两难。SPD 定数包把备货逻辑从「按库存」转为「按术式」，UDI 唯一标识让每枚支架从赋码、取用、植入到患者归档全程可追溯。库存触及再订货点即自动回传补货指令，7 分钟完成闭环配送——既守住「零缺货延误」的安全底线，又以寄售与精准补货压降院内资金占用。

这正是本平台「质量可控、保障有力、运营精益」三位一体的内核：以数据贯通采购、仓储、流通与使用，推动供应链从被动响应走向主动感知与全局协同。`

// 场景建筑图标（以节点中心 x 为基准绘制）
function SceneIcon({ idx, x, color, active }) {
  const c = active ? color : '#A8BFB9'
  const common = { stroke: c, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
  const y = 118
  return (
    <g transform={`translate(${x - 22}, ${y})`}>
      {idx === 0 && ( // 生产厂房
        <g {...common}>
          <path d="M2 44V20l14 8V20l14 8V10l14 8v26H2Z" fill={active ? '#E8F3FA' : '#F4F8F7'} />
          <path d="M36 14V4h6v12M44 14V7h5v9" />
          <rect x="10" y="32" width="7" height="7" /><rect x="24" y="32" width="7" height="7" />
          <rect x="38" y="32" width="7" height="7" />
        </g>
      )}
      {idx === 1 && ( // SPD 中心仓
        <g {...common}>
          <path d="M4 44V22L24 10l20 12v22H4Z" fill={active ? '#E6F5F0' : '#F4F8F7'} />
          <path d="M16 44V30h16v14" />
          <path d="M16 35h16M16 40h16" />
          <rect x="20" y="18" width="8" height="6" />
        </g>
      )}
      {idx === 2 && ( // 智能耗材柜
        <g {...common}>
          <rect x="8" y="12" width="28" height="32" rx="2" fill={active ? '#F1ECFA' : '#F4F8F7'} />
          <rect x="12" y="16" width="20" height="7" rx="1" />
          <path d="M12 28h20M12 35h20M22 28v11" />
          <circle cx="33" cy="19.5" r="1" fill={c} />
        </g>
      )}
      {idx === 3 && ( // 导管室 / 手术
        <g {...common}>
          <rect x="6" y="16" width="32" height="28" rx="3" fill={active ? '#FDF3E3' : '#F4F8F7'} />
          <path d="M22 22v16M14 30h16" strokeWidth="2.6" />
          <path d="M19 10h6M22 7v6" />
        </g>
      )}
      {idx === 4 && ( // 患者 / 心电
        <g {...common}>
          <circle cx="22" cy="18" r="6" fill={active ? '#FCECEE' : '#F4F8F7'} />
          <path d="M10 44c0-8 5-14 12-14s12 6 12 14" fill={active ? '#FCECEE' : '#F4F8F7'} />
          <path d="M8 30h6l2-4 3 7 3-9 2 6h6" strokeWidth="1.4" />
        </g>
      )}
    </g>
  )
}

// SPD 厢式配送车（含货箱、温控标签、转动车轮）
function DeliveryTruck({ flow }) {
  return (
    <g>
      <g className="spd-wheel">
        <circle cx="14" cy="28" r="5.5" fill="#14313A" /><circle cx="14" cy="28" r="2" fill="#CFE2DC" />
        <path d="M14 23.5v9M9.5 28h9" stroke="#CFE2DC" strokeWidth="1" />
      </g>
      <g className="spd-wheel">
        <circle cx="58" cy="28" r="5.5" fill="#14313A" /><circle cx="58" cy="28" r="2" fill="#CFE2DC" />
        <path d="M58 23.5v9M53.5 28h9" stroke="#CFE2DC" strokeWidth="1" />
      </g>
      {/* 车厢 */}
      <rect x="2" y="4" width="44" height="22" rx="3" fill="#FFFFFF" stroke={PALETTE.teal} strokeWidth="1.8" />
      <path d="M8 4v22M40 4v22" stroke="#D9EFEA" strokeWidth="1" />
      <text x="24" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill={PALETTE.teal}>SPD</text>
      {/* 车头 */}
      <path d="M46 11h12l6 7v8H46V11Z" fill="#E6F5F0" stroke={PALETTE.teal} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M48 13h9l4 5H48v-5Z" fill="#CFE9E1" />
      {/* 车顶温控与货箱标识 */}
      <rect x="14" y="-3" width="18" height="7" rx="2" fill={flow === 'info' ? PALETTE.sea : PALETTE.teal} />
      <text x="23" y="2.5" textAnchor="middle" fontSize="5.5" fill="#fff" fontWeight="600">2-8℃</text>
    </g>
  )
}

export default function SPDAnimation() {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(true)

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => setStep((s) => (s + 1) % STAGES.length), 2800)
    return () => clearInterval(t)
  }, [playing])

  const cur = STAGES[step]
  const progress = ((step + 1) / STAGES.length) * 100
  const stockPct = Math.min(100, (cur.stock / 40) * 100)
  const ropPct = (14 / 40) * 100
  const infoActive = cur.flow === 'info' || cur.flow === 'both'
  const goodsActive = cur.flow === 'goods' || cur.flow === 'both'

  return (
    <section className="card p-5 mt-5 overflow-hidden">
      <style>{`
        @keyframes spd-flow { 0% { left: 0%; opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { left: 100%; opacity: 0; } }
        @keyframes spd-packet { 0% { transform: translateX(900px); opacity: 0; } 8% { opacity: 1; } 92% { opacity: 1; } 100% { transform: translateX(60px); opacity: 0; } }
        @keyframes spd-dash { to { stroke-dashoffset: -24; } }
        @keyframes spd-wheel { to { transform: rotate(360deg); } }
        @keyframes spd-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(46,155,135,0.35); } 50% { box-shadow: 0 0 0 8px rgba(46,155,135,0); } }
        @keyframes spd-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        .spd-dot { position: absolute; top: 50%; transform: translateY(-50%); width: 8px; height: 8px; border-radius: 999px; }
        .spd-node-active { animation: spd-pulse 1.6s ease-in-out infinite; }
        .spd-dashline { stroke-dasharray: 8 6; animation: spd-dash 1s linear infinite; }
        .spd-wheel { transform-box: fill-box; transform-origin: center; animation: spd-wheel ${playing ? '1.1s' : '0s'} linear infinite; }
        .spd-float { animation: spd-float 1.8s ease-in-out infinite; }
      `}</style>

      {/* 顶部：案例信息 + 精炼控制 */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="slice-label">实境动画推演</span>
            <span className="chip bg-white border border-[#e3edea]">真实案例 · 三甲医院心导管室</span>
            <span className="chip bg-white border border-[#e3edea]">固定示范案例 · 对应 CASE-04</span>
            <span className="chip bg-white border border-[#e3edea]">36 分钟闭环</span>
          </div>
          <h3 className="text-[16px] font-bold text-ink">急诊 PCI 手术 · 高值耗材 SPD 全链路实时协同</h3>
          <p className="text-[11.5px] text-slate-500 mt-1">
            标的：钴铬合金药物洗脱支架 2.75×24mm（¥3,800/套） · UDI 全程可追溯 · 寄售定数包模式
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => { setPlaying(false); setStep((s) => (s - 1 + STAGES.length) % STAGES.length) }}
            className="w-8 h-8 rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:text-teal-700 hover:border-teal-400 transition" title="上一步">‹</button>
          <button onClick={() => setPlaying((p) => !p)}
            className="px-3 h-8 rounded-lg bg-teal-600 text-white text-[11.5px] font-medium hover:bg-teal-700 shadow-sm transition">
            {playing ? '❚❚ 暂停' : '▶ 播放'}
          </button>
          <button onClick={() => { setPlaying(false); setStep((s) => (s + 1) % STAGES.length) }}
            className="w-8 h-8 rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:text-teal-700 hover:border-teal-400 transition" title="下一步">›</button>
          <button onClick={() => { setStep(0); setPlaying(true) }}
            className="px-2.5 h-8 rounded-lg border border-[#dfeae6] bg-white text-slate-500 text-[11px] hover:border-teal-400 transition">重置</button>
        </div>
      </div>

      {/* 实景 SVG 动画舞台 */}
      <div className="rounded-xl border border-[#e5eeeb] bg-gradient-to-b from-[#F5FAF8] via-white to-[#F7FBFA] px-3 pt-3 pb-2 mb-3 overflow-hidden">
        <svg viewBox="0 0 1000 268" className="w-full h-auto">
          {/* 背景：院区/园区地面分区 */}
          <rect x="0" y="0" width="1000" height="268" fill="none" />
          <path d="M0 178 H1000" stroke="#E3EDEA" strokeWidth="1" strokeDasharray="2 6" />
          {/* 信息流轨道（上方） */}
          <line x1="60" y1="62" x2="940" y2="62" stroke="#D8E8F6" strokeWidth="1.5" strokeDasharray="6 5"
            className={infoActive ? 'spd-dashline' : ''} opacity={infoActive ? 0.9 : 0.35} />
          <polygon points="940,62 932,58 932,66" fill={PALETTE.sea} opacity={infoActive ? 0.8 : 0.3} />
          <polygon points="60,62 68,58 68,66" fill={PALETTE.sea} opacity={infoActive ? 0.8 : 0.3} />
          {/* 实物流道路（下方） */}
          <rect x="40" y="198" width="920" height="34" rx="17" fill="#EDF3F1" />
          <line x1="60" y1="215" x2="940" y2="215" stroke="#C9DDD6" strokeWidth="1.5" strokeDasharray="12 10"
            className={goodsActive ? 'spd-dashline' : ''} />

          {/* 信息数据包：沿上轨从右向左流动 */}
          {infoActive && playing && [0, 1, 2].map((k) => (
            <g key={k} style={{ animation: `spd-packet ${3.2 + k * 0.4}s linear infinite`, animationDelay: `${k * 1.0}s` }}>
              <rect x="0" y="54" width="30" height="16" rx="4" fill={PALETTE.sea} fillOpacity="0.9" />
              <path d="M7 62h16M18 58l5 4-5 4" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ))}

          {/* 五个场景节点建筑 + 地面底座 + 标签 */}
          {NODES.map((n, i) => {
            const active = i === cur.node
            return (
              <g key={n.name}>
                <ellipse cx={n.x} cy="182" rx="34" ry="6" fill={active ? n.color : '#DCE8E4'} fillOpacity={active ? 0.16 : 0.18} />
                {/* 建筑到信息轨的竖向数据线 */}
                <line x1={n.x} y1="62" x2={n.x} y2="112" stroke={active ? PALETTE.sea : '#E3EDEA'}
                  strokeWidth={active ? 1.6 : 1} strokeDasharray="3 4" opacity={active ? 0.9 : 0.5} />
                {active && <circle cx={n.x} cy="62" r="4.5" fill={PALETTE.sea} />}
                {/* 建筑图标 */}
                <SceneIcon idx={i} x={n.x} color={n.color} active={active} />
                {/* 编号圆点 */}
                <circle cx={n.x} cy="104" r="9" fill={active ? n.color : '#FFFFFF'} stroke={active ? n.color : '#DCE8E4'} strokeWidth="1.5" />
                <text x={n.x} y="107.5" textAnchor="middle" fontSize="9" fontWeight="700" fill={active ? '#fff' : '#8AA4AC'}>{i + 1}</text>
                {/* 名称与副标题 */}
                <text x={n.x} y="242" textAnchor="middle" fontSize="12" fontWeight="700" fill={active ? '#14313A' : '#5B747D'}>{n.name}</text>
                <text x={n.x} y="258" textAnchor="middle" fontSize="10" fill="#8AA4AC">{n.sub}</text>
              </g>
            )
          })}

          {/* SPD 配送车：沿实物流道路移动，车轮转动 */}
          <g style={{ transform: `translate(${cur.truckX}px, 172px)`, transition: 'transform 1.2s ease-in-out' }}>
            <DeliveryTruck flow={cur.flow} />
            {/* 车上载货标签 */}
            {cur.cargo !== '—' && cur.cargo !== '待命' && (
              <g className="spd-float">
                <rect x="8" y="-26" width="66" height="17" rx="5" fill="#14313A" />
                <text x="41" y="-14.5" textAnchor="middle" fontSize="9" fontWeight="600" fill="#D9EFEA">{cur.cargo}</text>
                <path d="M38 -9l3 4 3-4" fill="#14313A" />
              </g>
            )}
          </g>

          {/* 图例 */}
          <g transform="translate(20, 16)">
            <rect x="0" y="0" width="10" height="10" rx="2" fill={PALETTE.sea} />
            <text x="15" y="9" fontSize="10" fill="#5B747D">信息流（订单 / 消耗 / 补货指令）</text>
            <rect x="240" y="0" width="14" height="10" rx="2" fill={PALETTE.teal} />
            <text x="260" y="9" fontSize="10" fill="#5B747D">实物流（SPD 配送车 · 定数包 / 冷链物资）</text>
          </g>
        </svg>

        {/* 实时遥测条 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-1 pb-1 mt-1">
          <div className="rounded-lg bg-white/90 border border-[#e5eeeb] px-2.5 py-1.5">
            <div className="text-[9.5px] text-slate-400">配送车辆</div>
            <div className="text-[11px] font-semibold text-ink truncate">{cur.vehicle}</div>
          </div>
          <div className="rounded-lg bg-white/90 border border-[#e5eeeb] px-2.5 py-1.5">
            <div className="text-[9.5px] text-slate-400">信息同步</div>
            <div className="text-[11px] font-semibold text-sea-600 truncate">{cur.info}</div>
          </div>
          <div className="rounded-lg bg-white/90 border border-[#e5eeeb] px-2.5 py-1.5">
            <div className="text-[9.5px] text-slate-400">车上温控</div>
            <div className="text-[11px] font-semibold text-teal-700 truncate">{cur.temp}</div>
          </div>
          <div className="rounded-lg bg-white/90 border border-[#e5eeeb] px-2.5 py-1.5">
            <div className="text-[9.5px] text-slate-400">载货状态</div>
            <div className="text-[11px] font-semibold text-amber-600 truncate">{cur.cargo === '—' ? '空车待命' : cur.cargo}</div>
          </div>
        </div>
      </div>

      {/* 阶段事件卡 + 实时库存水位 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mb-4">
        <div className="lg:col-span-8 rounded-xl border border-[#e5eeeb] bg-white p-4">
          <div className="flex items-center flex-wrap gap-2 mb-2">
            <span className="font-mono text-[12px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">{cur.time}</span>
            <span className={`text-[10.5px] font-medium px-2 py-0.5 rounded-md border ${TONE_BG[cur.tone]}`}>{cur.tag}</span>
            <span className="text-[10.5px] text-slate-400">{cur.actor}</span>
          </div>
          <div className="text-[14px] font-semibold text-ink mb-1.5">{cur.title}</div>
          <p className="text-[11.5px] text-slate-600 leading-relaxed">{cur.desc}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-slate-500 font-mono border-t border-[#eef4f2] pt-2.5">
            <span>UDI：{cur.udi}</span>
            <span>动作：{cur.op}</span>
            <span>步骤：{step + 1} / {STAGES.length}</span>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[#e5eeeb] bg-[#FAFCFB] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-slate-500">智能柜实时库存</span>
              <span className="font-mono text-[20px] font-bold text-teal-700 transition-all">{cur.stock}<span className="text-[11px] text-slate-400 font-normal"> 套</span></span>
            </div>
            <div className="relative h-3 rounded-full bg-slate-200/70 overflow-hidden my-2">
              <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-600 transition-all duration-700" style={{ width: `${stockPct}%` }} />
              <div className="absolute top-0 bottom-0 w-[2px] bg-amber-500" style={{ left: `${ropPct}%` }} title="ROP 再订货点 = 14 套" />
            </div>
            <div className="flex justify-between text-[9.5px] text-slate-400 font-mono">
              <span>0</span><span className="text-amber-600">ROP 14</span><span>40</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-[#e8f0ed]">
            <div><div className="text-[10px] text-slate-400">库存金额</div><div className="font-mono text-[13px] font-semibold text-ink">¥{fmt(cur.stock * 3.8, 1)}万</div></div>
            <div><div className="text-[10px] text-slate-400">保障状态</div><div className={`text-[11.5px] font-semibold ${cur.stock <= 14 ? 'text-amber-600' : 'text-teal-700'}`}>{cur.stock <= 14 ? '触发补货' : '安全水位'}</div></div>
          </div>
        </div>
      </div>

      {/* 可点击阶段时间轴 */}
      <div className="flex items-center gap-1 mb-5">
        {STAGES.map((s, i) => (
          <button key={s.time} onClick={() => { setPlaying(false); setStep(i) }}
            className="flex-1 group text-center" title={`${s.time} ${s.title}`}>
            <div className={`h-1.5 rounded-full transition-all duration-300 ${i <= step ? 'bg-teal-500' : 'bg-slate-200 group-hover:bg-teal-200'}`} />
            <div className={`text-[9.5px] font-mono mt-1.5 transition-colors ${i === step ? 'text-teal-700 font-bold' : 'text-slate-400'}`}>{s.time}</div>
          </button>
        ))}
      </div>

      {/* 300 字精炼阐述 */}
      <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-1 h-4 rounded-full bg-teal-600" />
          <span className="text-[12.5px] font-semibold text-teal-900">案例精解 · 医疗器械供应链智能管理之精髓</span>
        </div>
        <p className="text-[11.8px] leading-[1.9] text-teal-950/85 whitespace-pre-line">{ESSAY}</p>
      </div>
    </section>
  )
}
