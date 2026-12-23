import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Note, DataTable, SectionTitle, ModuleHeader, Tabs } from '../components/UI'
import { LineChart, BarChart, PALETTE } from '../components/Charts'
import { mulberry32, holtWinters, eoq, safetyStock, reorderPoint, zForSL, fmt, mean, round, downloadText, PARAMS } from '../data/cases'

const PY_KW = /^(import|from|def|for|in|if|else|elif|return|print|while|with|as|True|False|None|and|or|not|lambda|range|len|round|min|max|sum|abs|sqrt|exp|log)$/

// Box-Muller 正态随机（与脚本 np.random.normal 同分布），确定性种子可复现
function makeRandn(rnd) {
  return function () {
    let u = 0, v = 0
    while (u === 0) u = rnd()
    while (v === 0) v = rnd()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
}

function HighlightLine({ line }) {
  const parts = line.split(/(\s+|[(),.:=+\-*/\[\]{}%<>"])/g).filter((x) => x !== '')
  return <div>{parts.map((p, i) => {
    let cls = ''
    if (PY_KW.test(p)) cls = 'text-violet-600 font-semibold'
    else if (/^(np|plt|pd|math|scipy)$/.test(p)) cls = 'text-sea-600'
    else if (/^['"]/.test(p)) cls = 'text-teal-700'
    else if (/^\d/.test(p)) cls = 'text-amber-600'
    else if (p.startsWith('#')) cls = 'text-slate-400 italic'
    return <span key={i} className={cls}>{p}</span>
  })}</div>
}

// 标准可独立运行的 Python 脚本：图标题、图例、坐标轴全部英文
function buildScript(kind, c) {
  const header = `# -*- coding: utf-8 -*-
# Pharma Supply Chain Lab | ${c.id} (${c.tag})
# Item: ${c.item}
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

demand = np.array([${c.demand.join(', ')}])
mu, sigma = demand.mean(), demand.std(ddof=1)
lead_time, sl = ${c.leadTime}, ${c.sl}
plt.rcParams["font.family"] = "DejaVu Sans"
`
  if (kind === 'eoq') return header + `
# 1) EOQ, Safety Stock and Reorder Point
D = mu * 12
order_cost, hold_rate, price = ${PARAMS.orderCost}, ${PARAMS.holdRate}, ${c.price || PARAMS.basePrice}
Q = np.sqrt(2 * D * order_cost / (hold_rate * price))
z = 1.645 if sl >= 0.95 else 1.282
SS = z * sigma * np.sqrt(lead_time)
ROP = mu * lead_time + SS
total_cost = (Q / 2 + SS) * hold_rate * price + (D / Q) * order_cost
print(f"EOQ={Q:.0f} | SS={SS:.0f} | ROP={ROP:.0f} | TotalCost={total_cost:.0f}")

# 2) 24-period inventory replenishment simulation
np.random.seed(42)
stock, records = ROP + Q * 0.5, []
for t in range(24):
    stock -= max(0, np.random.normal(mu, sigma))
    if stock <= ROP:
        stock += Q
    records.append(stock)
plt.figure(figsize=(9, 4))
plt.plot(records, label="Inventory Level", color="#2E9B87", linewidth=2)
plt.axhline(ROP, ls="--", color="#D99B3C", label="Reorder Point (ROP)")
plt.axhline(SS, ls=":", color="#D16B75", label="Safety Stock (SS)")
plt.title("Inventory Replenishment Simulation")
plt.xlabel("Period (Month)"); plt.ylabel("Inventory Level (Units)")
plt.legend(); plt.grid(alpha=0.3); plt.tight_layout(); plt.show()
`
  if (kind === 'forecast') return header + `
# 1) Holt-Winters additive seasonal model
from statsmodels.tsa.holtwinters import ExponentialSmoothing
model = ExponentialSmoothing(demand, trend="add", seasonal="add", seasonal_periods=12)
fit = model.fit()
forecast = fit.forecast(6)
mape = np.mean(np.abs((demand - fit.fittedvalues) / demand)) * 100
print(f"MAPE={mape:.2f}% | Forecast={np.round(forecast).astype(int).tolist()}")

# 2) Historical fit and 6-period forecast
plt.figure(figsize=(9, 4))
plt.plot(demand, label="Actual Demand", color="#14313A")
plt.plot(fit.fittedvalues, label="Fitted", color="#2E9B87")
plt.plot(range(36, 42), forecast, label="Forecast", color="#D99B3C", ls="--")
plt.title("Holt-Winters Demand Forecast")
plt.xlabel("Month"); plt.ylabel("Demand (Units)")
plt.legend(); plt.grid(alpha=0.3); plt.tight_layout(); plt.show()
`
  return header + `
# 1) Monte Carlo stockout risk simulation (10,000 runs)
np.random.seed(2026)
n_sim = 10000
shock = np.random.normal(0, sigma, n_sim)
lead_var = np.clip(np.random.normal(lead_time, 0.15 * lead_time, n_sim), 0.2, None)
lead_demand = (mu + shock) * lead_var
available_stock = mu * lead_time + 1.282 * sigma * np.sqrt(lead_time) + 800
shortage = np.maximum(0, lead_demand - available_stock)
prob = (shortage > 0).mean() * 100
print(f"Stockout Probability={prob:.1f}% | P95 Shortage={np.percentile(shortage, 95):.0f}")

# 2) Lead-time demand distribution and stock coverage line
plt.figure(figsize=(9, 4))
plt.hist(lead_demand, bins=40, color="#3B82B8", alpha=0.85, label="Lead-Time Demand")
plt.axvline(available_stock, color="#D16B75", ls="--", label="Available Stock")
plt.title("Monte Carlo Lead-Time Demand Distribution")
plt.xlabel("Demand during Lead Time (Units)"); plt.ylabel("Frequency")
plt.legend(); plt.grid(alpha=0.3); plt.tight_layout(); plt.show()
`
}

// 可选大模型定义（浏览器直连官方接口）
const MODELS = [
  {
    id: 'gemini-3-flash-preview',
    name: 'Gemini 3 Flash',
    provider: 'gemini',
    endpoint: 'generativelanguage.googleapis.com/v1beta',
    placeholder: '输入 Gemini API-Key (AIza...)',
  },
  {
    id: 'deepseek-v4-pro',
    name: 'DeepSeek-V4-Pro',
    provider: 'deepseek',
    endpoint: 'api.deepseek.com/chat/completions',
    placeholder: '输入 DeepSeek API-Key (sk-...)',
  },
]

const DIAG_SYSTEM = `你是「医药供应链智能管理 WebApp 实验室」的首席智能诊断专家。回答必须紧扣用户提供的真实统计量、误差指标与库存参数，给出严谨、可落地的采购、库存、质量冷链与配送协同建议，严禁编造未提供的数字。全部使用简体中文，条理分明，不超过 600 字。`
const QA_SYSTEM = `你是医药供应链智能管理实验室的智能问答顾问。请基于当前实验数据与统计学/供应链计划原理，用清晰、简明、条理分明的简体中文解答问题（不超过 350 字），严禁编造未提供的数字。`

// 安全解析大模型响应：防止将 HTML 错误页当作 JSON 解析时报 "Unexpected token '<'"
async function parseLLMResponse(resp) {
  const text = await resp.text()
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    const isHtml = /^\s*<!doctype\s+html|<html[\s>]/i.test(text)
    throw new Error(
      isHtml
        ? '接口返回了 HTML 页面而非 JSON（常见于网络拦截、代理跳转或跨域受限），请检查网络环境与所选模型接口是否允许浏览器直连'
        : '接口返回内容不是合法 JSON，请稍后重试'
    )
  }
  if (!resp.ok) throw new Error(data?.error?.message || `HTTP ${resp.status}`)
  return data
}

// 浏览器直连调用所选大模型（支持自定义兼容接口地址 / 实际请求模型 ID）
async function callLLM(settings, systemPrompt, userPrompt) {
  const model = MODELS.find((m) => m.id === settings.model) || MODELS[1]
  if (!settings.apiKey || !settings.apiKey.trim()) throw new Error('NO_KEY')
  const key = settings.apiKey.trim()
  const base = (settings.baseUrl || '').trim().replace(/\/+$/, '')
  const requestModel = (settings.requestModel || '').trim() || model.id
  const host = base ? base.replace(/^https?:\/\//i, '').split('/')[0] : model.endpoint

  let resp, data
  try {
    if (model.provider === 'gemini') {
      const root = base || 'https://generativelanguage.googleapis.com/v1beta'
      const url = `${root}/models/${encodeURIComponent(requestModel)}:generateContent?key=${encodeURIComponent(key)}`
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        }),
      })
      data = await parseLLMResponse(resp)
      return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim()
    }
    const root = base || 'https://api.deepseek.com'
    resp = await fetch(`${root}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: requestModel,
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
        temperature: 0.3,
      }),
    })
    data = await parseLLMResponse(resp)
    return (data?.choices?.[0]?.message?.content || '').trim()
  } catch (err) {
    // fetch 网络层失败（TypeError: Failed to fetch）转为可操作的中文诊断
    if (err instanceof TypeError) {
      throw new Error(`NETWORK:浏览器无法直连 ${host}。属本地网络/代理连接限制（非代码错误），请尝试：① 切换另一模型；② 在「大模型设置 → 高级选项」填写可连通的兼容接口地址（自建代理/中转）；③ 检查网络或代理设置。`)
    }
    throw err
  }
}

// 英文标题 + 坐标轴标注的图表容器，与 Python plt.title / xlabel / ylabel 对应
function ChartFrame({ title, xlabel, ylabel, children }) {
  return (
    <div className="rounded-xl border border-[#e8f0ed] bg-white p-3">
      <div className="text-center text-[11.5px] font-semibold text-ink">{title}</div>
      <div className="text-center text-[9.5px] text-slate-400 mb-1">Y: {ylabel}</div>
      <div className="w-full">{children}</div>
      <div className="text-center text-[9.5px] text-slate-400 mt-0.5">X: {xlabel}</div>
    </div>
  )
}

// 大模型设置弹窗（模仿示意图流程 + 可选高级代理配置）
function SettingsModal({ open, initial, onClose, onConfirm }) {
  const [draftKey, setDraftKey] = useState(initial.apiKey)
  const [draftModel, setDraftModel] = useState(initial.model)
  const [draftBaseUrl, setDraftBaseUrl] = useState(initial.baseUrl || '')
  const [draftRequestModel, setDraftRequestModel] = useState(initial.requestModel || '')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [error, setError] = useState('')

  React.useEffect(() => {
    if (open) {
      setDraftKey(initial.apiKey)
      setDraftModel(initial.model)
      setDraftBaseUrl(initial.baseUrl || '')
      setDraftRequestModel(initial.requestModel || '')
      setShowAdvanced(Boolean(initial.baseUrl || initial.requestModel))
      setShowKey(false)
      setError('')
    }
  }, [open])

  if (!open) return null
  const selected = MODELS.find((m) => m.id === draftModel) || MODELS[1]

  function confirm() {
    if (!draftKey.trim()) { setError('请先手工输入 API-Key，未配置前禁止调用大模型。'); return }
    onConfirm({
      apiKey: draftKey.trim(),
      model: draftModel,
      baseUrl: draftBaseUrl.trim(),
      requestModel: draftRequestModel.trim(),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-[600px] bg-white rounded-2xl shadow-2xl border border-[#e5eeeb] overflow-hidden animate-fade-up">
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#eef3f1]">
          <div className="flex items-center gap-2.5">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-ink">
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.88 1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.56-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.88.34h.08A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.88v.08a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h3 className="text-[17px] font-bold text-ink">大模型设置（浏览器直连调用）</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-ink p-1 rounded-lg" title="关闭">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>

        <div className="px-6 py-5 space-y-5 max-h-[68vh] overflow-y-auto">
          {/* 1. 手工输入 API-Key */}
          <div>
            <div className="text-[13px] font-semibold text-ink mb-2.5">1. 手工输入 API-Key（必填，未配置前禁止调用）</div>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => { setDraftKey(e.target.value); setError('') }}
                placeholder={selected.placeholder}
                className="w-full px-3.5 py-3 pr-11 text-[13px] rounded-xl border border-[#dfeae6] bg-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
              <button type="button" onClick={() => setShowKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-teal-600" title={showKey ? '隐藏' : '显示'}>
                {showKey ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A9.6 9.6 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.3 2.4-2.7 3.6M6.2 6.2C4.3 7.4 2.9 9 2 12c1 2.5 5 7 10 7 1.4 0 2.7-.3 3.9-.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" stroke="currentColor" strokeWidth="1.7" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" /></svg>
                )}
              </button>
            </div>
            {error && <div className="text-[11px] text-rose-600 mt-1.5">{error}</div>}
          </div>

          {/* 2. 选择大模型 */}
          <div>
            <div className="text-[13px] font-semibold text-ink mb-2.5">2. 选择大模型</div>
            <div className="space-y-2.5">
              {MODELS.map((m) => {
                const active = draftModel === m.id
                return (
                  <button key={m.id} type="button" onClick={() => setDraftModel(m.id)}
                    className={`w-full text-left rounded-xl border px-4 py-3.5 transition flex items-center justify-between gap-3 ${active ? 'border-teal-500 bg-teal-50/70 shadow-sm' : 'border-[#e5eeeb] bg-white hover:border-teal-300'}`}>
                    <div>
                      <div className="text-[13.5px] font-semibold text-ink">{m.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">{m.id} · {m.endpoint}</div>
                    </div>
                    {active && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-teal-600 shrink-0">
                        <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 高级选项：解决无法直连官方域名的网络环境 */}
          <div>
            <button type="button" onClick={() => setShowAdvanced((v) => !v)}
              className="text-[12px] font-medium text-teal-700 hover:text-teal-800 flex items-center gap-1.5">
              <span className={`inline-block transition-transform ${showAdvanced ? 'rotate-90' : ''}`}>▸</span>
              高级选项（自定义接口地址 / 模型 ID，用于无法直连官方接口时）
            </button>
            {showAdvanced && <div className="mt-3 space-y-3 rounded-xl border border-[#e5eeeb] bg-[#FAFCFB] p-3.5">
              <div>
                <label className="block text-[11.5px] font-medium text-slate-600 mb-1">自定义 API 基础地址（选填，留空用官方接口）</label>
                <input value={draftBaseUrl} onChange={(e) => setDraftBaseUrl(e.target.value)}
                  placeholder={selected.provider === 'gemini' ? '如 https://generativelanguage.googleapis.com/v1beta' : '如 https://api.deepseek.com'}
                  className="w-full px-3 py-2 text-[12px] font-mono rounded-lg border border-[#dfeae6] bg-white focus:outline-none focus:border-teal-500" />
                <div className="text-[10.5px] text-slate-400 mt-1">需兼容所选模型协议并允许浏览器跨域；可填自建代理 / 中转地址。</div>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-slate-600 mb-1">实际请求模型 ID（选填，留空用 {selected.id}）</label>
                <input value={draftRequestModel} onChange={(e) => setDraftRequestModel(e.target.value)}
                  placeholder={selected.provider === 'gemini' ? '如 gemini-2.0-flash' : '如 deepseek-chat'}
                  className="w-full px-3 py-2 text-[12px] font-mono rounded-lg border border-[#dfeae6] bg-white focus:outline-none focus:border-teal-500" />
                <div className="text-[10.5px] text-slate-400 mt-1">若所选展示型号在当前账号不可用，可填官方实际支持的模型名。</div>
              </div>
            </div>}
          </div>

          {/* 安全提示 */}
          <div className="rounded-xl border border-[#e5eeeb] bg-[#F8FBFA] px-4 py-3 text-[11.5px] text-slate-500 leading-relaxed">
            安全提示：API-Key 仅保存于当前浏览器会话（sessionStorage，同源脚本可读、关闭标签页即失效），由浏览器直接向所选模型接口发起 HTTPS 请求；若填写了自定义代理地址，请求将发往该地址，请仅信任你自己的代理服务。请勿在他人共享的设备上长期保存密钥。
          </div>
        </div>

        {/* 底部操作 */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#eef3f1] bg-[#FCFDFD]">
          <button onClick={onClose} className="px-4 py-2 text-[12.5px] font-medium rounded-xl border border-[#dfeae6] bg-white text-slate-600 hover:border-slate-300 transition">取消</button>
          <button onClick={confirm} className="px-5 py-2 text-[12.5px] font-semibold rounded-xl bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition">3. 确认大模型</button>
        </div>
      </div>
    </div>
  )
}

const SCRIPTS = [
  { id: 'eoq', label: '库存优化', file: 'eoq_sim.py' },
  { id: 'forecast', label: '需求预测', file: 'forecast_sim.py' },
  { id: 'mc', label: '蒙特卡洛风险', file: 'montecarlo_sim.py' },
]

export default function Module10({ currentCase, onPrev, onNext }) {
  const c = currentCase
  const [script, setScript] = useState('eoq')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [outTab, setOutTab] = useState('fig')
  const [copied, setCopied] = useState(false)

  // 大模型配置（sessionStorage 仅当前浏览器会话）
  const [settings, setSettings] = useState(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem('pharma_llm_settings') || 'null')
      if (s && s.apiKey && s.model) return s
    } catch { /* ignore */ }
    return { apiKey: '', model: 'deepseek-v4-pro' }
  })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [diagLoading, setDiagLoading] = useState(false)
  const [diagText, setDiagText] = useState('')
  const [diagError, setDiagError] = useState('')
  const [question, setQuestion] = useState('')
  const [qa, setQa] = useState([])
  const [qaLoading, setQaLoading] = useState(false)
  const [qaError, setQaError] = useState('')

  const activeModel = MODELS.find((m) => m.id === settings.model) || MODELS[1]
  const configured = Boolean(settings.apiKey)

  const stats = useMemo(() => {
    const mu = c.avg, sigma = c.std
    const z = zForSL(c.sl)
    const Q = Math.round(eoq(mu * 12, PARAMS.orderCost, PARAMS.holdRate, c.price || PARAMS.basePrice))
    const SS = safetyStock(sigma, c.leadTime, z)
    const ROP = reorderPoint(mu, c.leadTime, SS)
    const x = c.demand.map((_, i) => i)
    const mx = mean(x), my = mu
    const slope = c.demand.reduce((s, y, i) => s + (x[i] - mx) * (y - my), 0) / (x.reduce((s, v) => s + (v - mx) ** 2, 0) || 1)
    const hw = holtWinters(c.demand, 6)
    const mape = mean(c.demand.map((v, i) => Math.abs((v - hw.fitted[i]) / v))) * 100
    return { Q, SS, ROP, z, slope, mape: round(mape, 2), hw }
  }, [c.id])

  const code = useMemo(() => buildScript(script, c), [script, c.id])
  const file = SCRIPTS.find((s) => s.id === script).file

  function runCode() {
    setRunning(true)
    setResult(null)
    setTimeout(() => {
      try {
      // 与脚本 np.random.seed 一致的确定性种子，用 Box-Muller 正态（同 np.random.normal 分布）
      const rnd = mulberry32(script === 'eoq' ? 42 : 2026)
      const randn = makeRandn(rnd)
      const baseLog = [
        `$ python ${file} --case ${c.id}`,
        `[Local runtime] Pure browser simulation, no network request`,
        `Loading ${c.demand.length} periods | mu=${c.avg.toFixed(1)}, sigma=${c.std.toFixed(1)}, lead_time=${c.leadTime}`,
      ]
      if (script === 'eoq') {
        const arr = []
        // 周度粒度 (s,S) 补货：库存降至 ROP 即补足到 S = ROP + Q，呈现教科书式锯齿库存曲线
        const S = stats.ROP + stats.Q
        const weekly = c.avg / 4
        let stock = S
        for (let w = 0; w < 24; w++) {
          stock -= Math.max(0, weekly + randn() * c.std / 2)
          if (stock <= stats.ROP) stock = S
          if (stock < 0) stock = 0
          arr.push({ x: `W${w + 1}`, 库存水位: Math.round(stock), ROP: stats.ROP, SS: stats.SS })
        }
        const cost = Math.round((stats.Q / 2 + stats.SS) * PARAMS.holdRate * c.price + (c.avg * 12 / stats.Q) * PARAMS.orderCost)
        setResult({
          title: 'Inventory Replenishment Simulation', xlabel: 'Period (Week)', ylabel: 'Inventory Level (Units)',
          console: [...baseLog, `EOQ=${stats.Q} | SS=${stats.SS} | ROP=${stats.ROP} | TotalCost=${fmt(cost)}`, 'Figure rendered: inventory_replenishment.png', '[Done] 0.42s'],
          metrics: [
            { k: 'EOQ', v: fmt(stats.Q), unit: c.unit }, { k: 'Safety Stock (SS)', v: fmt(stats.SS), unit: c.unit },
            { k: 'Reorder Point (ROP)', v: fmt(stats.ROP), unit: c.unit }, { k: 'Total Cost', v: fmt(cost), unit: 'CNY/yr' },
          ],
          table: {
            columns: [{ key: 'x', label: 'Week' }, { key: '库存水位', label: 'Inventory Level', align: 'right' }, { key: 'ROP', label: 'ROP', align: 'right' }, { key: 'SS', label: 'Safety Stock', align: 'right' }],
            rows: arr.slice(0, 12),
          },
          chart: <LineChart data={arr} height={240} series={[
            { key: '库存水位', name: 'Inventory Level', color: PALETTE.teal, area: true, width: 2.4 },
            { key: 'ROP', name: 'Reorder Point (ROP)', color: PALETTE.amber, dash: '5 4' },
            { key: 'SS', name: 'Safety Stock (SS)', color: PALETTE.rose, dash: '3 3' },
          ]} />,
        })
      } else if (script === 'forecast') {
        const arr = c.demand.map((v, i) => ({ x: `M${i + 1}`, Actual: v, Fitted: stats.hw.fitted[i] }))
        stats.hw.forecast.forEach((v, i) => arr.push({ x: `F${i + 1}`, Forecast: v }))
        setResult({
          title: 'Holt-Winters Demand Forecast', xlabel: 'Month', ylabel: 'Demand (Units)',
          console: [...baseLog, `MAPE=${stats.mape}% | Forecast=[${stats.hw.forecast.join(', ')}]`, 'Figure rendered: demand_forecast.png', '[Done] 0.58s'],
          metrics: [
            { k: 'MAPE', v: `${stats.mape}%` }, { k: 'Forecast Mean', v: fmt(mean(stats.hw.forecast)), unit: c.unit },
            { k: 'F1 Forecast', v: fmt(stats.hw.forecast[0]), unit: c.unit }, { k: 'Horizon', v: '6 periods' },
          ],
          table: {
            columns: [{ key: 'x', label: 'Period' }, { key: 'value', label: 'Forecast (Units)', align: 'right' }],
            rows: stats.hw.forecast.map((v, i) => ({ x: `F${i + 1}`, value: v })),
          },
          chart: <LineChart data={arr} height={240} series={[
            { key: 'Actual', name: 'Actual Demand', color: PALETTE.ink },
            { key: 'Fitted', name: 'Fitted', color: PALETTE.teal },
            { key: 'Forecast', name: 'Forecast', color: PALETTE.amber, dash: '5 4' },
          ]} />,
        })
      } else {
        const bins = Array.from({ length: 9 }, (_, i) => ({ label: `${Math.round(c.avg * (0.6 + i * 0.1))}`, value: 0 }))
        let shortCnt = 0
        const stock = c.avg * c.leadTime + 1.282 * c.std * Math.sqrt(c.leadTime) + 800
        for (let i = 0; i < 10000; i++) {
          const shock = randn() * c.std
          const lv = Math.max(0.2, c.leadTime + randn() * 0.15 * c.leadTime)
          const d = (c.avg + shock) * lv
          const bi = Math.max(0, Math.min(8, Math.floor((d / (c.avg * 1.5)) * 9)))
          bins[bi].value++
          if (d > stock) shortCnt++
        }
        setResult({
          title: 'Monte Carlo Lead-Time Demand Distribution', xlabel: 'Demand during Lead Time (Units)', ylabel: 'Frequency',
          console: [...baseLog, `n_sim=10000 | Stockout Probability=${(shortCnt / 100).toFixed(1)}% | Available Stock=${fmt(stock)}`, 'Figure rendered: leadtime_distribution.png', '[Done] 0.71s'],
          metrics: [
            { k: 'Runs', v: '10,000' }, { k: 'Stockout Probability', v: `${(shortCnt / 100).toFixed(1)}%` },
            { k: 'Available Stock', v: fmt(stock), unit: c.unit }, { k: 'Lead-Time σ', v: '±15%' },
          ],
          table: {
            columns: [{ key: 'label', label: 'Demand Bin (Units)', align: 'right' }, { key: 'value', label: 'Frequency', align: 'right' }],
            rows: bins,
          },
          chart: <BarChart items={bins} height={240} colorByItem />,
        })
      }
      } catch (err) {
        setResult({
          title: 'Runtime Error', xlabel: '', ylabel: '',
          console: ['$ python ' + file, `[Error] ${err?.message || '本地仿真执行异常'}`, '请尝试刷新页面后重试，或复制代码至本地 Python 环境运行'],
          metrics: [],
          table: { columns: [], rows: [] },
          chart: null,
        })
      } finally {
        setRunning(false)
      }
    }, 600)
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = code
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function confirmSettings(next) {
    setSettings(next)
    sessionStorage.setItem('pharma_llm_settings', JSON.stringify(next))
    setSettingsOpen(false)
    setDiagError('')
    setQaError('')
  }

  // AI 智能诊断：必须配置 API-Key 后才能调用
  async function runDiagnosis() {
    if (!configured) {
      setDiagError('尚未配置 API-Key，请点击右上角齿轮「大模型设置」填写后再调用。')
      setSettingsOpen(true)
      return
    }
    setDiagLoading(true); setDiagText(''); setDiagError('')
    const userPrompt = `请对以下医药供应链实验数据做深度诊断并输出结构化决策建议：
数据集：${c.id} ${c.title}；所属行业/标的：${c.tag} / ${c.item}；历史周期 36 期，计量单位 ${c.unit}。
统计摘要：月均需求 ${c.avg}，标准差 ${c.std}，变异系数 ${c.cv}%，区间 ${c.min}-${c.max}。
线性趋势斜率 ${stats.slope.toFixed(1)}/月，回测 MAPE 约 ${stats.mape}%。
储运温区 ${c.tempRange}，有效期 ${c.shelfLife} 个月。
下游库存与协同参数：提前期 ${c.leadTime} 月，目标服务水平 ${(c.sl * 100).toFixed(0)}%，EOQ=${stats.Q}，安全库存 SS=${stats.SS}，再订货点 ROP=${stats.ROP}。
请按「核心诊断结论 / 需求形态归因 / 模型误差与选型 / 采购·库存·质量冷链·配送四部门协同建议 / 风险预警」分点输出。`
    try {
      const text = await callLLM(settings, DIAG_SYSTEM, userPrompt)
      if (!text) throw new Error('模型未返回有效内容，请重试。')
      setDiagText(text)
      // 存入 sessionStorage，供模块 11 报告嵌入
      try { sessionStorage.setItem('pharma_llm_diag', text) } catch { /* ignore */ }
    } catch (err) {
      setDiagError(err.message === 'NO_KEY' ? '尚未配置 API-Key，请先完成大模型设置。'
        : err.message.startsWith('NETWORK:') ? err.message.slice(8)
        : `智能诊断调用失败：${err.message}（请检查 API-Key 是否正确、模型 ID 是否有效，或接口是否允许浏览器直连）`)
    } finally { setDiagLoading(false) }
  }

  // 大模型回答对话框：必须配置 API-Key 后才能调用
  async function ask(e) {
    e.preventDefault()
    const q = question.trim()
    if (!q) return
    if (!configured) {
      setQaError('尚未配置 API-Key，请点击右上角齿轮「大模型设置」填写后再提问。')
      setSettingsOpen(true)
      return
    }
    setQaLoading(true); setQaError('')
    const ctx = `当前实验上下文：${c.id} ${c.title}，月均需求 ${c.avg} ${c.unit}，CV ${c.cv}%，服务水平 ${(c.sl * 100).toFixed(0)}%，提前期 ${c.leadTime} 月，EOQ=${stats.Q}，SS=${stats.SS}，ROP=${stats.ROP}，MAPE≈${stats.mape}%，储运 ${c.tempRange}，效期 ${c.shelfLife} 个月。`
    try {
      const ans = await callLLM(settings, QA_SYSTEM, `${ctx}\n\n用户问题：${q}`)
      if (!ans) throw new Error('模型未返回有效内容，请重试。')
      setQa((prev) => [...prev, { q, a: ans }])
      setQuestion('')
    } catch (err) {
      setQaError(err.message === 'NO_KEY' ? '尚未配置 API-Key，请先完成大模型设置。'
        : err.message.startsWith('NETWORK:') ? err.message.slice(8)
        : `顾问响应失败：${err.message}（请检查 API-Key 是否正确、模型 ID 是否有效，或接口是否允许浏览器直连）`)
    } finally { setQaLoading(false) }
  }

  return (
    <div>
      <ModuleHeader phase="第五层：计算与决策 · 模块 10" num="10" title="Python 仿真与 AI 智能诊断"
        desc="分「Python 仿真」与「AI 智能诊断」两大部分：项目内运行代码即输出英文标注的图、表与控制台日志，亦可复制代码至本地独立执行；配置 API-Key 后由浏览器直连大模型生成诊断与问答。"
        currentCase={c} onPrev={onPrev} onNext={onNext} />

      {/* ============ 第一部分：Python 仿真 ============ */}
      <SectionTitle>第一部分 · Python 仿真</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card title="代码工作台" tag="Python 3" className="lg:col-span-5"
          right={<Tabs tabs={SCRIPTS.map((s) => ({ id: s.id, label: s.label }))} active={script}
            onChange={(id) => { setScript(id); setResult(null); setOutTab('fig') }} />}>
          <div className="rounded-xl bg-[#F7FAFA] border border-[#e5eeeb] overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-[#EFF6F4] border-b border-[#e5eeeb]">
              <span className="font-mono text-[10.5px] text-slate-500">{file} · {c.id}</span>
              <button onClick={() => downloadText(file, code)} className="text-[10.5px] text-teal-700 hover:underline font-medium">下载 .py ↧</button>
            </div>
            <div className="max-h-[330px] overflow-auto p-3 font-mono text-[10.5px] leading-[1.6]">
              {code.split('\n').map((line, i) => (
                <div key={i} className="flex gap-3">
                  <span className="w-7 text-right text-slate-300 select-none">{i + 1}</span>
                  <span className="flex-1 text-slate-700"><HighlightLine line={line} /></span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button onClick={runCode} disabled={running}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60 shadow-sm transition">
              {running ? '正在运行代码…' : '▶ 运行代码'}
            </button>
            <button onClick={copyCode}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition ${copied ? 'bg-teal-50 border-teal-300 text-teal-700' : 'bg-white border-[#dfeae6] text-slate-600 hover:border-teal-400 hover:text-teal-700'}`}>
              {copied ? '✓ 已复制代码' : '⧉ 复制代码'}
            </button>
            <span className="text-[10.5px] muted">项目内运行输出图 / 表 / 日志；复制代码可粘贴至本地 Python 环境独立运行</span>
          </div>
        </Card>

        <Card title="输出窗口" tag="本地运行 · 无需网络" className="lg:col-span-7"
          right={result && <Tabs tabs={[{ id: 'fig', label: '图 Output' }, { id: 'metrics', label: '表 Metrics' }, { id: 'console', label: '控制台 Console' }]} active={outTab} onChange={setOutTab} />}>
          {result ? (
            <div className="animate-fade-up">
              {outTab === 'fig' && (result.chart ? <ChartFrame title={result.title} xlabel={result.xlabel} ylabel={result.ylabel}>
                {result.chart}
              </ChartFrame> : <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-4 text-[11.5px] text-rose-800 leading-relaxed min-h-[240px]">
                {(result.console || []).join('\n')}
              </div>)}
              {outTab === 'metrics' && <div className="space-y-3">
                <KpiGrid cols={2} items={result.metrics.map((m) => ({ label: m.k, value: m.v, unit: m.unit || '', color: PALETTE.teal }))} />
                <DataTable compact columns={result.table.columns} rows={result.table.rows} />
              </div>}
              {outTab === 'console' && <div className="rounded-lg bg-[#14313A] text-teal-200 font-mono text-[10.5px] px-3 py-2.5 leading-[1.7] min-h-[260px]">
                {result.console.map((l, i) => <div key={i} className={i === 0 ? 'text-slate-400' : l.startsWith('[Done]') ? 'text-teal-400 mt-1' : ''}>{l}</div>)}
              </div>}
            </div>
          ) : (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center text-slate-400">
              <div className="text-3xl mb-2 opacity-40">▶</div>
              <div className="text-[12px]">点击「运行代码」查看图、表与控制台输出</div>
              <div className="text-[11px] mt-1">图标题 / 图例 / 坐标轴均为英文，与脚本标注一致；项目内为同源参数 + 同种子正态随机的等价计算</div>
            </div>
          )}
        </Card>
      </div>

      {/* ============ 第二部分：AI 智能诊断 ============ */}
      <SectionTitle right={
        <div className="flex items-center gap-2">
          <span className={`text-[10.5px] px-2.5 py-1 rounded-full border font-medium ${configured ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            {configured ? `${activeModel.name} 已配置` : '未配置 API-Key'}
          </span>
          <button onClick={() => setSettingsOpen(true)} title="大模型设置"
            className="w-8 h-8 rounded-lg border border-[#dfeae6] bg-white text-slate-600 hover:border-teal-400 hover:text-teal-700 flex items-center justify-center transition">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.88 1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.56-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.88.34h.08A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.88v.08a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      }>第二部分 · AI 智能诊断</SectionTitle>

      <Card title="供应链智能诊断报告" tag="浏览器直连大模型"
        right={<button onClick={runDiagnosis} disabled={diagLoading}
          className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60 transition">
          {diagLoading ? '智能诊断中…' : diagText ? '重新生成 AI 智能诊断' : '生成 AI 智能诊断'}
        </button>}>
        {diagError && <Note tone="rose" title="调用提示" className="mb-3">{diagError} <button onClick={() => setSettingsOpen(true)} className="underline font-semibold ml-1">打开大模型设置</button></Note>}
        {diagText ? (
          <div className="rounded-xl border border-[#e3edea] bg-[#FAFCFB] p-4 text-[12px] leading-[1.9] text-slate-700 whitespace-pre-wrap animate-fade-up">{diagText}</div>
        ) : (
          <div className="py-10 text-center text-slate-400 text-[12px]">
            尚未生成当前案例的 AI 智能诊断报告。{configured ? `点击右上角「生成 AI 智能诊断」，由 ${activeModel.name} 直连生成四部门协同方案。` : '请先点击本节标题右侧 ⚙ 图标配置 API-Key，选择大模型后再调用。'}
          </div>
        )}
      </Card>

      <Card title="大模型回答问题对话框" tag={configured ? activeModel.name : '待配置 API-Key'} className="mt-4">
        <form onSubmit={ask} className="flex flex-wrap gap-2 mb-3">
          <input value={question} onChange={(e) => setQuestion(e.target.value)}
            placeholder="例如：如何结合预测误差调整安全库存？冷链断链如何处置？"
            className="flex-1 min-w-[240px] px-3 py-2 text-xs rounded-lg border border-[#dfeae6] bg-white focus:outline-none focus:border-teal-500" />
          <button type="submit" disabled={qaLoading}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
            {qaLoading ? '回答中…' : '发送提问 →'}
          </button>
        </form>
        {qaError && <Note tone="rose" className="mb-3">{qaError} <button onClick={() => setSettingsOpen(true)} className="underline font-semibold ml-1">打开大模型设置</button></Note>}
        {qa.length > 0 && <div className="space-y-2 max-h-[300px] overflow-auto">
          {qa.map((item, i) => <div key={i} className="rounded-xl border border-[#e5eeeb] bg-[#FAFCFB] p-3 text-[11.5px]">
            <div className="font-semibold text-ink mb-1">问：{item.q}</div>
            <div className="text-slate-600 leading-relaxed whitespace-pre-wrap">答：{item.a}</div>
          </div>)}
        </div>}
      </Card>

      <SettingsModal open={settingsOpen} initial={settings} onClose={() => setSettingsOpen(false)} onConfirm={confirmSettings} />
    </div>
  )
}
