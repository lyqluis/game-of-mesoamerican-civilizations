<script setup lang="ts">
import { computed } from 'vue'
import { BUILDINGS } from '@/game/buildings'
import { FAVOR_BANDS } from '@/game/constants'
import { eventLabel, favorEventDescription, favorKindLabel } from '@/game/events'
import type {
  EventLogEntry,
  EventLogStatus,
  EventTriggerType,
  FavorEventLogEntry,
  GameState,
  TurnReport,
} from '@/game/types'

const props = defineProps<{ state: GameState }>()

interface TurnGroup {
  turn: number
  report: TurnReport | null
  events: EventLogEntry[]
  favorEvents: FavorEventLogEntry[]
}

const statusLabels: Record<EventLogStatus, string> = {
  chosen: '已选择',
  deferred: '已延后',
  pending: '待处理',
  missed: '错过',
}

const triggerLabels: Record<EventTriggerType, string> = {
  opening: '开篇',
  main: '主触发',
  tech: '科技触发',
  build: '建造触发',
  preview: '预告',
  gate: '时代门槛',
  guidance: '引导',
}

const groups = computed<TurnGroup[]>(() => {
  const byTurn = new Map<number, TurnGroup>()
  const group = (turn: number): TurnGroup => {
    const existing = byTurn.get(turn)
    if (existing) return existing
    const created: TurnGroup = { turn, report: null, events: [], favorEvents: [] }
    byTurn.set(turn, created)
    return created
  }

  for (const report of props.state.turnReports) {
    group(report.turn).report = report
  }
  for (const entry of props.state.eventLog) {
    group(entry.turn).events.push(entry)
  }
  for (const entry of props.state.favorEvents.log) {
    group(entry.turn).favorEvents.push(entry)
  }
  for (const report of props.state.turnReports) {
    if (!report.favorEvent) continue
    const turnGroup = group(report.turn)
    if (turnGroup.favorEvents.length === 0) {
      turnGroup.favorEvents.push(report.favorEvent)
    }
  }

  return [...byTurn.values()].sort((a, b) => b.turn - a.turn)
})

const currentTurn = computed(() => props.state.turn)

function isCurrent(turn: number): boolean {
  return turn === currentTurn.value && props.state.status === 'playing'
}

function number(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function delta(value: number): string {
  return value > 0 ? `+${number(value)}` : number(value)
}

function bandLabel(report: TurnReport): string {
  return FAVOR_BANDS[report.favorBand].label
}
</script>

<template>
  <section class="block">
    <h3>回合编年史</h3>
    <div v-if="groups.length" class="history">
      <details
        v-for="(group, index) in groups"
        :key="group.turn"
        class="turn-record"
        :open="index === 0"
      >
        <summary>
          <span class="turn tiny">第 {{ group.turn }} 回合</span>
          <span v-if="isCurrent(group.turn)" class="pill tiny current">
            {{ group.report ? '本回合' : '本回合 · 进行中' }}
          </span>
          <span
            v-for="(favor, favorIndex) in group.favorEvents"
            :key="`favor-badge-${favor.turn}-${favorIndex}`"
            class="pill tiny"
            :class="`favor-${favor.kind}`"
          >
            {{ favorKindLabel(favor.kind) }}
          </span>
          <span v-if="group.report" class="summary tiny">
            🌽 {{ number(group.report.production.corn) }} / −{{
              group.report.production.foodConsumption
            }}
            · 🪨 {{ number(group.report.production.materials) }} · 🪓
            {{ number(group.report.production.tools) }} · 🌀
            {{ number(group.report.knowledgeGained) }}
          </span>
          <span v-else class="summary tiny">{{ group.events.length }} 个事件</span>
          <span
            v-if="group.report"
            class="delta tiny"
            :class="group.report.favorDelta >= 0 ? 'up' : 'down'"
          >
            神恩 {{ delta(group.report.favorDelta) }}
          </span>
          <span
            v-if="group.report"
            class="delta tiny"
            :class="group.report.civilizationDelta >= 0 ? 'up' : 'down'"
          >
            文明点 {{ delta(group.report.civilizationDelta) }}
          </span>
        </summary>

        <div class="details">
          <div v-if="group.events.length" class="subsection">
            <h4>本回合事件</h4>
            <article
              v-for="(entry, eventIndex) in group.events"
              :key="`${entry.turn}-${eventIndex}`"
              class="event-entry"
            >
              <div class="entry-head">
                <strong class="tiny">{{ entry.title }}</strong>
                <span class="pill tiny">{{ eventLabel(entry.eventId) }}</span>
                <span class="pill tiny" :class="`status-${entry.status}`">
                  {{ statusLabels[entry.status] }}
                </span>
                <span class="tiny muted">{{ triggerLabels[entry.triggerType] }}</span>
              </div>
              <span class="tiny muted">{{ entry.choice }}</span>
              <span v-if="entry.civilizationDelta" class="tiny muted">
                文明点 {{ entry.civilizationDelta > 0 ? '+' : '' }}{{ entry.civilizationDelta }}
              </span>
              <span class="tiny result">{{ entry.result }}</span>
            </article>
          </div>

          <div v-if="group.favorEvents.length" class="subsection">
            <h4>神恩事件</h4>
            <article
              v-for="(entry, favorIndex) in group.favorEvents"
              :key="`favor-${entry.turn}-${favorIndex}`"
              class="event-entry"
            >
              <div class="entry-head">
                <strong class="tiny">{{ entry.title }}</strong>
                <span class="pill tiny" :class="`favor-${entry.kind}`">
                  {{ favorKindLabel(entry.kind) }}
                </span>
                <span v-if="entry.civilizationDelta" class="tiny muted">
                  文明点 {{ entry.civilizationDelta > 0 ? '+' : '' }}{{ entry.civilizationDelta }}
                </span>
              </div>
              <span class="tiny muted">{{ favorEventDescription(entry.eventId) }}</span>
              <span class="tiny result">{{ entry.result }}</span>
            </article>
          </div>

          <div v-if="group.report" class="subsection settlement">
            <h4>回合结算</h4>
            <div class="line">
              <span>🌽 玉米产出 / 消耗</span>
              <span>
                {{ number(group.report.production.corn) }} / −{{
                  group.report.production.foodConsumption
                }}
              </span>
            </div>
            <div class="line">
              <span>🪨 建材产出 / 工具耗料</span>
              <span>
                {{ number(group.report.production.materials) }} / −{{
                  group.report.production.toolMaterialsUsed
                }}
              </span>
            </div>
            <div class="line">
              <span>🪓 工具产出 / 维护</span>
              <span>
                {{ number(group.report.production.tools) }} / −{{
                  group.report.production.toolMaintenance
                }}
              </span>
            </div>
            <div class="line">
              <span>🌀 知识入库</span>
              <span>{{ number(group.report.knowledgeGained) }}</span>
            </div>
            <div v-if="group.report.populationDelta" class="line">
              <span>👥 人口</span>
              <span :class="group.report.populationDelta > 0 ? 'up' : 'down'">
                {{ delta(group.report.populationDelta) }}
              </span>
            </div>
            <p v-if="group.report.foodShortage" class="alert tiny">食物不足：人口停止增长。</p>
            <p v-if="group.report.toolShortage" class="alert tiny">
              工具维护不足：本回合工具效率为 0。
            </p>

            <div class="subsection">
              <h4>献祭与神恩</h4>
              <div class="chips">
                <span class="chip">🌽 {{ group.report.sacrifice.corn }}</span>
                <span class="chip">🪨 {{ group.report.sacrifice.materials }}</span>
                <span class="chip">🪓 {{ group.report.sacrifice.tools }}</span>
              </div>
              <div class="line">
                <span>神恩变化</span>
                <span :class="group.report.favorDelta >= 0 ? 'up' : 'down'">
                  {{ delta(group.report.favorDelta) }} →
                  {{ Math.round(group.report.favorAfter) }}（{{ bandLabel(group.report) }}）
                </span>
              </div>
            </div>

            <div v-if="group.report.builds.length" class="subsection">
              <h4>建造</h4>
              <div
                v-for="build in group.report.builds"
                :key="`${build.id}-${build.level}`"
                class="line"
              >
                <span>{{ BUILDINGS[build.id].icon }} {{ BUILDINGS[build.id].name }}</span>
                <span>
                  {{ build.completed ? '完成' : `+${number(build.added)} 进度` }}
                </span>
              </div>
            </div>

            <div v-if="group.report.structuralUpgrades.length" class="subsection">
              <h4>结构升级</h4>
              <div v-for="entry in group.report.structuralUpgrades" :key="entry.label" class="line">
                <span>{{ entry.label }}</span>
                <span class="up">+{{ entry.points }} 文明点</span>
              </div>
            </div>

            <div v-if="group.report.challenges.length" class="subsection">
              <h4>挑战目标（累计）</h4>
              <div v-for="entry in group.report.challenges" :key="entry.label" class="line">
                <span>{{ entry.label }}</span>
                <span class="muted">{{ entry.detail }}</span>
              </div>
            </div>

            <div class="subsection">
              <h4>文明点</h4>
              <div class="line">
                <span>本回合变化</span>
                <span :class="group.report.civilizationDelta >= 0 ? 'up' : 'down'">
                  {{ delta(group.report.civilizationDelta) }}
                </span>
              </div>
              <div class="line">
                <span>结算后</span>
                <span>{{ Math.round(group.report.civilizationAfter) }}</span>
              </div>
              <p v-if="group.report.eraEnded" class="alert tiny">
                时代判定：{{ group.report.eraSuccess ? '成功' : '失败' }}
              </p>
            </div>

            <div v-if="group.report.notes.length" class="subsection">
              <h4>备注</h4>
              <p v-for="note in group.report.notes" :key="note" class="tiny muted note">
                {{ note }}
              </p>
            </div>
          </div>
        </div>
      </details>
    </div>
    <p v-else class="tiny muted">还没有记录。第一段历史正等待被选择。</p>
  </section>
</template>

<style scoped>
.block {
  margin-top: 13px;
  padding-top: 10px;
  border-top: 1px dashed rgba(15, 76, 76, 0.12);
}

.block h3 {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--ink-soft);
  text-transform: uppercase;
}

.history {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.turn-record {
  border-radius: var(--radius-sm);
  background: var(--paper);
  overflow: hidden;
}

.turn-record summary {
  display: flex;
  align-items: baseline;
  gap: 5px 8px;
  flex-wrap: wrap;
  padding: 8px 9px;
  cursor: pointer;
  list-style: none;
}

.turn-record summary::-webkit-details-marker {
  display: none;
}

.turn-record summary::before {
  content: '▸';
  color: var(--jade-600);
  font-size: 10px;
}

.turn-record[open] summary::before {
  content: '▾';
}

.turn {
  color: var(--jade-900);
  font-weight: 700;
}

.current {
  background: var(--jade-100);
  color: var(--jade-700);
}

.summary {
  color: var(--ink-soft);
}

.delta {
  margin-left: auto;
  font-weight: 600;
}

.delta + .delta {
  margin-left: 0;
}

.details {
  padding: 2px 9px 9px 22px;
  border-top: 1px dashed rgba(15, 76, 76, 0.1);
}

.subsection {
  margin-top: 7px;
}

.subsection h4 {
  margin: 0 0 2px;
  font-size: 10px;
  color: var(--clay);
}

.settlement {
  padding-top: 5px;
  border-top: 1px dashed rgba(15, 76, 76, 0.1);
}

.line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  font-size: 11px;
  color: var(--ink-soft);
}

.line span:last-child {
  text-align: right;
}

.event-entry {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 0;
  border-bottom: 1px dashed rgba(15, 76, 76, 0.08);
}

.event-entry:last-child {
  border-bottom: none;
}

.entry-head {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.entry-head strong {
  color: var(--jade-900);
}

.result {
  color: var(--clay);
}

.status-chosen {
  background: #e7f2e8;
  color: var(--jade-700);
}

.status-deferred {
  background: #f6eccb;
  color: #8a6b0f;
}

.status-pending {
  background: var(--paper-deep);
  color: var(--ink-soft);
}

.status-missed {
  background: #f4e2de;
  color: var(--danger);
}

.favor-omen {
  background: #edf5df;
  color: var(--jade-700);
}

.favor-neutral {
  background: var(--paper-deep);
  color: var(--ink-soft);
}

.favor-premonition {
  background: #fbf4dc;
  color: #8a6b0f;
}

.favor-bad {
  background: #fbebe3;
  color: var(--danger);
}

.favor-disaster {
  background: #f8dfda;
  color: var(--danger);
}

.chips {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin: 3px 0;
}

.chip {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--paper-deep);
  font-size: 10px;
  font-weight: 600;
}

.up {
  color: var(--jade-600);
}

.down {
  color: var(--danger);
}

.muted {
  color: var(--ink-soft);
}

.alert {
  margin: 4px 0 0;
  padding: 5px 7px;
  border-radius: var(--radius-sm);
  background: #f6dedb;
  color: var(--danger);
}

.note {
  margin: 1px 0;
  line-height: 1.5;
}
</style>
