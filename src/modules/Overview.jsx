import React from 'react'
import { Card, SectionTitle, KpiGrid, Badge } from '../components/UI'
import { MODULES, PHASES, CASES, fmt } from '../data/cases'

const MAINLINE = [
  { n: '01', t: '理论建模与场景认知', d: '代数模型与六大医药案例建立分析基础' },
  { n: '02', t: '采购、批次与库存', d: '优化供应资源、控制效期与合理储备' },
  { n: '03', t: '冷链与器械协同', d: '温控过程管理与医疗物资保障' },
  { n: '04', t: '质量追溯与风险应急', d: '全程质量信息与短缺预警响应' },
  { n: '05', t: '仿真诊断与决策成果', d: 'Python 仿真、AI 诊断与报告导出' },
]

export default function Overview({ currentCase, onNavigate, completed }) {
  return (
    <div className="animate-fade-up">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2.5">
          <span className="slice-label">平台定位与核心主线</span>
          <Badge tone="teal">Vite · React · Tailwind CSS</Badge>
        </div>
        <h1 className="text-[28px] leading-tight font-bold tracking-tight text-ink">医药供应链智能管理 WebApp 实验室</h1>
        <p className="text-[13px] text-slate-500 mt-2 max-w-4xl leading-relaxed">
          医药供应链智能管理是保障药品安全、医疗物资稳定供应和医疗服务高效运行的重要基础。平台围绕药品采购、仓储、运输、质量控制和医疗物资保障全过程，
          构建理论模型与行业实践相结合的智能化实验平台，将医药质量管理、精细化库存控制、冷链物流、供应风险防控与智能决策有机融合。
        </p>
      </div>

      <KpiGrid cols={4} items={[
        { label: '功能模块', value: 11, unit: '个', sub: '覆盖全链路', color: '#2E9B87' },
        { label: '实战案例', value: CASES.length, unit: '个', sub: '36 期历史序列', color: '#3B82B8' },
        { label: '实验层次', value: 5, unit: '层', sub: '循序渐进', color: '#D99B3C' },
        { label: '当前标的', value: currentCase?.id, unit: '', sub: currentCase?.tag, color: '#7C6AC8' },
      ]} />

      <SectionTitle>核心学习主线</SectionTitle>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 mb-6">
        {MAINLINE.map((m) => (
          <div key={m.n} className="card-soft p-3.5 border-l-[3px] border-l-teal-500">
            <div className="font-mono text-[11px] font-bold text-teal-600 mb-1">{m.n}</div>
            <div className="text-[12.5px] font-semibold text-ink mb-1">{m.t}</div>
            <div className="text-[11px] text-slate-500 leading-relaxed">{m.d}</div>
          </div>
        ))}
      </div>

      <SectionTitle>五层次 · 十一功能模块全景</SectionTitle>
      <div className="space-y-4 mb-6">
        {PHASES.map((p) => (
          <div key={p.id}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[12px] font-semibold text-ink">{p.name}</span>
              <span className="text-[10.5px] text-slate-400">{p.desc}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {MODULES.filter((m) => m.phase === p.id).map((m) => {
                const done = completed.includes(m.id)
                return <div key={m.id} onClick={() => onNavigate(m.id)}
                  className="card p-4 cursor-pointer hover:-translate-y-0.5 hover:border-teal-300 transition-all group">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">模块 {m.num}</span>
                    {done && <Badge tone="teal">已完成</Badge>}
                  </div>
                  <div className="text-[13px] font-semibold text-ink group-hover:text-teal-700 transition mb-1">{m.title}</div>
                  <div className="text-[11px] text-slate-500 leading-relaxed">{m.desc}</div>
                  <div className="text-[10.5px] text-teal-600 mt-2 font-medium">进入实验切片 →</div>
                </div>
              })}
            </div>
          </div>
        ))}
      </div>

      <Card title="六大行业实战案例速览" tag="点击卡片进入案例库" right={<button onClick={() => onNavigate(2)} className="text-[11px] text-teal-700 hover:underline font-medium">进入案例库 →</button>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {CASES.map((x) => <div key={x.id} onClick={() => onNavigate(2)} className="rounded-xl border border-[#e8f0ed] bg-[#FAFCFB] p-3 cursor-pointer hover:border-teal-300 transition">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="font-mono text-[10px] font-bold text-teal-700">{x.id}</span>
              <span className="text-[10.5px] text-slate-500">{x.tag}</span>
            </div>
            <div className="text-[11.5px] font-semibold text-ink truncate mb-1.5">{x.title}</div>
            <div className="flex items-center gap-3 text-[10.5px] text-slate-500 font-mono">
              <span>月均 {fmt(x.avg)}</span><span>CV {x.cv}%</span><span>{x.tempRange}</span>
            </div>
          </div>)}
        </div>
      </Card>
    </div>
  )
}
