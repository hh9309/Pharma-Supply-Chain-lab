import React from 'react'

export function ModuleHeader({ phase, num, title, desc, currentCase, onPrev, onNext, extra }) {
  return (
    <div className="mb-6 animate-fade-up">
      <div className="flex flex-wrap items-center gap-2 mb-2.5">
        <span className="slice-label">{phase}</span>
        <span className="text-[11px] font-mono font-semibold text-teal-700 bg-white border border-[#e3edea] px-2 py-0.5 rounded-full">模块 {num}</span>
        {currentCase && <span className="text-[11px] text-slate-500 bg-white border border-[#e3edea] px-2 py-0.5 rounded-full">当前标的：{currentCase.id} · {currentCase.tag}</span>}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-ink">{title}</h1>
          <p className="text-[13px] text-slate-500 mt-1.5 max-w-3xl leading-relaxed">{desc}</p>
        </div>
        <div className="flex items-center gap-2">
          {extra}
          {onPrev && <button onClick={onPrev} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:border-teal-400 hover:text-teal-700 transition">← 上一模块</button>}
          {onNext && <button onClick={onNext} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition">下一模块 →</button>}
        </div>
      </div>
    </div>
  )
}

export function Card({ title, tag, right, children, className = '', bodyClass = '' }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || tag || right) && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            {title && <h3 className="mini-title">{title}</h3>}
            {tag && <span className="chip">{tag}</span>}
          </div>
          {right}
        </div>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  )
}

export function Kpi({ label, value, unit = '', sub, color = '#14313A', icon }) {
  return (
    <div className="card-soft p-3.5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[11px] text-slate-500 font-medium">{label}</span>
        {icon && <span className="text-teal-500">{icon}</span>}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="kpi-num" style={{ color }}>{value}</span>
        {unit && <span className="text-[11px] text-slate-400">{unit}</span>}
      </div>
      {sub && <div className="text-[10.5px] text-slate-400 mt-0.5">{sub}</div>}
    </div>
  )
}

export function KpiGrid({ items = [], cols = 4, className = '' }) {
  const cls = cols === 3 ? 'grid-cols-1 sm:grid-cols-3' : cols === 5 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : cols === 6 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6' : 'grid-cols-2 sm:grid-cols-4'
  return <div className={`grid ${cls} gap-3 ${className}`}>{items.map((k, i) => <Kpi key={i} {...k} />)}</div>
}

export function Slider({ label, value, min, max, step = 1, unit = '', onChange, hint, format }) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11.5px] text-slate-600 font-medium">{label}</span>
        <span className="font-mono text-xs font-semibold text-teal-700">{format ? format(value) : value}{unit}</span>
      </div>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      {hint && <div className="text-[10.5px] text-slate-400 mt-0.5">{hint}</div>}
    </div>
  )
}

export function Tabs({ tabs = [], active, onChange }) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100/80 p-1 rounded-xl">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={`tab-btn ${active === t.id ? 'tab-btn-active' : 'tab-btn-idle'}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Note({ title, children, tone = 'teal', className = '' }) {
  const tones = {
    teal: 'bg-teal-50/80 border-teal-100 text-teal-900',
    amber: 'bg-amber-50/80 border-amber-100 text-amber-900',
    rose: 'bg-rose-50/80 border-rose-100 text-rose-900',
    sea: 'bg-sea-50 border-sea-100 text-sea-700',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 text-[12px] leading-relaxed ${tones[tone] || tones.teal} ${className}`}>
      {title && <div className="font-semibold mb-1">{title}</div>}
      <div className="opacity-90">{children}</div>
    </div>
  )
}

export function DataTable({ columns = [], rows = [], compact = false, highlightRow }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e8f0ed]">
      <table className="w-full text-left text-[11.5px]">
        <thead className="bg-[#F6FAF9] text-slate-500">
          <tr>
            {columns.map((c) => <th key={c.key} className={`font-medium px-3 ${compact ? 'py-2' : 'py-2.5'} whitespace-nowrap ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef4f2]">
          {rows.map((r, i) => (
            <tr key={i} className={highlightRow ? 'bg-teal-50/60' : 'hover:bg-[#FAFCFB]'}>
              {columns.map((c) => (
                <td key={c.key} className={`px-3 ${compact ? 'py-1.5' : 'py-2'} whitespace-nowrap ${c.align === 'right' ? 'text-right font-mono' : ''} ${c.mono ? 'font-mono' : ''}`}>
                  {c.render ? c.render(r, i) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Badge({ children, tone = 'teal' }) {
  const tones = {
    teal: 'bg-teal-50 text-teal-700 border-teal-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100',
    sea: 'bg-sea-50 text-sea-700 border-sea-100',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
  }
  return <span className={`inline-flex items-center text-[10.5px] font-medium px-2 py-0.5 rounded-md border ${tones[tone] || tones.teal}`}>{children}</span>
}

export function SectionTitle({ children, right }) {
  return <div className="flex items-center justify-between gap-2 mb-3">
    <h4 className="text-[12px] font-semibold text-ink pl-2.5 border-l-[3px] border-teal-500">{children}</h4>
    {right}
  </div>
}
