import { BUILDINGS } from '@/game/buildings'
import { CIVILIZATION_TARGET, FAVOR_BANDS } from '@/game/constants'
import { favorEventDescription, favorKindLabel } from '@/game/events'
import type { TurnReport } from '@/game/types'

export type ReportLineKind = 'section' | 'row' | 'alert' | 'note'
export type ReportTone = 'up' | 'down' | 'muted'

export interface ReportLine {
  id: string
  kind: ReportLineKind
  label?: string
  text: string
  tone?: ReportTone
}

function amount(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function signed(value: number): string {
  const rounded = Math.round(value * 10) / 10
  const sign = rounded > 0 ? '+' : ''
  return `${sign}${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}`
}

function tone(value: number): ReportTone {
  return value >= 0 ? 'up' : 'down'
}

export function buildTurnReportLines(report: TurnReport): ReportLine[] {
  const lines: ReportLine[] = []
  const section = (id: string, text: string) => {
    lines.push({ id, kind: 'section', text })
  }
  const row = (id: string, label: string, text: string, lineTone?: ReportTone) => {
    lines.push({ id, kind: 'row', label, text, tone: lineTone })
  }
  const alert = (id: string, text: string) => {
    lines.push({ id, kind: 'alert', text })
  }
  const note = (id: string, text: string) => {
    lines.push({ id, kind: 'note', text })
  }

  section('production', '生产')
  row(
    'production-corn',
    '🌽 玉米产出 / 消耗',
    `${signed(report.production.corn)} / −${amount(report.production.foodConsumption)}`,
    'up',
  )
  row(
    'production-materials',
    '🪨 建材产出',
    `${signed(report.production.materials)} / 工具耗料 −${amount(report.production.toolMaterialsUsed)}`,
    'up',
  )
  row(
    'production-tools',
    '🪓 工具产出 / 维护',
    `${signed(report.production.tools)} / −${amount(report.production.toolMaintenance)}`,
    'up',
  )
  row('production-knowledge', '🌀 知识产出', signed(report.knowledgeGained), 'up')
  if (report.populationDelta !== 0) {
    row(
      'production-population',
      '👥 人口',
      signed(report.populationDelta),
      tone(report.populationDelta),
    )
  }
  if (report.foodShortage) {
    alert('alert-food', '食物不足：人口停止增长。')
  }
  if (report.toolShortage) {
    alert('alert-tools', '工具维护不足：本回合工具效率为 0，无额外惩罚。')
  }

  section('sacrifice', '献祭与神恩')
  row(
    'sacrifice-inputs',
    '献祭投入',
    `🌽 ${report.sacrifice.corn} · 🪨 ${report.sacrifice.materials} · 🪓 ${report.sacrifice.tools}`,
  )
  row(
    'sacrifice-favor',
    '神恩变化',
    `${signed(report.favorDelta)} → ${Math.round(report.favorAfter)}（${FAVOR_BANDS[report.favorBand].label}）`,
    tone(report.favorDelta),
  )
  note('sacrifice-note', '神恩只影响灾害概率与事件倾向，不影响产能。')

  if (report.favorEvent) {
    section('favor-event', '神恩事件')
    row(
      'favor-event-kind',
      report.favorEvent.title,
      favorKindLabel(report.favorEvent.kind),
      report.favorEvent.civilizationDelta < 0 ? 'down' : 'up',
    )
    note('favor-event-description', favorEventDescription(report.favorEvent.eventId))
    note('favor-event-result', report.favorEvent.result)
    if (report.favorEvent.civilizationDelta) {
      row(
        'favor-event-civ',
        '文明点变化',
        signed(report.favorEvent.civilizationDelta),
        tone(report.favorEvent.civilizationDelta),
      )
    }
  }

  if (report.builds.length) {
    section('builds', '建造')
    report.builds.forEach((build, index) => {
      row(
        `build-${index}`,
        `${BUILDINGS[build.id].icon} ${BUILDINGS[build.id].name}`,
        build.completed ? '完成' : `+${amount(build.added)} 进度`,
      )
    })
  }

  if (report.structuralUpgrades.length) {
    section('structural', '结构升级')
    report.structuralUpgrades.forEach((entry, index) => {
      row(`structural-${index}`, entry.label, `+${entry.points}`, 'up')
    })
  }

  if (report.challenges.length) {
    section('challenges', '挑战目标')
    report.challenges.forEach((entry, index) => {
      row(`challenge-${index}`, entry.label, entry.detail ?? '', 'muted')
    })
  }

  if (report.events.length) {
    section('events', '本回合事件')
    report.events.forEach((entry, index) => {
      row(`event-${index}`, `${entry.title} · ${entry.choice}`, entry.result, 'muted')
    })
  }

  section('civilization', '文明点')
  row(
    'civilization-delta',
    '本回合增加',
    signed(report.civilizationDelta),
    tone(report.civilizationDelta),
  )
  row(
    'civilization-total',
    '当前文明点',
    `${Math.round(report.civilizationAfter)} / ${CIVILIZATION_TARGET}`,
  )

  if (report.notes.length) {
    section('notes', '备注')
    report.notes.forEach((text, index) => {
      note(`note-${index}`, text)
    })
  }

  return lines
}
