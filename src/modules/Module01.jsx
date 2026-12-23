import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Slider, Note, DataTable, SectionTitle, ModuleHeader } from '../components/UI'
import { LineChart, BarChart, PALETTE } from '../components/Charts'
import { mulberry32, eoq, safetyStock, reorderPoint, zForSL, fmt, round, PARAMS } from '../data/cases'

const FORMULAS = [
  { name: '经济订货批量 EOQ', sym: 'Q* = √(2DS / H)', desc: '平衡订货成本与库存持有成本，确定最优单次采购批量。', map: '集采招标 / 供应商框架协议锁量', color: PALETTE.teal },
  { name: '安全库存 SS', sym: 'SS = z·√(L·σ_d² + μ²·σ_L²)', desc: '需求波动与交期波动按方差合成，覆盖提前期内不确定性，保障目标服务水平。', map: '高服务水平药品与冷链缓冲储备', color: PALETTE.sea },
  { name: '再订货点 ROP', sym: 'ROP = μ · L + SS', desc: '当库存水位触及该阈值即触发补货指令，衔接提前期消耗。', map: 'SPD / 自动补货系统触发阈值', color: PALETTE.amber },
  { name: '近效期优先 FEFO', sym: 'min(Expiry_i) → 出库', desc: '按最早失效日期优先出库，最小化效期报废与质量风险。', map: '批次效期管理与近效期预警', color: PALETTE.violet },
  { name: '冷链温时 MKT', sym: 'MKT = −ln(Σe^(−Ea/RT)/n) / (Ea/R)', desc: '将运输温度波动折算为等效动力学温度，量化效期损耗。', map: '2–8℃ 冷链运输合规与断链评估', color: PALETTE.rose },
  { name: '供应保障率 FFR', sym: 'FFR = 满足需求期数 / 总期数', desc: '衡量供应链在短缺与突发事件下持续保障临床用药的能力。', map: '应急保障与短缺预警考核', color: '#7EC9B4' },
]

export default function Module01({ currentCase, onPrev, onNext }) {
  const [mu, setMu] = useState(currentCase?.avg || 1850)
  const [sigma, setSigma] = useState(currentCase?.std || 500)
  const [lead, setLead] = useState(currentCase?.leadTime || 1)
  const [sl, setSl] = useState(currentCase?.sl || 0.99)
  const [orderCost, setOrderCost] = useState(PARAMS.orderCost)
  const [holdRate, setHoldRate] = useState(PARAMS.holdRate)
  const [price, setPrice] = useState(currentCase?.price || PARAMS.basePrice)

  // 切换案例时同步关键参数
  React.useEffect(() => {
    if (currentCase) {
      setMu(currentCase.avg)
      setSigma(currentCase.std)
      setLead(currentCase.leadTime)
      setSl(currentCase.sl)
      setPrice(currentCase.price || PARAMS.basePrice)
    }
  }, [currentCase?.id])

  const res = useMemo(() => {
    const D = mu * 12
    const z = zForSL(sl)
    const Q = eoq(D, orderCost, holdRate, price)
    const SS = safetyStock(sigma, lead, z)
    const ROP = reorderPoint(mu, lead, SS)
    const cycles = D / Q
    const holdCost = (Q / 2 + SS) * holdRate * price
    const ordCost = cycles * orderCost
    return { D, z, Q: Math.round(Q), SS, ROP, cycles, holdCost, ordCost, total: holdCost + ordCost }
  }, [mu, sigma, lead, sl, orderCost, holdRate, price])

  // 库存水位 24 期仿真
  const inventory = useMemo(() => {
    const rnd = mulberry32(77)
    let stock = res.ROP + res.Q * 0.6
    let pending = []
    const out = []
    for (let t = 0; t < 24; t++) {
      const demand = Math.max(0, mu + (rnd() - 0.5) * 2 * sigma)
      const arrived = pending.filter((p) => p.t === t).reduce((a, b) => a + b.q, 0)
      pending = pending.filter((p) => p.t !== t)
      stock += arrived - demand
      if (stock <= res.ROP && !pending.length) {
        pending.push({ t: t + Math.max(1, Math.round(lead)), q: res.Q })
      }
      out.push({ x: `M${t + 1}`, 库存水位: Math.round(stock), 再订货点: res.ROP, 安全库存: res.SS })
    }
    return out
  }, [mu, sigma, lead, res])

  // 成本曲线：k 从 0.3 到 1.7 对称取样，EOQ(k=1.0) 位于横轴正中
  const costCurve = useMemo(() => {
    const out = []
    for (let i = 3; i <= 17; i++) {
      const k = i / 10
      const q = res.Q * k
      const h = (q / 2 + res.SS) * holdRate * price
      const o = (res.D / q) * orderCost
      out.push({ x: `${Math.round(q)}`, 持有成本: Math.round(h), 订货成本: Math.round(o), 总成本: Math.round(h + o) })
    }
    return out
  }, [res, holdRate, price, orderCost])
  // EOQ 点位于 costCurve 索引 7（k=1.0，横轴正中）
  const eoqMarker = [{ index: 7, key: '总成本', color: PALETTE.rose, label: 'Q* 经济订货批量' }]

  return (
    <div>
      <ModuleHeader phase="第一层：理论与案例 · 模块 01" num="01" title="医药供应链代数与理论模型"
        desc="建立从经济订货批量、安全库存、FEFO 效期到冷链温时与供应保障的系统分析基础，通过实时交互参数沙盘直观理解各变量间的联动机制。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <SectionTitle>六大核心代数模型与供应链协同映射</SectionTitle>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        {FORMULAS.map((f) => (
          <div key={f.name} className="card p-4 border-t-[3px]" style={{ borderTopColor: f.color }}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[13px] font-semibold text-ink">{f.name}</span>
              <span className="w-2 h-2 rounded-full" style={{ background: f.color }} />
            </div>
            <div className="font-mono text-[11.5px] px-2.5 py-1.5 rounded-lg bg-[#F5F9F8] text-teal-800 mb-2 inline-block">{f.sym}</div>
            <p className="text-[11.5px] text-slate-500 leading-relaxed">{f.desc}</p>
            <div className="mt-2.5 pt-2 border-t border-[#eef4f2] text-[10.5px]" style={{ color: f.color }}>↳ {f.map}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="实时代数控制沙盘" tag="参数联动" className="lg:col-span-4"
          right={<button onClick={() => { setMu(currentCase?.avg || 1850); setSigma(currentCase?.std || 500); setLead(currentCase?.leadTime || 1); setSl(currentCase?.sl || 0.99); setOrderCost(PARAMS.orderCost); setHoldRate(PARAMS.holdRate); setPrice(currentCase?.price || PARAMS.basePrice) }}
            className="text-[10.5px] text-teal-700 hover:underline font-medium">恢复案例默认</button>}>
          <div className="space-y-1">
            <Slider label="月均需求 μ" value={mu} min={200} max={9000} step={50} unit=" 单位/月" onChange={setMu} />
            <Slider label="需求标准差 σ" value={sigma} min={50} max={Math.max(200, mu)} step={25} unit=" 单位" onChange={setSigma} />
            <Slider label="补货提前期 L" value={lead} min={0.3} max={4} step={0.1} unit=" 月" format={(v) => v.toFixed(1)} onChange={setLead} />
            <Slider label="目标服务水平 SL" value={sl} min={0.9} max={0.999} step={0.005} format={(v) => `${(v * 100).toFixed(1)}%`} onChange={setSl} />
            <div className="my-2 border-t border-[#edf3f1]" />
            <Slider label="单次订货成本 S" value={orderCost} min={200} max={6000} step={100} unit=" 元" onChange={setOrderCost} />
            <Slider label="年持有成本率 h" value={holdRate} min={0.05} max={0.4} step={0.01} format={(v) => `${(v * 100).toFixed(0)}%`} onChange={setHoldRate} />
            <Slider label="单位采购价 p" value={price} min={10} max={500} step={5} unit=" 元" onChange={setPrice} />
          </div>
          <Note className="mt-3" tone="teal">本沙盘为「共享案例基线 + 独立参数沙盘」：初始值取当前案例默认，参数仅在本模块内演算，互不影响其他模块；点「恢复案例默认」可随时还原。拖动参数观察 EOQ、安全库存与再订货点如何实时联动，并映射为补货资金与缺货风险的权衡。</Note>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          <KpiGrid cols={3} items={[
            { label: '经济订货批量 EOQ', value: fmt(res.Q), unit: currentCase?.unit || '单位', sub: `年订货 ${res.cycles.toFixed(1)} 次`, color: PALETTE.teal },
            { label: '安全库存 SS', value: fmt(res.SS), unit: currentCase?.unit || '单位', sub: `服务水平 z = ${res.z.toFixed(2)}`, color: PALETTE.sea },
            { label: '再订货点 ROP', value: fmt(res.ROP), unit: currentCase?.unit || '单位', sub: `提前期均需 ${fmt(mu * lead)}`, color: PALETTE.amber },
            { label: '年持有成本', value: fmt(res.holdCost), unit: '元', sub: '含安全库存资金占用', color: '#14313A' },
            { label: '年订货成本', value: fmt(res.ordCost), unit: '元', sub: '订货/验收/物流', color: '#14313A' },
            { label: '年相关总成本', value: fmt(res.total), unit: '元', sub: 'EOQ 处达到理论极小', color: PALETTE.rose },
          ]} />
          <Card title="库存水位锯齿仿真与再订货触发" tag="24 期滚动">
            <LineChart data={inventory} height={220}
              series={[
                { key: '库存水位', name: '库存水位', color: PALETTE.teal, area: true, width: 2.4 },
                { key: '再订货点', name: '再订货点 ROP', color: PALETTE.amber, dash: '5 4', width: 1.5 },
                { key: '安全库存', name: '安全库存 SS', color: PALETTE.rose, dash: '3 3', width: 1.4 },
              ]} />
          </Card>
        </div>
      </div>

      <Card title="批量—成本权衡曲线" tag="EOQ 最优性验证" right={<span className="text-[11px] muted">总成本极小点即 Q* = √(2DS/H)</span>}>
        <LineChart data={costCurve} height={230} markers={eoqMarker}
          yLabel="年成本 (元)" xLabel="订货批量 Q (单位)"
          series={[
            { key: '持有成本', name: '库存持有成本', color: PALETTE.sea },
            { key: '订货成本', name: '订货成本', color: PALETTE.amber },
            { key: '总成本', name: '相关总成本', color: PALETTE.teal, width: 2.8 },
          ]} />
      </Card>
    </div>
  )
}
