import React, { useMemo, useState } from 'react'
import { Card, KpiGrid, Note, DataTable, SectionTitle, ModuleHeader, Badge } from '../components/UI'
import { BarChart, DonutChart, Gauge, FlowChain, PALETTE, SERIES_COLORS } from '../components/Charts'
import { fmt } from '../data/cases'

const BATCHES = ['B2601', 'B2604', 'B2607', 'B2610']
const CHANNELS = ['三甲医院', 'DTP 药房', '基层医疗机构', '连锁零售']
const EVENTS = [
  { date: '2026-03-12', stage: '采购入库', type: '质检合格', desc: '批签发/COA 核验通过，冷链温控记录完整', tone: 'teal' },
  { date: '2026-05-08', stage: '仓储养护', type: '温湿度偏差', desc: '冷库短时开门 4 分钟，温度 8.4℃，已评估放行', tone: 'amber' },
  { date: '2026-07-21', stage: '流通配送', type: '交接签收', desc: '全程温度记录仪数据上传，无断链报警', tone: 'teal' },
  { date: '2026-09-15', stage: '临床使用', type: '不良反应上报', desc: '单例轻微不良反应，已关联批号溯源核查', tone: 'rose' },
  { date: '2026-11-02', stage: '质量回顾', type: '年度质量评审', desc: '全链路批记录完整率 99.6%，通过 GSP 飞检', tone: 'teal' },
]

export default function Module08({ currentCase, onPrev, onNext }) {
  const [batch, setBatch] = useState('B2604')
  const [direction, setDirection] = useState('forward')

  const trace = useMemo(() => {
    const idx = BATCHES.indexOf(batch)
    const base = 1200 + idx * 430
    const dist = [
      Math.round(base * (0.42 + idx * 0.02)),
      Math.round(base * 0.26),
      Math.round(base * 0.19),
      Math.round(base * 0.13),
    ]
    const qty = dist.reduce((a, b) => a + b, 0)
    const completeness = 99.2 + idx * 0.2
    const recallScope = Math.round(qty * 0.27)
    return { dist, qty, completeness, recallScope }
  }, [batch])

  const chain = [
    { title: '采购与入库', desc: '供应商资质、批签发/COA、检验报告与温控记录核验', badge: '首营审核', color: PALETTE.teal },
    { title: '仓储与养护', desc: '批号/效期分区、温湿度自动监测、近效期 FEFO 预警', badge: 'GSP 温区', color: PALETTE.sea },
    { title: '流通与配送', desc: '出库复核、冷链全程追溯、电子监管码/追溯码上传', badge: '码上放心', color: PALETTE.violet },
    { title: '临床与使用', desc: '医院/药房扫码验收、处方关联、不良反应与召回联动', badge: 'UDI/追溯码', color: PALETTE.amber },
  ]

  return (
    <div>
      <ModuleHeader phase="第四层：质量与保障 · 模块 08" num="08" title="药品质量与全程追溯"
        desc="打通采购、仓储、流通、使用四大环节的质量信息链，以批号/追溯码为主线实现正向流向追踪与反向召回定位，提升质量事件响应效率。"
        currentCase={currentCase} onPrev={onPrev} onNext={onNext} />

      <SectionTitle>药品质量信息四环节链路</SectionTitle>
      <FlowChain nodes={chain} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-5 mb-4">
        <Card title="批次追溯控制台" tag="正 / 反向追溯" className="lg:col-span-4">
          <div className="text-[11.5px] text-slate-500 mb-1.5">选择追溯批号</div>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {BATCHES.map((b) => <button key={b} onClick={() => setBatch(b)}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition ${batch === b ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-[#dfeae6] text-slate-600 hover:border-teal-400'}`}>
              {b}
            </button>)}
          </div>
          <div className="text-[11.5px] text-slate-500 mb-1.5">追溯方向</div>
          <div className="inline-flex gap-1 bg-slate-100 p-1 rounded-lg mb-4">
            <button onClick={() => setDirection('forward')} className={`px-3 py-1 text-[11px] rounded-md ${direction === 'forward' ? 'bg-white shadow-sm text-teal-700 font-semibold' : 'text-slate-500'}`}>正向 · 流向追踪</button>
            <button onClick={() => setDirection('backward')} className={`px-3 py-1 text-[11px] rounded-md ${direction === 'backward' ? 'bg-white shadow-sm text-teal-700 font-semibold' : 'text-slate-500'}`}>反向 · 召回定位</button>
          </div>
          <div className="flex justify-center">
            <Gauge value={trace.completeness} max={100} label="批记录完整率" unit="%" color={PALETTE.teal} size={175} />
          </div>
          <Note tone={direction === 'backward' ? 'rose' : 'teal'} title={direction === 'backward' ? '反向召回影响评估' : '正向流向追踪'}>
            {direction === 'backward'
              ? `若 ${batch} 触发质量召回，需锁定下游约 ${fmt(trace.recallScope)} ${currentCase?.unit || '单位'} 在途/在库产品，可在 2 小时内定位到具体收货机构并启动封存与替换。`
              : `批次 ${batch} 共放行 ${fmt(trace.qty)} ${currentCase?.unit || '单位'}，已分发至 ${CHANNELS.length} 类终端渠道，各环节扫码记录连贯可查。`}
          </Note>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          <KpiGrid cols={4} items={[
            { label: '批次放行总量', value: fmt(trace.qty), unit: currentCase?.unit || '单位', color: PALETTE.teal },
            { label: '追溯节点覆盖', value: 4, unit: '环节', color: PALETTE.sea },
            { label: '潜在召回范围', value: fmt(trace.recallScope), unit: currentCase?.unit || '单位', color: PALETTE.rose },
            { label: '批记录完整率', value: trace.completeness, unit: '%', color: PALETTE.amber },
          ]} />
          <Card title={`${batch} · ${direction === 'forward' ? '终端渠道流向分布' : '召回影响渠道分布'}`} tag="质量切片">
            <BarChart horizontal height={195} unit={currentCase?.unit || ''}
              items={CHANNELS.map((c, i) => ({
                label: c,
                value: direction === 'forward' ? trace.dist[i] : Math.round(trace.dist[i] * 0.27),
                color: direction === 'backward' ? PALETTE.rose : SERIES_COLORS[i],
              }))} />
          </Card>
          <Card title="质量信息可信度构成" tag="数据完整度">
            <DonutChart items={[
              { label: '生产/批签发记录', value: 100, color: PALETTE.teal },
              { label: '仓储温湿度记录', value: 99, color: PALETTE.sea },
              { label: '流通扫码交接', value: 99, color: PALETTE.violet },
              { label: '终端使用核销', value: 98, color: PALETTE.amber },
            ]} size={150} centerValue="99.6%" centerLabel="综合完整率" />
          </Card>
        </div>
      </div>

      <Card title="质量偏差与追溯事件时间线" tag="全过程留痕">
        <DataTable columns={[
          { key: 'date', label: '日期' },
          { key: 'stage', label: '环节' },
          { key: 'type', label: '事件', render: (r) => <Badge tone={r.tone}>{r.type}</Badge> },
          { key: 'desc', label: '处置与追溯记录' },
        ]} rows={EVENTS} />
      </Card>
    </div>
  )
}
