import React, { useMemo } from 'react'
import { Card, KpiGrid, Badge, Note, SectionTitle, ModuleHeader, DataTable } from '../components/UI'
import { LineChart, BarChart, PALETTE } from '../components/Charts'
import { CASES, mean, std, fmt } from '../data/cases'

function histogram(data, bins = 8) {
  const min = Math.min(...data), max = Math.max(...data)
  const step = (max - min) / bins || 1
  const counts = Array(bins).fill(0)
  data.forEach((v) => {
    const i = Math.min(bins - 1, Math.floor((v - min) / step))
    counts[i]++
  })
  return counts.map((c, i) => ({ label: `${Math.round(min + i * step)}`, value: c }))
}

export default function Module02({ currentCase, onSelectCase, onPrev, onNext, onNavigate }) {
  const loaded = currentCase || CASES[0]
  const hist = useMemo(() => histogram(loaded.demand), [loaded.id])
  const trend = useMemo(() => {
    const x = loaded.demand.map((_, i) => i)
    const mx = mean(x), my = mean(loaded.demand)
    return loaded.demand.reduce((s, y, i) => s + (x[i] - mx) * (y - my), 0) / (x.reduce((s, v) => s + (v - mx) ** 2, 0) || 1)
  }, [loaded.id])

  return (
    <div>
      <ModuleHeader phase="第一层：理论与案例 · 模块 02" num="02" title="医药行业六大实战案例库"
        desc="选择任意真实医药业务形态的 36 期历史需求序列一键载入实验工作台，后续采购、效期、补货、冷链、追溯与风险分析将自动围绕所选案例展开。"
        currentCase={loaded} onPrev={onPrev} onNext={onNext} />

      <SectionTitle>六大典型医药业务场景 · 点击卡片载入工作台</SectionTitle>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 mb-6">
        {CASES.map((c, idx) => {
          const active = c.id === loaded.id
          return (
            <div key={c.id} onClick={() => onSelectCase(c.id)}
              className={`card p-4 cursor-pointer transition-all hover:-translate-y-0.5 ${active ? 'ring-2 ring-teal-500 border-teal-300 bg-teal-50/30' : 'hover:border-teal-200'}`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10.5px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">{c.id}</span>
                  <span className="text-[11px] text-slate-500">{c.code}</span>
                </div>
                {active ? <Badge tone="teal">当前载入</Badge> : <span className="text-[10.5px] text-teal-600 font-medium">载入案例 →</span>}
              </div>
              <h4 className="text-[13.5px] font-semibold text-ink leading-snug mb-1">{c.title}</h4>
              <div className="text-[11px] text-slate-400 mb-2.5">标的物料：{c.item}</div>
              <p className="text-[11px] text-slate-500 leading-relaxed mb-3 line-clamp-3">{c.desc}</p>
              <div className="flex flex-wrap gap-1 mb-3">
                {c.features.map((f) => <span key={f} className="chip bg-[#F1F7F5] text-teal-800">{f}</span>)}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#eef4f2] text-center">
                <div><div className="text-[10px] text-slate-400">月均需求</div><div className="font-mono text-[13px] font-semibold text-ink">{fmt(c.avg)}</div></div>
                <div><div className="text-[10px] text-slate-400">变异系数</div><div className="font-mono text-[13px] font-semibold text-ink">{c.cv}%</div></div>
                <div><div className="text-[10px] text-slate-400">交期 / SL</div><div className="font-mono text-[12px] font-semibold text-ink">{c.leadTime}期 / {(c.sl * 100).toFixed(0)}%</div></div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <div className="lg:col-span-8 space-y-4">
          <Card title={`${loaded.id} · 36 期历史需求时序`} tag={loaded.tag} right={<span className="text-[11px] muted">单位：{loaded.unit}</span>}>
            <LineChart data={loaded.demand.map((v, i) => ({ x: `M${i + 1}`, 需求: v }))}
              series={[{ key: '需求', name: '实际需求量', color: PALETTE.teal, area: true }]} height={240} />
          </Card>
          <Card title="需求分布直方图" tag="波动形态">
            <BarChart items={hist} height={165} colorByItem />
          </Card>
        </div>
        <div className="lg:col-span-4 space-y-4">
          <Card title="标的与业务档案">
            <div className="space-y-2 text-[12px]">
              <div className="flex justify-between"><span className="muted">标的物料</span><span className="font-medium text-right max-w-[60%]">{loaded.item}</span></div>
              <div className="flex justify-between"><span className="muted">储运温区</span><Badge tone="sea">{loaded.tempRange}</Badge></div>
              <div className="flex justify-between"><span className="muted">有效期</span><span className="font-mono">{loaded.shelfLife} 个月</span></div>
              <div className="flex justify-between"><span className="muted">仓储形态</span><span className="font-medium">{loaded.storage}</span></div>
              <div className="flex justify-between"><span className="muted">线性趋势斜率</span><span className="font-mono">{trend >= 0 ? '+' : ''}{trend.toFixed(1)} /月</span></div>
            </div>
            <div className="mt-4">
              <KpiGrid cols={2} items={[
                { label: '月均需求', value: fmt(loaded.avg), unit: loaded.unit },
                { label: '标准差', value: fmt(loaded.std), unit: loaded.unit },
                { label: '峰值需求', value: fmt(loaded.max), unit: loaded.unit },
                { label: '服务水平目标', value: `${(loaded.sl * 100).toFixed(0)}%`, color: PALETTE.teal },
              ]} />
            </div>
          </Card>
          <Note title="核心供应链协同痛点" tone="amber">{loaded.painPoint}</Note>
          <div className="card p-4">
            <div className="mini-title mb-2">基于当前案例继续实验</div>
            <div className="flex flex-wrap gap-1.5">
              {[3, 4, 5, 6, 9].map((m) => (
                <button key={m} onClick={() => onNavigate(m)} className="px-2.5 py-1 text-[11px] rounded-lg bg-teal-50 text-teal-700 border border-teal-100 hover:bg-teal-100 transition">
                  模块 {String(m).padStart(2, '0')} →
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Card title="六大案例关键参数对照" tag="横向速览">
        <DataTable columns={[
          { key: 'id', label: '编号' },
          { key: 'tag', label: '业务类型' },
          { key: 'avg', label: '月均需求', align: 'right', mono: true },
          { key: 'cv', label: '变异系数', align: 'right', render: (r) => `${r.cv}%` },
          { key: 'leadTime', label: '交期(月)', align: 'right', mono: true },
          { key: 'sl', label: '服务水平', align: 'right', render: (r) => `${(r.sl * 100).toFixed(0)}%` },
          { key: 'tempRange', label: '温区' },
          { key: 'shelfLife', label: '效期(月)', align: 'right', mono: true },
        ]} rows={CASES} highlightRow />
      </Card>
    </div>
  )
}
