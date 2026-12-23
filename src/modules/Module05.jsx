import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Slider, Note, DataTable, SectionTitle, ModuleHeader, Badge } from '../components/UI'
import { LineChart, BarChart, Heatmap, PALETTE } from '../components/Charts'
import { mulberry32, zForSL, safetyStock, reorderPoint, eoq, fmt, clamp, PARAMS } from '../data/cases'

const SKU_NAMES = ['主品规 100mg/支', '主品规 50mg/支', '配套溶媒 10ml', '预灌封注射器', '冷链保温箱', '脱敏辅料 A', '包装盒 20支装', '说明书/标签', '橡胶塞组合', '铝塑盖', '检验试剂盒', '干燥剂包']

function makeSkus(seed, baseAvg) {
  const rnd = mulberry32(seed)
  return SKU_NAMES.map((name, i) => {
    const vol = Math.round((baseAvg * (0.9 - i * 0.065)) * (0.7 + rnd() * 0.6))
    const price = Math.round(180 * Math.pow(0.72, i) * (0.8 + rnd() * 0.4))
    const cv = Math.round((8 + rnd() * 48) * 10) / 10
    const amount = vol * 12 * price
    return { code: `SKU-${String(i + 1).padStart(2, '0')}`, name, vol, price, cv, amount }
  })
}

export default function Module05({ currentCase, onPrev, onNext }) {
  const [mu, setMu] = useState(currentCase?.avg || 1850)
  const [sigma, setSigma] = useState(currentCase?.std || 450)
  const [lead, setLead] = useState(currentCase?.leadTime || 1)
  const [leadStd, setLeadStd] = useState(0.15)
  const [sl, setSl] = useState(currentCase?.sl || 0.99)
  const [review, setReview] = useState(1)
  const skus = useMemo(() => makeSkus(currentCase?.seed || 101, currentCase?.avg || 1850), [currentCase?.id])

  React.useEffect(() => {
    if (currentCase) {
      setMu(currentCase.avg)
      setSigma(currentCase.std)
      setLead(currentCase.leadTime)
      setSl(currentCase.sl)
    }
  }, [currentCase?.id])

  // ABC/XYZ 分类
  const classified = useMemo(() => {
    const sorted = skus.slice().sort((a, b) => b.amount - a.amount)
    const total = sorted.reduce((a, b) => a + b.amount, 0)
    let acc = 0
    return sorted.map((s) => {
      acc += s.amount
      const cum = acc / total
      const abc = cum <= 0.7 ? 'A' : cum <= 0.9 ? 'B' : 'C'
      const xyz = s.cv <= 15 ? 'X' : s.cv <= 35 ? 'Y' : 'Z'
      return { ...s, abc, xyz, group: abc + xyz, share: (s.amount / total) * 100 }
    })
  }, [skus])

  const matrix = useMemo(() => {
    const rows = ['A', 'B', 'C'], cols = ['X 平稳', 'Y 波动', 'Z 脉冲']
    const values = rows.map((r) => cols.map((c) => classified.filter((s) => s.abc === r && s.xyz === c[0]).length))
    return { rows, cols, values }
  }, [classified])

  // 补货引擎
  const engine = useMemo(() => {
    const z = zForSL(sl)
    // σ_L = leadStd（相对波动）× lead（平均提前期），单位「月」，与 leadTimeStd 量纲一致
    const SS = safetyStock(sigma, lead, z, leadStd * lead, mu)
    const ROP = reorderPoint(mu, lead, SS)
    const Q_eoq = Math.round(eoq(mu * 12, PARAMS.orderCost, PARAMS.holdRate, currentCase?.price || PARAMS.basePrice))
    const cycleDemand = Math.round(mu * review) // 一个补货周期需求
    // 补货批量 = 2 期需求（覆盖定期补货周期），保证锯齿跨越 ROP 且始终高于 SS
    const Q = Math.max(Q_eoq, cycleDemand * 2)
    const maxStock = ROP + Q
    return { z, SS, ROP, Q, Q_eoq, cycleDemand, maxStock, coverDays: (maxStock / mu) * 30 }
  }, [mu, sigma, lead, leadStd, sl, review])

  // 12 期滚动库存水位（含提前期随机扰动）：(s,S) 补足策略
  // 每 2 期定期补货 + ROP 条件触发，到货补足到 S=ROP+Q（order-up-to-S），
  // 锯齿跨越 ROP、清晰显示补货触发，且默认参数下库存始终高于 SS。
  const sim = useMemo(() => {
    const rnd = mulberry32(505)
    const S = engine.ROP + engine.Q // 补足水位
    const cycleDemand = engine.cycleDemand // 一个补货周期需求
    let stock = S
    let pending = []
    const out = []
    let stockout = 0
    let orders = 0
    for (let t = 0; t < 12; t++) {
      // 到货：order-up-to-S，补足到 S
      const arrived = pending.filter((p) => p.t === t).length
      pending = pending.filter((p) => p.t !== t)
      if (arrived > 0) stock = S
      // 消耗一个补货周期需求（带随机波动）
      const demand = Math.max(0, cycleDemand + (rnd() - 0.5) * 2 * sigma * Math.sqrt(review))
      stock -= demand
      let short = 0
      if (stock < 0) { short = -stock; stockout += short; stock = 0 }
      out.push({ x: `C${t + 1}`, 实际库存: Math.round(stock), 再订货点: engine.ROP, 安全库存: engine.SS, 缺货量: Math.round(short) })
      // 每 2 期定期补货 或 ROP 条件触发
      if ((t % 2 === 1 || stock <= engine.ROP) && !pending.length) {
        const actualLead = Math.max(1, Math.round(lead + (rnd() - 0.5) * 2 * leadStd * lead))
        pending.push({ t: t + actualLead })
        orders++
      }
    }
    // Y 轴自适应下界，让锯齿铺满绘图区（含 SS/ROP 参考线）
    const allMin = Math.min(...out.map((d) => d.实际库存), engine.SS, engine.ROP)
    const yMinVal = Math.max(0, Math.floor((allMin * 0.85) / 100) * 100)
    return { out, stockout: Math.round(stockout), orders, yMinVal }
  }, [mu, sigma, lead, leadStd, review, engine])

  return (
    <div>
      <ModuleHeader phase="第二层：采购与库存 · 模块 05" num="05" title="医药库存与智能补货"
        desc="通过 ABC/XYZ 分类识别库存结构，联动需求波动与交期不确定性实时测算安全库存 SS 与再订货点 ROP，实现临床供应保障与资金占用的平衡。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <SectionTitle>ABC / XYZ 库存结构分类矩阵</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="品类—波动性交叉矩阵" tag="SKU 数量分布" className="lg:col-span-5">
          <Heatmap rows={matrix.rows.map((r) => `${r} 类`)} cols={matrix.cols} values={matrix.values} />
          <div className="mt-3 text-[11px] text-slate-500 leading-relaxed">
            <div><b>AX</b>：高价值平稳，严控批量、高频滚动补货；<b>AZ</b>：高价值脉冲，需预留弹性安全库存与应急调拨。</div>
            <div className="mt-1"><b>CZ</b>：低价值波动，可采用定量订货或安全库存兜底，降低管理成本。</div>
          </div>
        </Card>
        <Card title="核心 SKU 金额与波动切片" tag="Top 8 按年采购额" className="lg:col-span-7">
          <BarChart horizontal height={260} unit="万"
            items={classified.slice(0, 8).map((s) => ({ label: `${s.code} ${s.name.slice(0, 7)}`, value: Math.round(s.amount / 10000), color: s.abc === 'A' ? PALETTE.teal : s.abc === 'B' ? PALETTE.sea : PALETTE.slate }))} />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="智能补货参数沙盘" tag="SS / ROP 联动" className="lg:col-span-4"
          right={<button onClick={() => { setMu(currentCase?.avg || 1850); setSigma(currentCase?.std || 450); setLead(currentCase?.leadTime || 1); setSl(currentCase?.sl || 0.99); setLeadStd(0.15); setReview(1) }}
            className="text-[10.5px] text-teal-700 hover:underline font-medium">恢复案例默认</button>}>
          <Slider label="月均需求 μ" value={mu} min={200} max={6000} step={50} unit=" 单位" onChange={setMu} />
          <Slider label="需求标准差 σ" value={sigma} min={50} max={2000} step={25} unit=" 单位" onChange={setSigma} />
          <Slider label="平均补货提前期 L" value={lead} min={0.3} max={3} step={0.1} unit=" 月" format={(v) => v.toFixed(1)} onChange={setLead} />
          <Slider label="交期相对波动 σ_L/L" value={leadStd} min={0} max={0.5} step={0.05} format={(v) => v.toFixed(2)} onChange={setLeadStd} hint="σ_L = 波动系数 × L（月），与需求波动按方差合成计入安全库存" />
          <Slider label="目标服务水平" value={sl} min={0.9} max={0.995} step={0.005} format={(v) => `${(v * 100).toFixed(1)}%`} onChange={setSl} />
          <Slider label="库存检查周期" value={review} min={1} max={2} step={1} unit=" 月" onChange={setReview} />
        </Card>
        <div className="lg:col-span-8 space-y-4">
          <KpiGrid cols={4} items={[
            { label: '安全库存 SS', value: fmt(engine.SS), unit: currentCase?.unit || '单位', color: PALETTE.teal, sub: `含交期波动缓冲` },
            { label: '再订货点 ROP', value: fmt(engine.ROP), unit: currentCase?.unit || '单位', color: PALETTE.amber },
            { label: '补货批量 Q', value: fmt(engine.Q), unit: currentCase?.unit || '单位', color: PALETTE.sea, sub: `2 期需求 · EOQ ${fmt(engine.Q_eoq)}` },
            { label: '12期模拟缺货', value: fmt(sim.stockout), unit: currentCase?.unit || '单位', color: sim.stockout > 0 ? PALETTE.rose : PALETTE.teal, sub: `补货 ${sim.orders} 次` },
          ]} />
          <Card title="12 期库存水位与补货触发仿真" tag="(s,S) 补足 · 每 2 期定期补货">
            <LineChart data={sim.out} height={230} yMin={sim.yMinVal}
              yLabel={`库存量 (${currentCase?.unit || '单位'})`} xLabel="补货周期"
              series={[
                { key: '实际库存', name: '实际库存水位', color: PALETTE.teal, area: true, width: 2.4 },
                { key: '再订货点', name: '再订货点 ROP', color: PALETTE.amber, dash: '5 4' },
                { key: '安全库存', name: '安全库存 SS', color: PALETTE.rose, dash: '3 3' },
              ]} />
          </Card>
        </div>
      </div>

      <Card title="SKU 分类与补货策略建议" tag={`${classified.length} 个物料`}>
        <DataTable columns={[
          { key: 'code', label: '编码' },
          { key: 'name', label: '物料名称' },
          { key: 'vol', label: '月均用量', align: 'right', mono: true },
          { key: 'price', label: '单价(元)', align: 'right', mono: true },
          { key: 'amount', label: '年采购额(元)', align: 'right', mono: true, render: (r) => fmt(r.amount) },
          { key: 'cv', label: '变异系数', align: 'right', render: (r) => `${r.cv}%` },
          { key: 'group', label: '分类', render: (r) => <Badge tone={r.abc === 'A' ? 'teal' : r.abc === 'B' ? 'sea' : 'slate'}>{r.group}</Badge> },
          { key: 'strategy', label: '补货策略', render: (r) => r.abc === 'A' && r.xyz === 'X' ? '连续检查 · EOQ 定量' : r.xyz === 'Z' ? '安全库存兜底 + 应急调拨' : r.abc === 'C' ? '定期检查 · 批量补货' : 'ROP 触发 · 滚动补货' },
        ]} rows={classified} />
      </Card>
    </div>
  )
}
