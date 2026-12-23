import React, { useState, useEffect } from 'react'
import { CASES, MODULES, PHASES } from './data/cases'
import Overview from './modules/Overview'
import Module01 from './modules/Module01'
import Module02 from './modules/Module02'
import Module03 from './modules/Module03'
import Module04 from './modules/Module04'
import Module05 from './modules/Module05'
import Module06 from './modules/Module06'
import Module07 from './modules/Module07'
import Module08 from './modules/Module08'
import Module09 from './modules/Module09'
import Module10 from './modules/Module10'
import Module11 from './modules/Module11'

const VIEWS = {
  1: Module01, 2: Module02, 3: Module03, 4: Module04, 5: Module05,
  6: Module06, 7: Module07, 8: Module08, 9: Module09, 10: Module10, 11: Module11,
}

// 层次配色（对应 PHASES.color）
const PHASE_COLORS = {
  teal: '#2E9B87', sea: '#3B82B8', cyan: '#4FA3B8', amber: '#D99B3C', indigo: '#7C6AC8',
}

function Logo() {
  return (
    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 flex items-center justify-center shadow-sm shrink-0">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M12 3v18M3 12h18" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="12" cy="12" r="9" stroke="#fff" strokeWidth="1.5" strokeOpacity="0.55" />
      </svg>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState(0)
  const [caseId, setCaseId] = useState('CASE-01')
  const [completed, setCompleted] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pharma_lab_done') || '[]') } catch { return [] }
  })
  const [navOpen, setNavOpen] = useState(false)

  const currentCase = CASES.find((c) => c.id === caseId) || CASES[0]
  const activeModule = MODULES.find((m) => m.id === view)

  useEffect(() => {
    localStorage.setItem('pharma_lab_done', JSON.stringify(completed))
  }, [completed])

  function navigate(id) {
    setView(id)
    setNavOpen(false)
    if (id > 0) setCompleted((prev) => (prev.includes(id) ? prev : [...prev, id]))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function toggleComplete(id) {
    setCompleted((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const Comp = VIEWS[view]
  const progress = Math.round((completed.length / MODULES.length) * 100)

  const sidebar = (
    <div className="flex flex-col h-full">
      {/* 品牌区 */}
      <div className="px-4 py-4 border-b border-[#e5eeeb] flex items-center gap-2.5">
        <Logo />
        <div className="min-w-0">
          <div className="text-[13px] font-bold text-ink leading-tight truncate">医药供应链智能管理</div>
          <div className="text-[10px] text-slate-400 tracking-wide">PHARMA SUPPLY CHAIN LAB</div>
        </div>
      </div>

      {/* 导航区 */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        <button onClick={() => navigate(0)}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] font-medium transition ${view === 0 ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-600 hover:bg-teal-50 hover:text-teal-700'}`}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
          平台定位与核心主线
        </button>

        {PHASES.map((p) => (
          <div key={p.id}>
            <div className="px-3 mb-1.5 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: PHASE_COLORS[p.color] || '#2E9B87' }} />
              <span className="text-[10px] font-semibold tracking-wider text-teal-700/80 uppercase">{p.name}</span>
            </div>
            <div className="space-y-0.5">
              {MODULES.filter((m) => m.phase === p.id).map((m) => {
                const active = view === m.id
                const done = completed.includes(m.id)
                return (
                  <button key={m.id} onClick={() => navigate(m.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition group ${active ? 'bg-teal-50 text-teal-800 border border-teal-200/80' : 'text-slate-600 hover:bg-white/80 hover:text-teal-700 border border-transparent'}`}>
                    <span className={`font-mono text-[10.5px] font-bold w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${active ? 'bg-teal-600 text-white' : done ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-400 group-hover:bg-teal-100 group-hover:text-teal-700'}`}>
                      {done && !active ? '✓' : m.num}
                    </span>
                    <span className="text-[11.5px] font-medium leading-tight truncate">{m.short}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* 底部状态 */}
      <div className="px-4 py-3 border-t border-[#e5eeeb] bg-white/60 space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-[10.5px] mb-1">
            <span className="text-slate-500">实验学习进度</span>
            <span className="font-mono font-semibold text-teal-700">{progress}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-teal-400 to-teal-600 rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="rounded-lg bg-teal-50/70 border border-teal-100 px-2.5 py-2">
          <div className="text-[10px] text-teal-600 mb-0.5">当前实验标的</div>
          <div className="text-[11px] font-semibold text-ink truncate">{currentCase.id} · {currentCase.tag}</div>
        </div>
      </div>
    </div>
  )

  const shared = {
    currentCase,
    onPrev: view > 1 ? () => navigate(view - 1) : null,
    onNext: view < 11 ? () => navigate(view + 1) : null,
    onNavigate: navigate,
    onSelectCase: setCaseId,
    completed,
    onToggleComplete: toggleComplete,
  }

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* 桌面侧栏 */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-[264px] bg-white/95 border-r border-[#e5eeeb] z-30">
        {sidebar}
      </aside>

      {/* 移动端抽屉 */}
      {navOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setNavOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[264px] bg-white shadow-2xl">{sidebar}</aside>
        </div>
      )}

      {/* 主内容区 */}
      <div className="flex-1 lg:ml-[264px] min-w-0">
        {/* 顶栏 */}
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur border-b border-[#e5eeeb] px-4 lg:px-7 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setNavOpen(true)} className="lg:hidden p-1.5 rounded-lg border border-[#e5eeeb] text-slate-600">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold text-ink truncate">{activeModule ? `模块 ${activeModule.num} · ${activeModule.title}` : '平台总览 · 医药供应链智能管理 WebApp 实验室'}</div>
              <div className="text-[10.5px] text-slate-400 truncate">交互式实验与智能决策平台 · 11 个功能模块 · 六大行业案例</div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10.5px] px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-100 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
              {currentCase.id} · {currentCase.tag}
            </span>
            <button onClick={() => navigate(0)} className="text-[10.5px] px-2.5 py-1 rounded-full border border-[#dfeae6] bg-white text-slate-600 hover:border-teal-400 hover:text-teal-700 transition">
              总览
            </button>
          </div>
        </header>

        <main className="px-4 lg:px-7 py-6 max-w-[1440px] mx-auto">
          {Comp ? <Comp key={view} {...shared} /> : <Overview {...shared} />}
          <footer className="mt-10 pt-4 border-t border-[#e5eeeb] text-center text-[10.5px] text-slate-400">
            医药供应链智能管理 WebApp 实验室 · Vite + React + Tailwind CSS · 支持 GitHub Pages 静态托管
          </footer>
        </main>
      </div>
    </div>
  )
}
