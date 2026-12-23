import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Slider, Note, DataTable, SectionTitle, ModuleHeader, Badge } from '../components/UI'
import { LineChart, BarChart, Gauge, PALETTE } from '../components/Charts'
import { mulberry32, fmt, round } from '../data/cases'

const ROUTES = [
  { name: '华东干线 · 沪→杭', hours: 12, ambient: 31, pcm: 24, excursions: 0, compliance: 99.8 },
  { name: '华南干线 · 广→深', hours: 8, ambient: 35, pcm: 20, excursions: 1, compliance: 98.2 },
  { name: '西南山区 · 蓉→渝', hours: 18, ambient: 28, pcm: 18, excursions: 2, compliance: 95.4 },
  { name: '跨省空运 · 京→沪', hours: 10, ambient: 26, pcm: 28, excursions: 0, compliance: 99.9 },
  { name: '末端配送 · 市内医院', hours: 6, ambient: 33, pcm: 12, excursions: 1, compliance: 97.1 },
]

// 解析案例温区字符串为上下限（如 "2–8℃"、"常温 ≤25℃"、"阴凉 ≤20℃"）
function parseTempRange(s) {
  if (!s) return { lower: 2, upper: 8, label: '2–8℃' }
  const range = s.match(/(\d+)\s*[–~\-]\s*(\d+)/)
  if (range) return { lower: Number(range[1]), upper: Number(range[2]), label: s }
  const cap = s.match(/≤\s*(\d+)/)
  if (cap) return { lower: 0, upper: Number(cap[1]), label: s }
  return { lower: 0, upper: 30, label: s }
}

export default function Module06({ currentCase, onPrev, onNext }) {
  const [hours, setHours] = useState(24)
  const [ambient, setAmbient] = useState(32)
  const [setPoint, setSetPoint] = useState(5)
  const [pcm, setPcm] = useState(20)
  const [doorOpen, setDoorOpen] = useState(2)

  // 温区随当前案例切换（2–8℃ / 常温≤25℃ / 阴凉≤20℃ 等）
  const band = useMemo(() => parseTempRange(currentCase?.tempRange), [currentCase?.id])

  // 设定点随温区中值联动
  React.useEffect(() => {
    setSetPoint(Math.round(((band.lower + band.upper) / 2) * 2) / 2)
  }, [currentCase?.id])

  const sim = useMemo(() => {
    const rnd = mulberry32(909)
    const lower = band.lower, upper = band.upper
    const doorTimes = Array.from({ length: doorOpen }, (_, i) => Math.round(4 + (i + 1) * (hours / (doorOpen + 1))))
    const data = []
    let temp = setPoint
    const events = []
    for (let h = 0; h <= hours; h++) {
      // 相变材料在 pcm 小时内维持设定点，之后向环境温度缓慢漂移
      const drift = h > pcm ? (ambient - setPoint) * Math.min(1, (h - pcm) / 18) * 0.75 : 0
      const doorSpike = doorTimes.includes(h) ? 2.6 + rnd() * 1.4 : 0
      const noise = (rnd() - 0.5) * 0.9
      temp = Math.min(ambient - 1, setPoint + drift + doorSpike + noise)
      const low = temp < lower, high = temp > upper
      if ((low || high) && !events.some((e) => e.h >= h - 1 && e.type === (high ? '超温' : '低温'))) {
        events.push({ h, type: high ? '超温' : '低温', temp: round(temp, 1), dur: 1, action: high ? '启动蓄冷板/转冷链箱' : '检查制冷机组设定' })
      }
      if (doorTimes.includes(h)) events.push({ h, type: '开门装卸', temp: round(temp, 1), dur: 1, action: '压缩装卸时长，复核门封' })
      data.push({ x: `${h}h`, 箱内温度: round(temp, 1), 合规下限: lower, 合规上限: upper })
    }
    const vals = data.map((d) => d.箱内温度 + 273.15)
    const EaR = 8300
    const mkt = -EaR / Math.log(vals.reduce((a, t) => a + Math.exp(-EaR / t), 0) / vals.length) - 273.15
    const ok = data.filter((d) => d.箱内温度 >= lower && d.箱内温度 <= upper).length
    const excursions = data.filter((d) => d.箱内温度 > upper || d.箱内温度 < lower).length
    const maxTemp = Math.max(...data.map((d) => d.箱内温度))
    // 等效效期损耗：以 5℃ 为基准，每高于 1℃ 约加速 3.5%/h 粗略估计
    // 等效效期损耗：Q10 加速模型，折算为占整段效期的比例
    // 速率为 setPoint 基准的 2^((MKT−setPoint)/10)，再乘运输时长占 shelfLife 时长的比重
    const shelfHours = (currentCase?.shelfLife || 18) * 30 * 24
    const accel = Math.pow(2, (mkt - setPoint) / 10)
    const loss = Math.max(0, (accel - 1) * (hours / shelfHours) * 100)
    return { data, lower, upper, mkt: round(mkt, 2), compliance: round((ok / data.length) * 100, 1), excursions, maxTemp: round(maxTemp, 1), loss: round(loss, 3), events: events.sort((a, b) => a.h - b.h) }
  }, [hours, ambient, setPoint, pcm, doorOpen, band, currentCase?.shelfLife])

  return (
    <div>
      <ModuleHeader phase="第三层：冷链与器械 · 模块 06" num="06" title="药品冷链运输监控"
        desc="针对 2–8℃ 温区药品，模拟运输全程温度轨迹、相变材料续航与开门装卸冲击，测算 MKT 平均动力学温度、合规率与效期损耗，强化运输过程质量管理。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <KpiGrid cols={5} items={[
        { label: '温控合规率', value: sim.compliance, unit: '%', color: sim.compliance >= 98 ? PALETTE.teal : PALETTE.amber, sub: `${band.label} 区间占比` },
        { label: 'MKT 平均动力学温度', value: sim.mkt, unit: '℃', color: PALETTE.sea, sub: '等效温度评估' },
        { label: '最高温度', value: sim.maxTemp, unit: '℃', color: sim.maxTemp > 8 ? PALETTE.rose : PALETTE.teal },
        { label: '温度偏离时点', value: sim.excursions, unit: 'h', color: sim.excursions > 0 ? PALETTE.rose : PALETTE.teal },
        { label: '预估效期损耗', value: sim.loss, unit: '%', color: PALETTE.amber, sub: '相对 5℃ 基准' },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4 mb-4">
        <Card title="运输温控参数沙盘" tag="冷链仿真" className="lg:col-span-4">
          <Slider label="运输时长" value={hours} min={4} max={48} step={2} unit=" h" onChange={setHours} />
          <Slider label="外部环境温度" value={ambient} min={18} max={42} step={1} unit=" ℃" onChange={setAmbient} />
          <Slider label="温控设定点" value={setPoint} min={band.lower} max={band.upper} step={0.5} unit=" ℃" format={(v) => v.toFixed(1)} onChange={setSetPoint} />
          <Slider label="相变材料续航" value={pcm} min={4} max={48} step={2} unit=" h" onChange={setPcm} />
          <Slider label="开门装卸次数" value={doorOpen} min={0} max={6} step={1} unit=" 次" onChange={setDoorOpen} />
          <div className="mt-3 flex justify-center">
            <Gauge value={sim.compliance} max={100} label="温控合规率" unit="%" color={sim.compliance >= 98 ? PALETTE.teal : PALETTE.amber} size={175} />
          </div>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          <Card title="全程温度监测轨迹" tag={`${band.label} 合规带`} right={<Badge tone={sim.excursions ? 'rose' : 'teal'}>{sim.excursions ? '存在断链风险' : '全程合规'}</Badge>}>
            <LineChart data={sim.data} height={245} yMin={0}
              band={{ lower: sim.data.map(() => sim.lower), upper: sim.data.map(() => sim.upper) }}
              series={[{ key: '箱内温度', name: '箱内实测温度', color: PALETTE.sea, width: 2.4, dots: false }]}
              refLines={[{ y: band.upper, color: PALETTE.rose, label: `上限 ${band.upper}℃` }, { y: band.lower, color: PALETTE.sea, label: `下限 ${band.lower}℃` }]} />
            <div className="text-[11px] muted mt-1">浅色带为 GSP 允许的 2–8℃ 合规温区，虚线为报警阈值；超出区间即触发冷链偏差预警与质量评估流程。</div>
          </Card>
          <Card title="各运输线路合规率对比" tag="线路切片">
            <BarChart horizontal height={190} unit="%" colorByItem
              items={ROUTES.map((r) => ({ label: r.name, value: r.compliance, color: r.compliance >= 98 ? PALETTE.teal : r.compliance >= 96 ? PALETTE.amber : PALETTE.rose }))} />
          </Card>
        </div>
      </div>

      <Card title="温控偏差与处置事件日志" tag={`${sim.events.length} 条事件`}>
        <DataTable columns={[
          { key: 'h', label: '时点', render: (r) => `${r.h} h` },
          { key: 'type', label: '事件类型', render: (r) => <Badge tone={r.type === '超温' ? 'rose' : r.type === '低温' ? 'amber' : 'sea'}>{r.type}</Badge> },
          { key: 'temp', label: '记录温度(℃)', align: 'right', mono: true },
          { key: 'action', label: '建议处置措施' },
        ]} rows={sim.events.length ? sim.events : [{ h: '—', type: '无偏差', temp: '—', action: '全程温控稳定，无需偏差处置' }]} />
      </Card>
    </div>
  )
}
