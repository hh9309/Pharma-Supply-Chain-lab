import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Slider, Note, DataTable, SectionTitle, ModuleHeader, Badge, Tabs } from '../components/UI'
import { LineChart, BarChart, DonutChart, PALETTE, SERIES_COLORS } from '../components/Charts'
import { mulberry32, fmt, clamp } from '../data/cases'

// 基准日期动态取当日，保证近效期预警随部署时间真实反映
const BASE = new Date()
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const dayStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function makeBatches(seed, shelfLifeMonths) {
  const rnd = mulberry32(seed)
  const shelfDays = shelfLifeMonths * 30
  const out = []
  for (let i = 0; i < 12; i++) {
    const remain = Math.round(20 + rnd() * (shelfDays - 20))
    const prod = addDays(BASE, -(shelfDays - remain))
    const exp = addDays(BASE, remain)
    out.push({
      batch: `B${String(2601 + i)}`,
      prod: dayStr(prod),
      exp: dayStr(exp),
      remain,
      qty: Math.round(400 + rnd() * 2600),
      shelf: shelfLifeMonths,
    })
  }
  return out
}

export default function Module04({ currentCase, onPrev, onNext }) {
  const [warnDays, setWarnDays] = useState(90)
  const [monthlyOut, setMonthlyOut] = useState(2200)
  const [tab, setTab] = useState('fefo')
  const batches = useMemo(() => makeBatches(currentCase?.seed || 101, currentCase?.shelfLife || 18), [currentCase?.id])

  React.useEffect(() => {
    setMonthlyOut(Math.round((currentCase?.avg || 1850) * 1.05))
  }, [currentCase?.id])

  const stats = useMemo(() => {
    const near = batches.filter((b) => b.remain <= warnDays)
    const watch = batches.filter((b) => b.remain > warnDays && b.remain <= warnDays * 2)
    const totalQty = batches.reduce((a, b) => a + b.qty, 0)
    const nearQty = near.reduce((a, b) => a + b.qty, 0)
    const valRatio = nearQty / (totalQty || 1)
    const avgRemain = Math.round(batches.reduce((a, b) => a + b.remain, 0) / batches.length)
    return { near, watch, totalQty, nearQty, valRatio, avgRemain }
  }, [batches, warnDays])

  const bucket = useMemo(() => {
    const b = [
      { label: '近效期\n≤90天', value: 0, color: PALETTE.rose },
      { label: '警戒\n91–180天', value: 0, color: PALETTE.amber },
      { label: '正常\n181–365天', value: 0, color: PALETTE.teal },
      { label: '充裕\n>365天', value: 0, color: PALETTE.sea },
    ]
    batches.forEach((x) => {
      const i = x.remain <= 90 ? 0 : x.remain <= 180 ? 1 : x.remain <= 365 ? 2 : 3
      b[i].value += x.qty
    })
    return b.map((x) => ({ ...x, label: x.label.replace('\n', ' ') }))
  }, [batches])

  // FEFO vs FIFO 12 期出库仿真
  const sim = useMemo(() => {
    const fefo = batches.map((b) => ({ ...b }))
    const fifo = batches.map((b) => ({ ...b }))
    const out = []
    for (let m = 1; m <= 12; m++) {
      const need = monthlyOut
      // FEFO：按剩余效期升序出库
      let left = need, wasteFefo = 0
      fefo.sort((a, b) => a.remain - b.remain).forEach((b) => {
        const expired = b.remain <= m * 30 ? b.qty : 0
        if (expired) { wasteFefo += expired; b.qty = 0 }
        const take = Math.min(b.qty, left); b.qty -= take; left -= take
      })
      // FIFO：按生产日期升序（最早入库先出）
      left = need; let wasteFifo = 0
      fifo.sort((a, b) => a.prod.localeCompare(b.prod)).forEach((b) => {
        const expired = b.remain <= m * 30 ? b.qty : 0
        if (expired) { wasteFifo += expired; b.qty = 0 }
        const take = Math.min(b.qty, left); b.qty -= take; left -= take
      })
      out.push({
        x: `M${m}`,
        FEFO报废: wasteFefo,
        FIFO报废: wasteFifo,
        FEFO近效期库存: fefo.filter((b) => b.remain <= 120 && b.qty > 0).reduce((a, b) => a + b.qty, 0),
      })
    }
    return out
  }, [batches, monthlyOut])

  const totalWaste = sim.reduce((a, b) => a + b.FEFO报废, 0)
  const totalWasteFifo = sim.reduce((a, b) => a + b.FIFO报废, 0)

  return (
    <div>
      <ModuleHeader phase="第二层：采购与库存 · 模块 04" num="04" title="药品批次与效期管理"
        desc="以批次为最小管控单元，实施 FEFO（近效期先出）出库策略、效期分级预警与报废仿真，加强药品全生命周期控制，降低近效期损耗。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <KpiGrid cols={5} items={[
        { label: '在库批次数', value: batches.length, unit: '批', color: PALETTE.teal },
        { label: '在库总量', value: fmt(stats.totalQty), unit: currentCase?.unit || '单位', color: '#14313A' },
        { label: `近效期(≤${warnDays}天)`, value: stats.near.length, unit: '批', sub: `占比 ${(stats.valRatio * 100).toFixed(1)}%`, color: PALETTE.rose },
        { label: '平均剩余效期', value: stats.avgRemain, unit: '天', color: PALETTE.sea },
        { label: 'FEFO 12期报废', value: fmt(totalWaste), unit: currentCase?.unit || '单位', sub: `FIFO 为 ${fmt(totalWasteFifo)}`, color: PALETTE.amber },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4 mb-4">
        <Card title="效期管控参数" tag="实时预警" className="lg:col-span-4">
          <Slider label="近效期预警阈值" value={warnDays} min={30} max={240} step={10} unit=" 天" onChange={setWarnDays}
            hint="GSP 通常要求对距有效期不足 6 个月药品重点监控" />
          <Slider label="月度出库量" value={monthlyOut} min={500} max={8000} step={100} unit=" 单位" onChange={setMonthlyOut} />
          <div className="mt-3">
            <Note tone={stats.near.length ? 'rose' : 'teal'} title={stats.near.length ? `${stats.near.length} 个批次触发近效期预警` : '近效期风险可控'}>
              {stats.near.length
                ? `建议立即启动优先出库、院内/跨区调拨或渠道协同促销，避免到期报废。涉及批次：${stats.near.map((b) => b.batch).join('、')}。`
                : '当前无批次落入预警阈值内，维持 FEFO 常规出库与月度效期巡检即可。'}
            </Note>
          </div>
          <div className="mt-4">
            <div className="mini-title mb-2">效期结构分布（按数量）</div>
            <DonutChart items={bucket.map((b) => ({ label: b.label, value: b.value, color: b.color }))} size={160} thickness={20} centerValue={fmt(stats.totalQty)} centerLabel="在库总量" />
          </div>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          <Card title="FEFO vs FIFO 出库策略报废仿真" tag="12 期滚动">
            <LineChart height={225} yMin={0}
              data={sim}
              series={[
                { key: 'FEFO报废', name: 'FEFO 近效期先出 · 报废', color: PALETTE.teal, width: 2.6, area: true },
                { key: 'FIFO报废', name: 'FIFO 先进先出 · 报废', color: PALETTE.rose, dash: '5 4', width: 2 },
                { key: 'FEFO近效期库存', name: 'FEFO 近效期库存', color: PALETTE.amber, width: 1.6 },
              ]} />
            <div className="text-[11px] muted mt-1">
              累计报废对比：FEFO {fmt(totalWaste)} vs FIFO {fmt(totalWasteFifo)}，近效期优先出库可降低效期损耗约 {totalWasteFifo ? Math.round((1 - totalWaste / totalWasteFifo) * 100) : 0}%。
            </div>
          </Card>
          <Card title="批次剩余效期分布" tag="数量切片">
            <BarChart items={bucket} height={165} colorByItem />
          </Card>
        </div>
      </div>

      <Card title="批次效期台账明细" tag="按剩余效期升序 (FEFO 队列)" right={<Tabs tabs={[{ id: 'fefo', label: '全部批次' }, { id: 'near', label: `仅近效期(${stats.near.length})` }]} active={tab} onChange={setTab} />}>
        <DataTable columns={[
          { key: 'batch', label: '批号' },
          { key: 'prod', label: '生产日期' },
          { key: 'exp', label: '有效期至' },
          { key: 'qty', label: '在库数量', align: 'right', mono: true },
          { key: 'remain', label: '剩余效期(天)', align: 'right', mono: true },
          { key: 'shelf', label: '总效期(月)', align: 'right', mono: true },
          { key: 'status', label: '状态', render: (r) => r.remain <= warnDays ? <Badge tone="rose">近效期预警</Badge> : r.remain <= warnDays * 2 ? <Badge tone="amber">重点关注</Badge> : <Badge tone="teal">正常</Badge> },
        ]} rows={(tab === 'near' ? stats.near : batches).slice().sort((a, b) => a.remain - b.remain)} />
      </Card>
    </div>
  )
}
