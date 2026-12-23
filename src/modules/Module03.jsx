import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Slider, Note, DataTable, SectionTitle, ModuleHeader, Badge } from '../components/UI'
import { LineChart, BarChart, RadarChart, DonutChart, PALETTE, SERIES_COLORS } from '../components/Charts'
import { eoq, fmt, round, PARAMS } from '../data/cases'

const SUPPLIERS = [
  { name: '华瑞生物制药', q: 99.2, ot: 97.5, pr: 82, cold: 99, comp: 95, qual: 'GMP / GSP 双认证', price: 88 },
  { name: '国药控股供应链', q: 98.6, ot: 99.1, pr: 86, cold: 98, comp: 98, qual: '全国一级分销', price: 91 },
  { name: '康辰医药集团', q: 97.4, ot: 94.2, pr: 96, cold: 95, comp: 90, qual: '集采中选企业', price: 82 },
  { name: '瑞康冷链物流', q: 96.8, ot: 96.0, pr: 90, cold: 99.5, comp: 92, qual: '冷链专项资质', price: 86 },
  { name: '岭南医药商业', q: 94.5, ot: 92.3, pr: 98, cold: 91, comp: 87, qual: '区域配送骨干', price: 79 },
]
const W_DIMS = [
  { key: 'q', label: '质量合格率' },
  { key: 'ot', label: '准时交付率' },
  { key: 'pr', label: '价格竞争力' },
  { key: 'cold', label: '冷链合规' },
  { key: 'comp', label: '资质与响应' },
]

export default function Module03({ currentCase, onPrev, onNext }) {
  const [annual, setAnnual] = useState(Math.round((currentCase?.avg || 1850) * 12))
  const [orderCost, setOrderCost] = useState(PARAMS.orderCost)
  const [holdRate, setHoldRate] = useState(PARAMS.holdRate)
  const [price, setPrice] = useState(currentCase?.price || PARAMS.basePrice)
  const [wq, setWq] = useState(30)
  const [wot, setWot] = useState(25)
  const [wpr, setWpr] = useState(20)
  const [wcold, setWcold] = useState(15)
  const [wcomp, setWcomp] = useState(10)

  React.useEffect(() => {
    if (currentCase) {
      setAnnual(Math.round(currentCase.avg * 12))
      setPrice(currentCase.price || PARAMS.basePrice)
    }
  }, [currentCase?.id])

  const Q = useMemo(() => Math.round(eoq(annual, orderCost, holdRate, price)), [annual, orderCost, holdRate, price])
  const discounts = [
    { label: '≤1×EOQ', qty: Q, disc: 0 },
    { label: '1–2×EOQ', qty: Math.round(Q * 1.6), disc: 0.03 },
    { label: '2–3×EOQ', qty: Math.round(Q * 2.5), disc: 0.06 },
    { label: '≥3×EOQ', qty: Math.round(Q * 3.2), disc: 0.09 },
  ]
  const discountRows = discounts.map((d) => {
    const p = price * (1 - d.disc)
    const h = (d.qty / 2) * holdRate * p
    const o = (annual / d.qty) * orderCost
    const purchase = annual * p
    return { ...d, 持有成本: Math.round(h), 订货成本: Math.round(o), 采购成本: Math.round(purchase), 总成本: Math.round(h + o + purchase), 单价: p.toFixed(1) }
  })

  const weights = [wq, wot, wpr, wcold, wcomp]
  const wsum = weights.reduce((a, b) => a + b, 0) || 1
  const scored = SUPPLIERS.map((s) => {
    const score = (s.q * wq + s.ot * wot + s.pr * wpr + s.cold * wcold + s.comp * wcomp) / wsum
    return { ...s, score: round(score, 1) }
  }).sort((a, b) => b.score - a.score)

  const best = scored[0]
  const share = scored.slice(0, 4).map((s, i) => ({ label: s.name, value: [45, 28, 17, 10][i], color: SERIES_COLORS[i] }))
  share.push({ label: '其他备选', value: 100 - share.reduce((a, b) => a + b.value, 0), color: PALETTE.slate })

  return (
    <div>
      <ModuleHeader phase="第二层：采购与库存 · 模块 03" num="03" title="药品采购与供应商管理"
        desc="基于 EOQ 经济批量与阶梯数量折扣测算最优采购规模，构建质量、交付、价格、冷链、资质五维供应商评价体系，优化供应资源配置。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="采购批量参数沙盘" tag="EOQ" className="lg:col-span-4">
          <div className="space-y-1">
            <Slider label="年度需求量 D" value={annual} min={1200} max={120000} step={600} unit=" 单位/年" onChange={setAnnual} />
            <Slider label="单次订货成本 S" value={orderCost} min={300} max={8000} step={100} unit=" 元" onChange={setOrderCost} />
            <Slider label="年持有成本率 h" value={holdRate} min={0.05} max={0.35} step={0.01} format={(v) => `${(v * 100).toFixed(0)}%`} onChange={setHoldRate} />
            <Slider label="基准采购单价 p" value={price} min={15} max={400} step={5} unit=" 元" onChange={setPrice} />
          </div>
          <Note className="mt-3">药品采购需兼顾 GSP 资质、批次可追溯与冷链合规，价格并非唯一决策变量；集采中选品种以规模换价，需重新核算资金占用。</Note>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          <KpiGrid cols={3} items={[
            { label: '经济订货批量 EOQ', value: fmt(Q), unit: currentCase?.unit || '单位', color: PALETTE.teal, sub: `约 ${(annual / Q).toFixed(1)} 次/年` },
            { label: '年订货成本', value: fmt((annual / Q) * orderCost), unit: '元', color: PALETTE.amber },
            { label: '年持有成本', value: fmt((Q / 2) * holdRate * price), unit: '元', color: PALETTE.sea },
            { label: '最优采购周期', value: (12 / (annual / Q)).toFixed(2), unit: '月', color: '#14313A' },
            { label: '单次采购金额', value: fmt(Q * price), unit: '元', color: '#14313A' },
            { label: '年采购总额', value: fmt(annual * price), unit: '元', color: PALETTE.rose },
          ]} />
          <Card title="阶梯折扣总成本对比" tag="含数量折扣 / 资金占用"
            right={<Badge tone="teal">最优档：{discountRows.reduce((a, b) => (b.总成本 < a.总成本 ? b : a)).label}</Badge>}>
            <BarChart items={discountRows.map((d) => {
              const best = d.总成本 === Math.min(...discountRows.map((x) => x.总成本))
              return { label: best ? `${d.label} ★` : d.label, value: Math.round(d.总成本 / 1000), color: best ? PALETTE.teal : PALETTE.sea }
            })}
              height={195} unit="k" />
            <div className="text-[11px] muted mt-1">注：柱高为年度总成本（千元，含采购成本），折扣降低单价但抬升持有成本；★ 标注总成本最低档为推荐采购批量。</div>
          </Card>
        </div>
      </div>

      <SectionTitle>供应商五维综合评估与份额配置</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="评价权重控制台" tag="可调权重" className="lg:col-span-4">
          <Slider label="质量合格率权重" value={wq} min={0} max={50} unit="%" onChange={setWq} />
          <Slider label="准时交付率权重" value={wot} min={0} max={50} unit="%" onChange={setWot} />
          <Slider label="价格竞争力权重" value={wpr} min={0} max={50} unit="%" onChange={setWpr} />
          <Slider label="冷链合规权重" value={wcold} min={0} max={50} unit="%" onChange={setWcold} />
          <Slider label="资质与响应权重" value={wcomp} min={0} max={50} unit="%" onChange={setWcomp} />
          <div className="mt-2 text-[11px] muted">权重合计：{wsum}% · 自动归一化计算综合得分</div>
        </Card>
        <Card title="五维能力雷达对比" tag="Top 3 供应商" className="lg:col-span-4">
          <RadarChart axes={W_DIMS.map((d) => d.label)} size={280}
            series={scored.slice(0, 3).map((s, i) => ({
              name: s.name,
              values: W_DIMS.map((d) => s[d.key]),
              color: SERIES_COLORS[i],
            }))} />
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-1">
            {scored.slice(0, 3).map((s, i) => <div key={s.name} className="flex items-center gap-1 text-[10.5px] text-slate-600">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ background: SERIES_COLORS[i] }} />{s.name}
            </div>)}
          </div>
        </Card>
        <Card title="双源 / 多源采购份额建议" tag="供应韧性" className="lg:col-span-4">
          <DonutChart items={share} size={170} thickness={22} centerValue="5家" centerLabel="合格供应商" />
        </Card>
      </div>

      <Card title="供应商综合评分排行" tag={`最优推荐：${best.name}`} right={<Badge tone="teal">综合得分 {best.score}</Badge>}>
        <DataTable columns={[
          { key: 'rank', label: '排名', render: (_, i) => <span className="font-mono font-semibold text-teal-700">#{i + 1}</span> },
          { key: 'name', label: '供应商' },
          ...W_DIMS.map((d) => ({ key: d.key, label: d.label, align: 'right', mono: true })),
          { key: 'qual', label: '资质' },
          { key: 'price', label: '报价(元)', align: 'right', mono: true },
          { key: 'score', label: '综合得分', align: 'right', render: (r) => <span className="font-bold text-teal-700">{r.score}</span> },
        ]} rows={scored} highlightRow />
      </Card>
    </div>
  )
}
