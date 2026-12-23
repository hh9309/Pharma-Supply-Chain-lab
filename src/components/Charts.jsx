import React, { useState } from 'react'

export const PALETTE = {
  teal: '#2E9B87',
  sea: '#3B82B8',
  amber: '#D99B3C',
  violet: '#7C6AC8',
  rose: '#D16B75',
  slate: '#8AA4AC',
  mint: '#7EC9B4',
  ink: '#14313A',
}
export const SERIES_COLORS = ['#2E9B87', '#3B82B8', '#D99B3C', '#7C6AC8', '#D16B75', '#7EC9B4']

const niceMax = (v) => {
  if (v <= 0) return 10
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  const m = n <= 1 ? 1 : n <= 1.5 ? 1.5 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 8 ? 8 : 10
  return m * p
}

// 通用折线 / 面积图
export function LineChart({
  data = [],
  series = [],
  height = 240,
  xKey = 'x',
  yUnit = '',
  yLabel = '',
  xLabel = '',
  band = null, // { lower: [], upper: [] }
  area = false,
  markers = [], // [{ index, color, label }]
  refLines = [], // [{ y, color, label, dash }]
  yMin = 0,
  showLegend = true,
  grid = true,
  smooth = false,
}) {
  const [hover, setHover] = useState(null)
  const W = 680
  const H = height
  const pad = { l: 48, r: 16, t: 16, b: 28 }
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b
  const n = data.length
  if (!n) return <div className="text-xs muted py-8 text-center">暂无数据</div>

  const allVals = []
  series.forEach((s) => data.forEach((d, i) => { if (d[s.key] != null) allVals.push(d[s.key]) }))
  if (band) {
    band.upper.forEach((v) => v != null && allVals.push(v))
    band.lower.forEach((v) => v != null && allVals.push(v))
  }
  refLines.forEach((r) => allVals.push(r.y))
  const maxV = niceMax(Math.max(...allVals, 1) * 1.08)
  const minV = yMin
  const X = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw)
  const Y = (v) => pad.t + ih - ((v - minV) / (maxV - minV || 1)) * ih

  const pathFor = (vals, getX = X) => {
    const pts = vals.map((v, i) => (v == null ? null : [getX(i), Y(v)])).filter(Boolean)
    if (!pts.length) return ''
    if (!smooth) return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i]
      const cx = (p0[0] + p1[0]) / 2
      d += ` C${cx.toFixed(1)},${p0[1].toFixed(1)} ${cx.toFixed(1)},${p1[1].toFixed(1)} ${p1[0].toFixed(1)},${p1[1].toFixed(1)}`
    }
    return d
  }

  const ticks = 4
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => minV + ((maxV - minV) * i) / ticks)
  const xStep = Math.max(1, Math.ceil(n / 9))

  return (
    <div className="relative select-none">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onMouseLeave={() => setHover(null)}>
        {yLabel && <text x={pad.l - 34} y={pad.t - 2} fontSize="10" fill="#8AA4AC">{yLabel}</text>}
        {grid && yTicks.map((v, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke="#E9F0ED" strokeWidth="1" />
            <text x={pad.l - 8} y={Y(v) + 3.5} textAnchor="end" fontSize="10" fill="#8AA4AC" className="font-mono">
              {Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}
            </text>
          </g>
        ))}
        {data.map((d, i) => (i % xStep === 0 || i === n - 1) && (
          <text key={i} x={X(i)} y={H - 14} textAnchor="middle" fontSize="10" fill="#8AA4AC">{d[xKey]}</text>
        ))}
        {xLabel && <text x={W - pad.r} y={H - 2} textAnchor="end" fontSize="10" fill="#8AA4AC">{xLabel}</text>}

        {band && band.upper.length === n && (
          // 置信带：上边界正向 + 下边界反向闭合；reverse 后用 X(n-1-i) 保证从右向左回画，索引映射正确
          <path
            d={`${pathFor(band.upper)} ${pathFor([...band.lower].reverse(), (i) => X(n - 1 - i)).replace('M', 'L')} Z`}
            fill={series[0]?.color || PALETTE.teal}
            fillOpacity="0.11"
          />
        )}

        {refLines.map((r, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(r.y)} y2={Y(r.y)} stroke={r.color || '#D16B75'} strokeWidth="1.2" strokeDasharray={r.dash || '4 4'} />
            {r.label && <text x={W - pad.r - 4} y={Y(r.y) - 4} textAnchor="end" fontSize="9.5" fill={r.color || '#D16B75'}>{r.label}</text>}
          </g>
        ))}

        {series.map((s, si) => {
          const vals = data.map((d) => d[s.key])
          const color = s.color || SERIES_COLORS[si % SERIES_COLORS.length]
          const p = pathFor(vals)
          return (
            <g key={s.key}>
              {area && si === 0 && (
                <path d={`${p} L${X(n - 1)},${Y(minV)} L${X(0)},${Y(minV)} Z`} fill={color} fillOpacity="0.10" />
              )}
              <path d={p} fill="none" stroke={color} strokeWidth={s.width || 2.2} strokeDasharray={s.dash} strokeLinecap="round" strokeLinejoin="round" />
              {s.dots && vals.map((v, i) => v != null && (
                <circle key={i} cx={X(i)} cy={Y(v)} r={2.6} fill="#fff" stroke={color} strokeWidth="1.6" />
              ))}
            </g>
          )
        })}

        {markers.map((m, i) => {
          const d = data[m.index]
          if (!d) return null
          const y = Y(d[m.key || series[0]?.key])
          return (
            <g key={i}>
              <circle cx={X(m.index)} cy={y} r="5" fill="#fff" stroke={m.color || PALETTE.rose} strokeWidth="2" />
              <text x={X(m.index)} y={y - 9} textAnchor="middle" fontSize="9.5" fill={m.color || PALETTE.rose} fontWeight="600">{m.label}</text>
            </g>
          )
        })}

        {hover != null && (
          <g>
            <line x1={X(hover)} x2={X(hover)} y1={pad.t} y2={pad.t + ih} stroke="#B9CFC8" strokeWidth="1" strokeDasharray="3 3" />
            {series.map((s, si) => data[hover]?.[s.key] != null && (
              <circle key={s.key} cx={X(hover)} cy={Y(data[hover][s.key])} r="4" fill="#fff" stroke={s.color || SERIES_COLORS[si % SERIES_COLORS.length]} strokeWidth="2" />
            ))}
          </g>
        )}
        <rect x={pad.l} y={pad.t} width={iw} height={ih} fill="transparent"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            const rel = (e.clientX - rect.left) / rect.width
            setHover(Math.round(clampIdx(rel * (n - 1), n - 1)))
          }} />
      </svg>

      {hover != null && (
        <div className="pointer-events-none absolute top-2 z-10 bg-white/95 border border-[#e3edea] rounded-lg shadow-soft px-2.5 py-1.5 text-[11px]">
          <div className="font-semibold text-ink mb-0.5">{data[hover][xKey]}</div>
          {series.map((s, si) => (
            <div key={s.key} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full" style={{ background: s.color || SERIES_COLORS[si % SERIES_COLORS.length] }} />
              <span className="text-slate-500">{s.name}</span>
              <span className="font-mono font-semibold text-ink">{data[hover][s.key]}{yUnit}</span>
            </div>
          ))}
        </div>
      )}
      {showLegend && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 mt-1.5">
          {series.map((s, si) => (
            <div key={s.key} className="flex items-center gap-1.5 text-[11px] text-slate-600">
              <span className="inline-block w-3 h-0.5 rounded" style={{ background: s.color || SERIES_COLORS[si % SERIES_COLORS.length] }} />
              {s.name}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
const clampIdx = (v, max) => Math.max(0, Math.min(max, Math.round(v)))

// 柱状图（支持纵向 / 横向）
export function BarChart({ items = [], height = 220, horizontal = false, unit = '', colorByItem = false, showValue = true }) {
  const [hover, setHover] = useState(null)
  const W = 680, H = height
  const pad = horizontal ? { l: 120, r: 44, t: 8, b: 10 } : { l: 44, r: 12, t: 18, b: 30 }
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b
  const maxV = niceMax(Math.max(...items.map((d) => Math.abs(d.value)), 1) * 1.12)
  const n = items.length

  return (
    <div className="relative select-none">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        {!horizontal && Array.from({ length: 5 }, (_, i) => {
          const v = (maxV * i) / 4
          const y = pad.t + ih - (v / maxV) * ih
          return <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#E9F0ED" />
            <text x={pad.l - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#8AA4AC" className="font-mono">{v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}</text>
          </g>
        })}
        {items.map((d, i) => {
          const c = d.color || (colorByItem ? SERIES_COLORS[i % SERIES_COLORS.length] : PALETTE.teal)
          if (horizontal) {
            const y = pad.t + (i + 0.5) * (ih / n)
            const bh = Math.min(22, (ih / n) * 0.62)
            const bw = (Math.abs(d.value) / maxV) * iw
            return <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <text x={pad.l - 8} y={y + 3.5} textAnchor="end" fontSize="10.5" fill="#4A646D">{d.label}</text>
              <rect x={pad.l} y={y - bh / 2} width={Math.max(1, bw)} height={bh} rx="4" fill={c} fillOpacity={hover === i ? 1 : 0.85} />
              {showValue && <text x={pad.l + bw + 6} y={y + 3.5} fontSize="10" fill="#4A646D" className="font-mono">{d.value}{unit}</text>}
            </g>
          }
          const slot = iw / n
          const bw = Math.min(38, slot * 0.62)
          const x = pad.l + i * slot + (slot - bw) / 2
          const bh = (Math.abs(d.value) / maxV) * ih
          const y = pad.t + ih - bh
          return <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={x} y={y} width={bw} height={Math.max(1, bh)} rx="4" fill={c} fillOpacity={hover === i ? 1 : 0.86} />
            {showValue && <text x={x + bw / 2} y={y - 5} textAnchor="middle" fontSize="9.5" fill="#4A646D" className="font-mono">{d.value >= 1000 ? `${(d.value / 1000).toFixed(1)}k` : d.value}</text>}
            <text x={x + bw / 2} y={H - 10} textAnchor="middle" fontSize="10" fill="#8AA4AC">{d.label}</text>
          </g>
        })}
      </svg>
    </div>
  )
}

// 堆叠柱状图
export function StackedBar({ categories = [], series = [], height = 230, unit = '' }) {
  const W = 680, H = height
  const pad = { l: 44, r: 12, t: 14, b: 28 }
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b
  const totals = categories.map((_, i) => sumArr(series.map((s) => s.values[i] || 0)))
  const maxV = niceMax(Math.max(...totals, 1) * 1.1)
  const slot = iw / categories.length
  const bw = Math.min(46, slot * 0.62)
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        {Array.from({ length: 5 }, (_, i) => {
          const v = (maxV * i) / 4
          const y = pad.t + ih - (v / maxV) * ih
          return <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#E9F0ED" />
            <text x={pad.l - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#8AA4AC" className="font-mono">{v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}</text>
          </g>
        })}
        {categories.map((cat, i) => {
          const x = pad.l + i * slot + (slot - bw) / 2
          let acc = 0
          return <g key={cat}>
            {series.map((s, si) => {
              const v = s.values[i] || 0
              const h = (v / maxV) * ih
              const y = pad.t + ih - ((acc + v) / maxV) * ih
              acc += v
              return <rect key={s.name} x={x} y={y} width={bw} height={Math.max(0, h)} fill={s.color || SERIES_COLORS[si % SERIES_COLORS.length]} fillOpacity="0.9" />
            })}
            <text x={x + bw / 2} y={H - 9} textAnchor="middle" fontSize="10" fill="#8AA4AC">{cat}</text>
          </g>
        })}
      </svg>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-1">
        {series.map((s, si) => <div key={s.name} className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color || SERIES_COLORS[si % SERIES_COLORS.length] }} />{s.name}
        </div>)}
      </div>
    </div>
  )
}
const sumArr = (a) => a.reduce((x, y) => x + y, 0)

// 环形图
export function DonutChart({ items = [], size = 190, thickness = 26, centerLabel = '', centerValue = '' }) {
  const total = sumArr(items.map((d) => d.value)) || 1
  const r = (size - thickness) / 2
  const cx = size / 2, cy = size / 2
  const C = 2 * Math.PI * r
  let acc = 0
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EDF3F1" strokeWidth={thickness} />
        {items.map((d, i) => {
          const len = (d.value / total) * C
          const dash = `${Math.max(0, len - 2)} ${C}`
          const offset = -acc
          acc += len
          return <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={d.color || SERIES_COLORS[i % SERIES_COLORS.length]} strokeWidth={thickness}
            strokeDasharray={dash} strokeDashoffset={offset} transform={`rotate(-90 ${cx} ${cy})`} strokeLinecap="butt" />
        })}
        <text x={cx} y={cy - 2} textAnchor="middle" fontSize="20" fontWeight="700" fill="#14313A" className="font-mono">{centerValue}</text>
        <text x={cx} y={cy + 15} textAnchor="middle" fontSize="10" fill="#8AA4AC">{centerLabel}</text>
      </svg>
      <div className="space-y-1.5 min-w-[120px]">
        {items.map((d, i) => <div key={i} className="flex items-center justify-between gap-3 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: d.color || SERIES_COLORS[i % SERIES_COLORS.length] }} />
            <span className="text-slate-600">{d.label}</span>
          </div>
          <span className="font-mono font-semibold text-ink">{d.value}<span className="text-slate-400"> ({Math.round((d.value / total) * 100)}%)</span></span>
        </div>)}
      </div>
    </div>
  )
}

// 热力矩阵
export function Heatmap({ rows = [], cols = [], values = [], color = 'teal' }) {
  const flat = values.flat().filter((v) => v != null)
  const maxV = Math.max(...flat, 1), minV = Math.min(...flat, 0)
  const norm = (v) => (v - minV) / (maxV - minV || 1)
  const bg = (v) => {
    const t = norm(v)
    if (color === 'amber') return `rgba(217,155,60,${(0.12 + t * 0.78).toFixed(2)})`
    return `rgba(46,155,135,${(0.10 + t * 0.78).toFixed(2)})`
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[11px] border-separate border-spacing-1">
        <thead>
          <tr>
            <th className="w-16" />
            {cols.map((c) => <th key={c} className="font-medium text-slate-500 pb-1 text-center">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => <tr key={r}>
            <td className="font-medium text-slate-500 pr-1 text-right whitespace-nowrap">{r}</td>
            {cols.map((c, ci) => {
              const v = values[ri]?.[ci]
              return <td key={c} title={`${r} · ${c}: ${v}`} className="rounded-md text-center font-mono py-2 font-medium"
                style={{ background: v == null ? '#F3F7F6' : bg(v), color: v != null && norm(v) > 0.6 ? '#fff' : '#3A5760' }}>
                {v ?? '—'}
              </td>
            })}
          </tr>)}
        </tbody>
      </table>
    </div>
  )
}

// 雷达图
export function RadarChart({ axes = [], series = [], size = 300 }) {
  const cx = size / 2, cy = size / 2 + 4, R = size * 0.34
  const n = axes.length
  const ang = (i) => (i / n) * 2 * Math.PI - Math.PI / 2
  const pt = (i, r) => [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r]
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[320px] mx-auto h-auto">
      {[0.25, 0.5, 0.75, 1].map((l) => (
        <polygon key={l} points={axes.map((_, i) => pt(i, R * l).join(',')).join(' ')} fill="none" stroke="#E3EDEA" strokeWidth="1" />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, R)
        return <g key={a}>
          <line x1={cx} y1={cy} x2={x} y2={y} stroke="#E3EDEA" />
          <text x={pt(i, R + 22)[0]} y={pt(i, R + 22)[1] + 3} textAnchor="middle" fontSize="10" fill="#5B747D">{a}</text>
        </g>
      })}
      {series.map((s, si) => {
        const c = s.color || SERIES_COLORS[si % SERIES_COLORS.length]
        const pts = s.values.map((v, i) => pt(i, R * Math.max(0.05, Math.min(1, v / 100))))
        return <g key={s.name}>
          <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={c} fillOpacity="0.16" stroke={c} strokeWidth="2" />
          {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.6" fill={c} />)}
        </g>
      })}
    </svg>
  )
}

// 半圆仪表盘
export function Gauge({ value = 0, max = 100, label = '', unit = '', color = PALETTE.teal, size = 180 }) {
  const cx = size / 2, cy = size * 0.62, r = size * 0.36
  const pct = Math.max(0, Math.min(1, value / max))
  const polar = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  const arc = (a0, a1) => {
    const [x0, y0] = polar(a0), [x1, y1] = polar(a1)
    return `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}`
  }
  const a0 = Math.PI, a1 = 2 * Math.PI
  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size * 0.78}`} width={size} className="h-auto">
        <path d={arc(a0, a1)} fill="none" stroke="#E8F0ED" strokeWidth="14" strokeLinecap="round" />
        <path d={arc(a0, a0 + (a1 - a0) * pct)} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round" />
        <text x={cx} y={cy - 8} textAnchor="middle" fontSize="26" fontWeight="700" fill="#14313A" className="font-mono">{value}{unit}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="10.5" fill="#8AA4AC">{label}</text>
      </svg>
    </div>
  )
}

// 迷你趋势线
export function Sparkline({ values = [], color = PALETTE.teal, width = 90, height = 28 }) {
  const max = Math.max(...values, 1), min = Math.min(...values, 0)
  const pts = values.map((v, i) => [
    (i / Math.max(1, values.length - 1)) * width,
    height - 3 - ((v - min) / (max - min || 1)) * (height - 6),
  ])
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1]?.[0]} cy={pts[pts.length - 1]?.[1]} r="2.3" fill={color} />
    </svg>
  )
}

// 流程链路切片（采购→仓储→流通→使用）
export function FlowChain({ nodes = [] }) {
  return (
    <div className="flex flex-wrap items-stretch gap-2">
      {nodes.map((n, i) => <React.Fragment key={i}>
        <div className="flex-1 min-w-[120px] rounded-xl border border-[#e3edea] bg-white p-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold text-white" style={{ background: n.color || PALETTE.teal }}>{i + 1}</span>
            <span className="text-xs font-semibold text-ink">{n.title}</span>
          </div>
          <div className="text-[11px] text-slate-500 leading-relaxed">{n.desc}</div>
          {n.badge && <div className="mt-2"><span className="chip" style={{ background: '#EFF8F6', color: '#217C6C' }}>{n.badge}</span></div>}
        </div>
        {i < nodes.length - 1 && <div className="flex items-center text-teal-400 font-bold text-lg">→</div>}
      </React.Fragment>)}
    </div>
  )
}
