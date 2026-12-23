import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Slider, Note, DataTable, SectionTitle, ModuleHeader, Badge } from '../components/UI'
import { BarChart, LineChart, FlowChain, PALETTE } from '../components/Charts'
import { zForSL, safetyStock, fmt, clamp } from '../data/cases'

const RISKS = [
  { name: '原料药断供', p: 4, i: 5, tag: '高', color: PALETTE.rose },
  { name: '冷链中断', p: 3, i: 5, tag: '高', color: PALETTE.rose },
  { name: '需求激增', p: 4, i: 4, tag: '高', color: PALETTE.amber },
  { name: '近效期报废', p: 3, i: 3, tag: '中', color: PALETTE.amber },
  { name: '集采落标', p: 2, i: 4, tag: '中', color: PALETTE.sea },
  { name: '质量召回', p: 2, i: 5, tag: '中', color: PALETTE.violet },
  { name: '物流拥堵', p: 3, i: 2, tag: '低', color: PALETTE.teal },
]

function RiskMatrix() {
  const levels = [5, 4, 3, 2, 1] // 影响从上到下
  return (
    <div>
      <div className="text-[10.5px] text-slate-400 mb-1 text-center">影响程度 ↑</div>
      <div className="flex gap-1.5">
        <div className="flex flex-col justify-around text-[10px] text-slate-400 pr-1">
          {levels.map((l) => <span key={l} className="text-right">{l}</span>)}
        </div>
        <div className="flex-1 grid grid-cols-5 gap-1">
          {levels.map((imp) => [1, 2, 3, 4, 5].map((prob) => {
            const score = imp * prob
            const bg = score >= 16 ? 'rgba(209,107,117,0.28)' : score >= 10 ? 'rgba(217,155,60,0.24)' : score >= 5 ? 'rgba(46,155,135,0.16)' : 'rgba(59,130,184,0.10)'
            const items = RISKS.filter((r) => r.i === imp && r.p === prob)
            return <div key={`${imp}-${prob}`} className="rounded-md aspect-square p-1 flex flex-col items-center justify-center text-center" style={{ background: bg, border: '1px solid rgba(255,255,255,0.7)' }}>
              {items.map((r) => <span key={r.name} className="text-[9px] font-semibold leading-tight text-ink">{r.name}</span>)}
            </div>
          }))}
        </div>
      </div>
      <div className="flex justify-around text-[10px] text-slate-400 mt-1 pl-6">
        {[1, 2, 3, 4, 5].map((p) => <span key={p}>{p}</span>)}
      </div>
      <div className="text-[10.5px] text-slate-400 mt-0.5 text-center">发生概率 →</div>
    </div>
  )
}

export default function Module09({ currentCase, onPrev, onNext }) {
  const [shock, setShock] = useState(35)
  const [delay, setDelay] = useState(0.5)
  const [supplyDrop, setSupplyDrop] = useState(15)
  const [reserve, setReserve] = useState(1.2)

  React.useEffect(() => {
    setReserve(currentCase?.sl >= 0.99 ? 1.35 : 1.15)
  }, [currentCase?.id])

  const mu = currentCase?.avg || 1850
  const sigma = currentCase?.std || 450
  const lead = currentCase?.leadTime || 1
  const sl = currentCase?.sl || 0.99

  const base = useMemo(() => {
    const z = zForSL(sl)
    const SS = safetyStock(sigma, lead, z)
    const stock = Math.round((mu * lead + SS) * reserve)
    return { z, SS, stock }
  }, [mu, sigma, lead, sl, reserve])

  const stress = useMemo(() => {
    const effDaily = (mu / 30) * (1 + shock / 100)
    const effLead = lead + delay
    const leadDemand = effDaily * effLead * 30
    // 上游产能折减：提前期内计划到货被折减，形成更少的可用保障
    const plannedReceipt = mu * lead
    const effReceipt = plannedReceipt * (1 - supplyDrop / 100)
    const available = base.stock + effReceipt
    const gap = Math.max(0, Math.round(leadDemand - available))
    const coverDays = Math.round(base.stock / effDaily)
    const shortProb = clamp(Math.round(100 * (1 / (1 + Math.exp(-((leadDemand - available) / (sigma * Math.sqrt(Math.max(1, leadDemand)) + 1)))))), 1, 99)
    const level = gap > 0 || shortProb > 60 ? '红色预警' : shortProb > 30 ? '橙色关注' : '绿色稳态'
    return { effDaily: Math.round(effDaily), effLead, leadDemand: Math.round(leadDemand), effReceipt: Math.round(effReceipt), available: Math.round(available), gap, coverDays, shortProb, level }
  }, [mu, sigma, lead, shock, delay, base, supplyDrop])

  const scenarioCurve = useMemo(() => {
    return Array.from({ length: 9 }, (_, i) => {
      const s = i * 15
      const d = (mu / 30) * (1 + s / 100)
      return { x: `+${s}%`, 基准库存: base.stock, 提前期需求: Math.round(d * (lead + delay) * 30) }
    })
  }, [mu, lead, delay, base])

  const plans = [
    { level: 'Ⅳ级 · 蓝色', trigger: '库存可支撑 15–30 天', action: '启动供应商加急排产、上调安全库存阈值', tone: 'sea' },
    { level: 'Ⅲ级 · 黄色', trigger: '库存可支撑 7–15 天', action: '启用备选供应商、区域仓调拨、限制非紧急出库', tone: 'amber' },
    { level: 'Ⅱ级 · 橙色', trigger: '库存可支撑 3–7 天', action: '启动应急储备、院际调剂、临床替代用药评估', tone: 'rose' },
    { level: 'Ⅰ级 · 红色', trigger: '库存 < 3 天或已断供', action: '上报主管部门、跨省联动调拨、启动临时采购绿色通道', tone: 'rose' },
  ]

  return (
    <div>
      <ModuleHeader phase="第四层：质量与保障 · 模块 09" num="09" title="医药供应风险与应急保障"
        desc="构建风险概率—影响矩阵，模拟需求激增、交期延误与产能受限下的短缺预警，联动分级应急预案与多仓调拨网络，提升突发事件响应能力。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <SectionTitle>供应风险概率 × 影响矩阵</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="五大类供应风险热力定位" tag="5×5 矩阵" className="lg:col-span-5">
          <RiskMatrix />
        </Card>
        <Card title="短缺预警压力测试沙盘" tag="实时推演" className="lg:col-span-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
            <Slider label="突发需求冲击" value={shock} min={0} max={150} step={5} unit="%" onChange={setShock} />
            <Slider label="交付提前期延误" value={delay} min={0} max={3} step={0.1} unit=" 月" format={(v) => v.toFixed(1)} onChange={setDelay} />
            <Slider label="上游产能/供应折减" value={supplyDrop} min={0} max={60} step={5} unit="%" onChange={setSupplyDrop} />
            <Slider label="应急储备系数" value={reserve} min={0.8} max={2} step={0.05} format={(v) => `${v.toFixed(2)}×`} onChange={setReserve} />
          </div>
          <KpiGrid cols={3} className="mt-3" items={[
            { label: '当前库存可支撑', value: stress.coverDays, unit: '天', color: stress.coverDays < 7 ? PALETTE.rose : PALETTE.teal },
            { label: '提前期到货(折减后)', value: fmt(stress.effReceipt), unit: currentCase?.unit || '单位', color: supplyDrop > 0 ? PALETTE.amber : PALETTE.teal, sub: supplyDrop > 0 ? `产能折减 ${supplyDrop}%` : '产能正常' },
            { label: '可用保障合计', value: fmt(stress.available), unit: currentCase?.unit || '单位', color: PALETTE.sea, sub: '库存 + 到货' },
            { label: '提前期需求缺口', value: fmt(stress.gap), unit: currentCase?.unit || '单位', color: stress.gap > 0 ? PALETTE.rose : PALETTE.teal },
            { label: '短缺发生概率', value: stress.shortProb, unit: '%', color: stress.shortProb > 60 ? PALETTE.rose : PALETTE.amber },
            { label: '预警等级', value: stress.level, color: stress.level === '红色预警' ? PALETTE.rose : stress.level === '橙色关注' ? PALETTE.amber : PALETTE.teal },
          ]} />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="需求冲击 vs 库存保障能力" tag="敏感性曲线" className="lg:col-span-7">
          <LineChart data={scenarioCurve} height={215}
            series={[
              { key: '提前期需求', name: '提前期内累计需求', color: PALETTE.rose, width: 2.4 },
              { key: '基准库存', name: '当前可用库存', color: PALETTE.teal, dash: '5 4', width: 2 },
            ]} />
          <div className="text-[11px] muted mt-1">两线交点即为库存保障临界点；超过该冲击幅度将出现临床短缺，需提前启动应急预案。</div>
        </Card>
        <Card title="应急调拨协同网络" tag="多仓联动" className="lg:col-span-5">
          <FlowChain nodes={[
            { title: '国家/省级储备', desc: '应急储备库与产能兜底', color: PALETTE.amber },
            { title: '区域中心仓', desc: '跨区调拨与集中备货', color: PALETTE.teal },
            { title: '医院/药房', desc: '临床优先保障与替代', color: PALETTE.sea },
          ]} />
          <Note className="mt-3" tone={stress.level === '红色预警' ? 'rose' : 'teal'} title="当前响应建议">
            {stress.level === '红色预警'
              ? '建议立即启动Ⅱ/Ⅰ级响应：启用应急储备与跨省调拨，同步评估临床替代用药并上报主管部门。'
              : stress.level === '橙色关注'
                ? '建议启动Ⅲ级响应：联系备选供应商加急、执行区域仓间调拨，并上调动态安全库存。'
                : '供应链处于可控区间，维持常规监测与供应商交期跟踪即可。'}
          </Note>
        </Card>
      </div>

      <Card title="医药供应中断分级应急预案" tag="四级响应机制">
        <DataTable columns={[
          { key: 'level', label: '响应级别', render: (r) => <Badge tone={r.tone}>{r.level}</Badge> },
          { key: 'trigger', label: '触发条件' },
          { key: 'action', label: '协同处置措施' },
        ]} rows={plans} />
      </Card>
    </div>
  )
}
