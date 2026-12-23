import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Note, DataTable, SectionTitle, ModuleHeader, Badge, Tabs } from '../components/UI'
import { CASES, MODULES, PHASES, mean, std, eoq, safetyStock, reorderPoint, zForSL, holtWinters, fmt, round, downloadText, PARAMS } from '../data/cases'

export default function Module11({ currentCase, completed, onToggleComplete, onNavigate, onPrev, onNext }) {
  const c = currentCase
  const [previewCase, setPreviewCase] = useState(c.id)
  const [showReport, setShowReport] = useState(true)
  const target = CASES.find((x) => x.id === previewCase) || c
  const today = new Date().toISOString().slice(0, 10)

  // 读取模块 10 生成的 AI 智能诊断结论，嵌入报告第五部分
  const aiDiag = useMemo(() => {
    try { return sessionStorage.getItem('pharma_llm_diag') || '' } catch { return '' }
  }, [target.id])

  const stats = useMemo(() => {
    const mu = target.avg, sigma = target.std
    const z = zForSL(target.sl)
    const Q = Math.round(eoq(mu * 12, PARAMS.orderCost, PARAMS.holdRate, target.price || PARAMS.basePrice))
    const SS = safetyStock(sigma, target.leadTime, z)
    const ROP = reorderPoint(mu, target.leadTime, SS)
    const hw = holtWinters(target.demand, 6)
    const mape = mean(target.demand.map((v, i) => Math.abs((v - hw.fitted[i]) / v))) * 100
    const x = target.demand.map((_, i) => i)
    const mx = mean(x), my = mu
    const slope = target.demand.reduce((s, y, i) => s + (x[i] - mx) * (y - my), 0) / (x.reduce((s, v) => s + (v - mx) ** 2, 0) || 1)
    return { Q, SS, ROP, z, hw, mape: round(mape, 2), slope, forecastTotal: hw.forecast.reduce((a, b) => a + b, 0) }
  }, [target.id])

  const diagBody = aiDiag
    ? `【AI 智能诊断】${aiDiag}\n\n（综合建议）以 ${(target.sl * 100).toFixed(0)}% 服务水平对应的置信上限设定动态安全库存，旺季前 1–2 个提前期分波次铺货；以批号/追溯码贯通采购、仓储、流通、使用四环节，确保偏差批次可在 2 小时内精准定位与召回。`
    : `综合诊断建议：以 ${(target.sl * 100).toFixed(0)}% 服务水平对应的置信上限设定动态安全库存，旺季前 1–2 个提前期分波次铺货；以批号/追溯码贯通采购、仓储、流通、使用四环节，确保偏差批次可在 2 小时内精准定位与召回。（尚未在模块 10 生成 AI 智能诊断，前往模块 10 一键生成后将自动嵌入本节）`

  const reportSections = [
    { n: '一', title: '案例标的与需求数据特征概览', body: `${target.id} · ${target.title}。标的物料：${target.item}；历史周期 36 期，月均需求 ${fmt(target.avg)} ${target.unit}，标准差 ${fmt(target.std)}，变异系数 ${target.cv}%，区间 ${fmt(target.min)}–${fmt(target.max)}。提前期 ${target.leadTime} 月，目标服务水平 ${(target.sl * 100).toFixed(0)}%，储运温区 ${target.tempRange}，有效期 ${target.shelfLife} 个月。核心计划痛点：${target.painPoint}` },
    { n: '二', title: '趋势识别与季节性分解诊断', body: `线性趋势斜率 ${stats.slope >= 0 ? '+' : ''}${stats.slope.toFixed(1)} ${target.unit}/月，${target.cv > 30 ? '具备显著年度季节/脉冲周期，适配乘性或加性季节分解与 Holt-Winters 联合建模' : '以趋势与随机波动为主，适配指数平滑与 EOQ 定量补货'}。季节/脉冲特征：${target.features.join(' · ')}。` },
    { n: '三', title: '多模型回测精度与随机构建', body: `Holt-Winters 加性季节模型回测 MAPE 约 ${stats.mape}%，结合 EOQ 与 SS/ROP 参数形成稳健补货基线。未来 6 期点预测：${stats.hw.forecast.join('、')} ${target.unit}，合计 ${fmt(stats.forecastTotal)} ${target.unit}。` },
    { n: '四', title: '情景压力测试与供应链协同计划', body: `经济订货批量 EOQ=${fmt(stats.Q)} ${target.unit}；安全库存 SS=${fmt(stats.SS)} ${target.unit}（z=${stats.z.toFixed(2)}）；再订货点 ROP=${fmt(stats.ROP)} ${target.unit}。采购按 EOQ 锁量并实施双源供应，库存执行 FEFO 近效期先出，冷链全程维持 ${target.tempRange} 并监测 MKT。` },
    { n: '五', title: '智能诊断与质量追溯结论', body: diagBody },
    { n: '六', title: '风险预警与应急保障结论', body: `重点防控「${target.features[0]}」与「${target.features[1]}」叠加风险。当需求冲击 >40% 或交期延误 >1 个月时启动Ⅲ级及以上应急预案，联动备选供应商、区域中心仓调拨与临床替代用药评估，保障临床供应连续性。` },
  ]

  function exportHtml() {
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${target.id} 医药供应链协同决策报告</title>
<style>body{font-family:"Noto Sans SC",system-ui,sans-serif;max-width:860px;margin:36px auto;padding:0 24px;color:#14313A;line-height:1.8}
h1{font-size:24px;border-bottom:3px solid #2E9B87;padding-bottom:10px}h2{font-size:15px;color:#217C6C;margin-top:26px}
.meta{color:#5B747D;font-size:13px}.box{background:#F6FAF9;border:1px solid #E3EDEA;border-radius:10px;padding:14px 18px;margin:12px 0;font-size:13px}
table{width:100%;border-collapse:collapse;font-size:12px}td,th{border:1px solid #E3EDEA;padding:7px 10px;text-align:left}</style></head><body>
<h1>医药供应链智能管理 · 协同决策报告</h1>
<div class="meta">标的：${target.id} ${target.title} ｜ 生成日期：${today} ｜ 医药供应链智能管理 WebApp 实验室</div>
${reportSections.map((s) => `<h2>${s.n}、${s.title}</h2><div class="box">${s.body}</div>`).join('')}
<h2>附：未来 6 期预测与安全库存参数</h2>
<table><tr><th>期次</th><th>预测需求(${target.unit})</th></tr>${stats.hw.forecast.map((v, i) => `<tr><td>F${i + 1}</td><td>${v}</td></tr>`).join('')}</table>
<p class="meta" style="margin-top:24px">EOQ=${fmt(stats.Q)} ｜ SS=${fmt(stats.SS)} ｜ ROP=${fmt(stats.ROP)} ｜ MAPE=${stats.mape}%</p>
</body></html>`
    downloadText(`医药供应链决策报告_${target.id}.html`, html, 'text/html;charset=utf-8')
  }

  function exportCsv() {
    const rows = [['period', 'demand', 'unit'], ...target.demand.map((v, i) => [`M${i + 1}`, v, target.unit])]
    downloadText(`原始需求数据_${target.id}.csv`, '\uFEFF' + rows.map((r) => r.join(',')).join('\n'), 'text/csv;charset=utf-8')
  }

  function exportJson() {
    downloadText(`决策数据包_${target.id}.json`, JSON.stringify({ case: target, stats, report: reportSections }, null, 2), 'application/json;charset=utf-8')
  }

  function exportMarkdown() {
    const md = `# 医药供应链智能管理 · 协同决策报告

> 标的：${target.id} ${target.title} ｜ 生成日期：${today} ｜ 医药供应链智能管理 WebApp 实验室

${reportSections.map((s) => `## ${s.n}、${s.title}\n\n${s.body}\n`).join('\n')}
## 附：未来 6 期预测与安全库存参数

| 期次 | 预测需求(${target.unit}) |
| --- | --- |
${stats.hw.forecast.map((v, i) => `| F${i + 1} | ${v} |`).join('\n')}

EOQ=${fmt(stats.Q)} ｜ SS=${fmt(stats.SS)} ｜ ROP=${fmt(stats.ROP)} ｜ MAPE=${stats.mape}%
`
    downloadText(`医药供应链决策报告_${target.id}.md`, md, 'text/markdown;charset=utf-8')
  }

  const doneCount = MODULES.filter((m) => completed.includes(m.id)).length

  return (
    <div>
      <ModuleHeader phase="第五层：计算与决策 · 模块 11" num="11" title="知识导引与报告导出"
        desc="追踪五层次十一模块实验学习进度，在线预览六部分标准化供应链协同决策报告，并支持报告与原始数据的多格式导出。"
        currentCase={c} onPrev={onPrev} onNext={onNext} />

      <SectionTitle>实验学习主线与完成度追踪</SectionTitle>
      <Card title={`五层次 · 十一模块`} tag={`已完成 ${doneCount} / ${MODULES.length}`}
        right={<div className="w-32 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-teal-500 rounded-full transition-all" style={{ width: `${(doneCount / MODULES.length) * 100}%` }} /></div>}>
        <div className="space-y-3">
          {PHASES.map((p) => (
            <div key={p.id} className="rounded-xl border border-[#e8f0ed] bg-[#FAFCFB] p-3">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[12px] font-semibold text-ink">{p.name}</span>
                <span className="text-[10.5px] text-slate-400">{p.desc}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {MODULES.filter((m) => m.phase === p.id).map((m) => {
                  const isDone = completed.includes(m.id)
                  return <div key={m.id} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 border transition ${isDone ? 'bg-teal-50/70 border-teal-200' : 'bg-white border-[#e6efec]'}`}>
                    <input type="checkbox" checked={isDone} onChange={() => onToggleComplete(m.id)} className="accent-teal-600 w-3.5 h-3.5" />
                    <button onClick={() => onNavigate(m.id)} className="flex-1 text-left min-w-0">
                      <div className="text-[11px] font-semibold text-ink truncate">{m.num} · {m.short}</div>
                      <div className="text-[10px] text-slate-400 truncate">{m.desc}</div>
                    </button>
                    <button onClick={() => onNavigate(m.id)} className="text-teal-600 text-xs">→</button>
                  </div>
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <SectionTitle>六部分标准化决策报告</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
        <Card title="报告预览与导出" tag="与当前案例联动" className="lg:col-span-4">
          <div className="text-[11.5px] text-slate-500 mb-1.5">选择报告标的</div>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {CASES.map((x) => <button key={x.id} onClick={() => setPreviewCase(x.id)}
              className={`px-2.5 py-1 text-[11px] font-mono rounded-lg border transition ${previewCase === x.id ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-[#dfeae6] text-slate-600 hover:border-teal-400'}`}>
              {x.id}
            </button>)}
          </div>
          <div className="mini-title mb-2">导出格式</div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={exportHtml} className="px-3 py-2 text-[11.5px] font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition">导出 HTML 报告 ↧</button>
            <button onClick={exportMarkdown} className="px-3 py-2 text-[11.5px] font-medium rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:border-teal-400 transition">导出 Markdown ↧</button>
            <button onClick={() => window.print()} className="px-3 py-2 text-[11.5px] font-medium rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:border-teal-400 transition">打印 / PDF ↧</button>
            <button onClick={exportCsv} className="px-3 py-2 text-[11.5px] font-medium rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:border-teal-400 transition">原始 CSV ↧</button>
            <button onClick={exportJson} className="px-3 py-2 text-[11.5px] font-medium rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:border-teal-400 transition">决策 JSON ↧</button>
          </div>
          <KpiGrid cols={2} className="mt-4" items={[
            { label: 'EOQ', value: fmt(stats.Q), unit: target.unit },
            { label: '安全库存 SS', value: fmt(stats.SS), unit: target.unit },
            { label: '再订货点 ROP', value: fmt(stats.ROP), unit: target.unit },
            { label: '回测 MAPE', value: stats.mape, unit: '%' },
          ]} />
        </Card>

        <Card title="报告在线预览（六大部分）" tag={target.id} className="lg:col-span-8"
          right={<Tabs tabs={[{ id: 'show', label: showReport ? '收起报告' : '展开报告' }]} active="show" onChange={() => setShowReport(!showReport)} />}>
          {showReport ? (
            <div className="space-y-3 animate-fade-up">
              {reportSections.map((s) => (
                <div key={s.n} className="rounded-xl border border-[#e8f0ed] bg-[#FAFCFB] p-3.5">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="w-5 h-5 rounded-md bg-teal-600 text-white text-[10.5px] font-bold flex items-center justify-center">{s.n}</span>
                    <span className="text-[12.5px] font-semibold text-ink">{s.title}</span>
                  </div>
                  <p className="text-[11.5px] text-slate-600 leading-relaxed pl-7">{s.body}</p>
                </div>
              ))}
            </div>
          ) : <div className="py-12 text-center text-slate-400 text-xs">报告已收起，点击「展开报告」查看六大部分内容</div>}
        </Card>
      </div>

      <Card title="六大案例原始数据下载中心" tag="未经平滑处理">
        <DataTable columns={[
          { key: 'id', label: '编号' },
          { key: 'title', label: '案例名称' },
          { key: 'avg', label: '月均需求', align: 'right', mono: true },
          { key: 'cv', label: '变异系数', align: 'right', render: (r) => `${r.cv}%` },
          { key: 'unit', label: '单位' },
          { key: 'csv', label: '原始数据', render: (r) => <div className="flex gap-1.5">
            <button onClick={() => downloadText(`原始数据_${r.id}.csv`, '\uFEFF' + ['period,demand,unit', ...r.demand.map((v, i) => `M${i + 1},${v},${r.unit}`)].join('\n'), 'text/csv;charset=utf-8')} className="text-teal-700 hover:underline font-medium">CSV</button>
            <span className="text-slate-300">/</span>
            <button onClick={() => downloadText(`原始数据_${r.id}.json`, JSON.stringify(r, null, 2), 'application/json')} className="text-teal-700 hover:underline font-medium">JSON</button>
          </div> },
          { key: 'action', label: '预览', render: (r) => <button onClick={() => { setPreviewCase(r.id); setShowReport(true); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="text-sea-600 hover:underline font-medium">切换预览 →</button> },
        ]} rows={CASES} />
      </Card>
    </div>
  )
}
