import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Slider, Note, DataTable, SectionTitle, ModuleHeader, Badge } from '../components/UI'
import { BarChart, LineChart, DonutChart, FlowChain, PALETTE, SERIES_COLORS } from '../components/Charts'
import SPDAnimation from '../components/SPDAnimation'
import { mulberry32, fmt, round } from '../data/cases'

const DEVICE_CATS = [
  { label: '高值介入耗材', value: 42 },
  { label: '体外诊断 IVD', value: 26 },
  { label: '影像与设备', value: 18 },
  { label: '低值医用耗材', value: 14 },
]

export default function Module07({ currentCase, onPrev, onNext }) {
  const [surgeries, setSurgeries] = useState(320)
  const [perOp, setPerOp] = useState(2.4)
  const [buffer, setBuffer] = useState(1.3)
  const [spdCycle, setSpdCycle] = useState(3)
  const [unitPrice, setUnitPrice] = useState(3800)

  const monthly = useMemo(() => {
    const rnd = mulberry32(707)
    const arr = []
    for (let m = 1; m <= 12; m++) {
      const season = 1 + 0.12 * Math.cos(((m - 11) / 12) * 2 * Math.PI)
      const q4 = m % 3 === 0 ? 1.08 : 1
      const ops = Math.round(surgeries * season * q4 * (0.95 + rnd() * 0.1))
      arr.push({ x: `${m}月`, 手术台数: ops, 耗材消耗: Math.round(ops * perOp), 备货量: Math.round(ops * perOp * buffer) })
    }
    return arr
  }, [surgeries, perOp, buffer])

  const kpi = useMemo(() => {
    const avgUse = surgeries * perOp
    const target = Math.round(avgUse * buffer * (spdCycle / 30 + 0.5))
    const stockValue = target * unitPrice
    const turnover = (target / avgUse) * 30
    const shortRisk = Math.max(0, Math.round((1 - buffer / 1.5) * 100))
    return { avgUse: Math.round(avgUse), target, stockValue, turnover: round(turnover, 1), shortRisk }
  }, [surgeries, perOp, buffer, spdCycle, unitPrice])

  const udiNodes = [
    { title: '注册与采购', desc: 'UDI-DI 主标识入库，核对注册证与资质效期', badge: '器械注册证', color: PALETTE.teal },
    { title: 'SPD 定数包', desc: '按术式套包预配，扫码绑定 UDI-PI 批次', badge: '智能柜', color: PALETTE.sea },
    { title: '手术领用', desc: '扫码计费与术式关联，实时扣减院内库存', badge: '术中核销', color: PALETTE.violet },
    { title: '追溯与召回', desc: '患者—耗材—批号双向可查，支持精准召回', badge: 'UDI 全链路', color: PALETTE.amber },
  ]

  return (
    <div>
      <ModuleHeader phase="第三层：冷链与器械 · 模块 07" num="07" title="医疗器械供应链管理"
        desc="围绕高值医用耗材 SPD（供应—加工—配送）模式，联动手术排程、定数包备货与 UDI 唯一标识追溯，拓展医疗物资协同保障场景。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <SectionTitle>UDI 唯一标识全链路协同</SectionTitle>
      <FlowChain nodes={udiNodes} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-5 mb-4">
        <Card title="SPD 备货联动沙盘" tag="术式驱动" className="lg:col-span-4">
          <Slider label="月均手术台数" value={surgeries} min={80} max={900} step={10} unit=" 台" onChange={setSurgeries} />
          <Slider label="单台耗材用量" value={perOp} min={0.5} max={6} step={0.1} unit=" 套/台" format={(v) => v.toFixed(1)} onChange={setPerOp} />
          <Slider label="备货安全系数" value={buffer} min={1} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={setBuffer} />
          <Slider label="SPD 配送周期" value={spdCycle} min={1} max={14} step={1} unit=" 天" onChange={setSpdCycle} />
          <Slider label="单套耗材均价" value={unitPrice} min={500} max={15000} step={100} unit=" 元" onChange={setUnitPrice} />
          <Note className="mt-2" tone={kpi.shortRisk > 30 ? 'amber' : 'teal'}>
            高值耗材单价高、规格多：备货系数过低将造成手术延误，过高则沉淀大量院内资金。建议结合术式排程实施定数包动态补货。
          </Note>
        </Card>
        <div className="lg:col-span-8 space-y-4">
          <KpiGrid cols={4} items={[
            { label: '月均耗材消耗', value: fmt(kpi.avgUse), unit: '套', color: PALETTE.teal },
            { label: '建议定数包库存', value: fmt(kpi.target), unit: '套', color: PALETTE.sea },
            { label: '库存占用资金', value: fmt(kpi.stockValue / 10000, 1), unit: '万元', color: PALETTE.amber },
            { label: '库存周转天数', value: kpi.turnover, unit: '天', color: PALETTE.violet },
          ]} />
          <Card title="手术排程与耗材备货月度联动" tag="12 期">
            <BarChart items={monthly.map((m) => ({ label: m.x, value: m.手术台数, color: PALETTE.sea }))} height={205} unit=" 台" />
            <LineChart data={monthly} height={170}
              series={[
                { key: '耗材消耗', name: '实际耗材消耗', color: PALETTE.teal, area: true },
                { key: '备货量', name: 'SPD 备货基准', color: PALETTE.amber, dash: '5 4' },
              ]} />
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card title="医疗器械品类构成" tag="采购金额占比" className="lg:col-span-5">
          <DonutChart items={DEVICE_CATS.map((d, i) => ({ ...d, color: SERIES_COLORS[i] }))} size={185} centerValue="4类" centerLabel="器械大类" />
        </Card>
        <Card title="高值耗材 SPD 品类管理要点" tag="院内协同" className="lg:col-span-7">
          <DataTable columns={[
            { key: 'cat', label: '品类' },
            { key: 'mode', label: '供应模式' },
            { key: 'key', label: '核心管控点' },
            { key: 'level', label: '缺货影响', render: (r) => <Badge tone={r.level === '极高' ? 'rose' : r.level === '高' ? 'amber' : 'teal'}>{r.level}</Badge> },
          ]} rows={[
            { cat: '冠脉支架 / 球囊', mode: '寄售 + 定数包', key: '规格型号齐套、术中即时补给', level: '极高' },
            { cat: '骨科植入物', mode: '手术预约备货', key: 'Implant 有效期与灭菌批次', level: '高' },
            { cat: '体外诊断试剂', mode: '检验科联动补货', key: '2–8℃ 冷链与开瓶效期', level: '高' },
            { cat: '低值耗材', mode: '智能柜自动补货', key: '消耗自动核销与最低库存', level: '中' },
          ]} />
        </Card>
      </div>

      <SectionTitle>实境案例动态推演</SectionTitle>
      <SPDAnimation />
    </div>
  )
}
