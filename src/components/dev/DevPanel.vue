<script setup lang="ts">
import { ref } from 'vue'
import { useGameStore } from '@/stores/game'
import { BUILDINGS, BUILD_ORDER } from '@/game/buildings'
import {
  LABOR_ICONS,
  LABOR_LABELS,
  MONUMENTS,
  RESOURCE_ICONS,
  RESOURCE_LABELS,
} from '@/game/constants'
import { EVENT_DEFINITIONS, MAIN_NODES } from '@/game/events'
import { LABOR_KEYS, RESOURCE_KEYS } from '@/game/types'
import type { DevBooleanFlagKey, DevCommand, DevFlagNumberKey, DevNumberKey } from '@/game/dev'
import { TECH_ORDER, TECHS } from '@/game/techs'
import type {
  BuildId,
  Era,
  EventId,
  GameState,
  LaborKey,
  MonumentRoute,
  PotteryUse,
  ResourceKey,
  TechId,
} from '@/game/types'

defineEmits<{ close: [] }>()

const store = useGameStore()

const message = ref('')
const importText = ref('')
const eventToTrigger = ref<EventId>('arrival')

const numberFields: {
  key: DevNumberKey
  label: string
  min: number
  max: number
  step: number
}[] = [
  { key: 'turn', label: '回合', min: 1, max: 20, step: 1 },
  { key: 'population', label: '人口', min: 0, max: 999, step: 1 },
  { key: 'housing', label: '住房', min: 0, max: 999, step: 1 },
  { key: 'favor', label: '神恩', min: 0, max: 100, step: 1 },
  { key: 'civilization', label: '文明点', min: 0, max: 999, step: 1 },
  { key: 'knowledgeEarned', label: '累计知识', min: 0, max: 9999, step: 1 },
  { key: 'sacrificeRatio', label: '献祭比例', min: 0, max: 1, step: 0.05 },
]

const FLAG_NUMBER_LABELS: Record<DevFlagNumberKey, string> = {
  noFoodShortageStreak: '连续无食物缺口',
  foodShortageStreak: '连续食物缺口',
}

const FLAG_LABELS: Record<DevBooleanFlagKey, string> = {
  highESacrificeDone: '高 E 献祭已完成',
  knowledgeBeforeCalendar: '历法前累计知识',
  carryForeshadowed: '结转预兆已展示',
  mayaWritingShown: '玛雅文字提示已展示',
  cornDomesticationSpecialized: '玉米驯化已专精',
  jaguarSeen: '已见过美洲豹',
  monumentEmpowered: '巨石头像已强化',
  monumentRouteDisabled: '巨石头像路线已失效',
  laVentaPenaltyApplied: '圣山升起惩罚已结算',
  laVentaPenalty: '圣山升起惩罚已记录',
  mayaGateDeferred: '玛雅之门已延后',
  buildCompletedThisTurn: '本回合完成建造',
}

const COMMAND_LABELS: Record<DevCommand, string> = {
  fillResources: '补满资源',
  maxFavor: '神恩回满',
  repairState: '修复状态',
  unlockAllTechs: '解锁全部科技',
  completeMainChain: '完成全部主线',
  clearTempEffects: '清除临时效果',
  clearPendingEvents: '清空待处理事件',
  clearCurrentEvent: '清除当前事件',
  clearHistory: '清空历史记录',
  refreshGuidance: '刷新引导事件',
  endEra: '进入时代结束',
  resumeEra: '恢复进行中',
}

const FLAG_NUMBER_KEYS = Object.keys(FLAG_NUMBER_LABELS) as DevFlagNumberKey[]
const FLAG_KEYS = Object.keys(FLAG_LABELS) as DevBooleanFlagKey[]
const monumentOptions = Object.values(MONUMENTS)
const eventOptions = EVENT_DEFINITIONS.map((event) => ({
  id: event.id,
  label: `${event.title} · ${event.id}`,
}))

function numericValue(event: Event): number {
  return Number((event.target as HTMLInputElement).value)
}

function setNumber(key: DevNumberKey, event: Event) {
  const value = numericValue(event)
  if (Number.isFinite(value)) store.devControl({ type: 'number', key, value })
}

function setResource(key: ResourceKey, event: Event) {
  const value = numericValue(event)
  if (Number.isFinite(value)) store.devControl({ type: 'resource', key, value })
}

function setLabor(key: LaborKey, event: Event) {
  const value = numericValue(event)
  if (Number.isFinite(value)) store.devControl({ type: 'labor', key, value })
}

function setBuilding(key: BuildId, event: Event) {
  const value = numericValue(event)
  if (Number.isFinite(value)) store.devControl({ type: 'building', key, value })
}

function setFlagNumber(key: DevFlagNumberKey, event: Event) {
  const value = numericValue(event)
  if (Number.isFinite(value)) store.devControl({ type: 'flagNumber', key, value })
}

function toggleTech(key: TechId, event: Event) {
  const value = (event.target as HTMLInputElement).checked
  store.devControl({ type: 'tech', key, value })
}

function toggleFlag(key: DevBooleanFlagKey, event: Event) {
  const value = (event.target as HTMLInputElement).checked
  store.devControl({ type: 'flag', key, value })
}

function setMonument(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  store.devControl({ type: 'monument', value: value ? (value as MonumentRoute) : null })
}

function setPottery(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  store.devControl({ type: 'pottery', value: value ? (value as PotteryUse) : null })
}

function setStatus(event: Event) {
  const value = (event.target as HTMLSelectElement).value as GameState['status']
  store.devControl({ type: 'status', value })
}

function setEra(event: Event) {
  const value = (event.target as HTMLSelectElement).value as Era
  store.devControl({ type: 'era', value })
}

function run(command: DevCommand) {
  store.devCommand(command)
  message.value = `已执行：${COMMAND_LABELS[command]}`
}

function triggerEvent() {
  store.devTriggerEvent(eventToTrigger.value)
  message.value = '已触发所选事件'
}

function takeSnapshot() {
  store.devTakeSnapshot()
  message.value = '已保存当前状态快照'
}

function restoreSnapshot() {
  store.devRestoreSnapshot()
  message.value = '已恢复快照'
}

function exportState() {
  importText.value = store.devExport()
  message.value = '已导出到下方文本框'
}

function importState() {
  const ok = store.devImport(importText.value)
  message.value = ok ? '导入成功' : '导入失败：存档格式无效'
}

function resetGame() {
  store.reset()
  message.value = '已重新开始'
}
</script>

<template>
  <div class="dev-overlay" role="dialog" aria-modal="true" aria-label="开发者工具">
    <section class="dev-panel">
      <header class="dev-head">
        <div>
          <span class="pill">DEV</span>
          <h2>开发者工具</h2>
          <p class="tiny muted">仅开发模式可用 · Ctrl/Cmd + Shift + D</p>
        </div>
        <button class="dev-close" aria-label="关闭开发者工具" @click="$emit('close')">×</button>
      </header>

      <p v-if="message" class="dev-message tiny" aria-live="polite">{{ message }}</p>

      <section class="dev-section">
        <div class="section-title">
          <span>快捷恢复</span>
          <span class="pill">{{ store.hasDevSnapshot ? '已有快照' : '无快照' }}</span>
        </div>
        <div class="dev-grid">
          <button class="btn btn-secondary btn-small" @click="run('fillResources')">
            补满资源
          </button>
          <button class="btn btn-secondary btn-small" @click="run('maxFavor')">神恩回满</button>
          <button class="btn btn-secondary btn-small" @click="run('repairState')">修复状态</button>
          <button class="btn btn-secondary btn-small" @click="run('clearTempEffects')">
            清除临时效果
          </button>
          <button class="btn btn-secondary btn-small" @click="run('unlockAllTechs')">
            解锁全部科技
          </button>
          <button class="btn btn-secondary btn-small" @click="run('completeMainChain')">
            完成全部主线
          </button>
          <button class="btn btn-secondary btn-small" @click="run('clearPendingEvents')">
            清空待处理事件
          </button>
          <button class="btn btn-secondary btn-small" @click="run('clearHistory')">
            清空历史记录
          </button>
          <button class="btn btn-secondary btn-small" @click="run('refreshGuidance')">
            刷新引导事件
          </button>
          <button class="btn btn-secondary btn-small" @click="run('endEra')">时代结束</button>
          <button class="btn btn-secondary btn-small" @click="run('resumeEra')">恢复进行中</button>
          <button class="btn btn-ghost btn-small" @click="resetGame">重开游戏</button>
          <button class="btn btn-secondary btn-small" @click="takeSnapshot">保存快照</button>
          <button
            class="btn btn-secondary btn-small"
            :disabled="!store.hasDevSnapshot"
            @click="restoreSnapshot"
          >
            恢复快照
          </button>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title"><span>核心数值</span></div>
        <div class="dev-fields">
          <label v-for="field in numberFields" :key="field.key" class="dev-field">
            <span>{{ field.label }}</span>
            <input
              type="number"
              :aria-label="field.label"
              :min="field.min"
              :max="field.max"
              :step="field.step"
              :value="store.state[field.key]"
              @change="setNumber(field.key, $event)"
            />
          </label>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title">
          <span>资源</span>
          <span class="tiny muted">修改后会立即保存</span>
        </div>
        <div class="dev-fields">
          <label v-for="key in RESOURCE_KEYS" :key="key" class="dev-field">
            <span>{{ RESOURCE_ICONS[key] }} {{ RESOURCE_LABELS[key] }}</span>
            <input
              type="number"
              :aria-label="RESOURCE_LABELS[key]"
              min="0"
              max="999"
              :value="store.state.resources[key]"
              @change="setResource(key, $event)"
            />
            <small class="tiny muted">上限 {{ store.preview.resourceCaps[key] }}</small>
          </label>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title">
          <span>劳动力</span>
          <span
            class="pill"
            :class="{
              danger: store.preview.production.laborUsed > store.preview.production.laborCap,
            }"
          >
            {{ store.preview.production.laborUsed }} / {{ store.preview.production.laborCap }}
          </span>
        </div>
        <div class="dev-fields">
          <label v-for="key in LABOR_KEYS" :key="key" class="dev-field">
            <span>{{ LABOR_ICONS[key] }} {{ LABOR_LABELS[key] }}</span>
            <input
              type="number"
              :aria-label="`劳动力·${LABOR_LABELS[key]}`"
              min="0"
              max="999"
              :value="store.state.labor[key]"
              @change="setLabor(key, $event)"
            />
          </label>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title"><span>建筑等级</span></div>
        <div class="dev-fields">
          <label v-for="key in BUILD_ORDER" :key="key" class="dev-field">
            <span>{{ BUILDINGS[key].name }}</span>
            <input
              type="number"
              :aria-label="`建筑·${BUILDINGS[key].name}`"
              min="0"
              max="99"
              :value="store.state.buildings[key]"
              @change="setBuilding(key, $event)"
            />
          </label>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title"><span>科技</span></div>
        <div class="dev-checks">
          <label v-for="key in TECH_ORDER" :key="key" class="dev-check">
            <input
              type="checkbox"
              :aria-label="TECHS[key].name"
              :checked="store.state.techs.includes(key)"
              @change="toggleTech(key, $event)"
            />
            <span>{{ TECHS[key].name }}</span>
          </label>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title"><span>状态</span></div>
        <div class="dev-fields">
          <label class="dev-field">
            <span>游戏状态</span>
            <select :value="store.state.status" aria-label="游戏状态" @change="setStatus">
              <option value="playing">进行中</option>
              <option value="eraEnd">时代结束</option>
            </select>
          </label>
          <label class="dev-field">
            <span>时代</span>
            <select :value="store.state.era" aria-label="时代" @change="setEra">
              <option value="olmec">奥尔梅克</option>
              <option value="maya">玛雅</option>
            </select>
          </label>
          <label class="dev-field">
            <span>巨石头像路线</span>
            <select
              :value="store.state.monumentRoute ?? ''"
              aria-label="巨石头像路线"
              @change="setMonument"
            >
              <option value="">未选择</option>
              <option v-for="option in monumentOptions" :key="option.id" :value="option.id">
                {{ option.name }}
              </option>
            </select>
          </label>
          <label class="dev-field">
            <span>陶器用途</span>
            <select
              :value="store.state.potteryUse ?? ''"
              aria-label="陶器用途"
              @change="setPottery"
            >
              <option value="">未选择</option>
              <option value="storage">储存</option>
              <option value="tools">工具</option>
            </select>
          </label>
        </div>
        <p class="tiny muted chain-note">
          主线进度：{{ store.state.mainChain.completed.length }} / {{ MAIN_NODES.length }} ·
          当前事件：{{
            store.state.currentEvent ? store.eventLabel(store.state.currentEvent.id) : '无'
          }}
        </p>
      </section>

      <section class="dev-section">
        <div class="section-title"><span>旗帜与连续状态</span></div>
        <div class="dev-fields">
          <label v-for="key in FLAG_NUMBER_KEYS" :key="key" class="dev-field">
            <span>{{ FLAG_NUMBER_LABELS[key] }}</span>
            <input
              type="number"
              :aria-label="FLAG_NUMBER_LABELS[key]"
              min="0"
              max="99"
              :value="store.state.flags[key]"
              @change="setFlagNumber(key, $event)"
            />
          </label>
        </div>
        <div class="dev-checks">
          <label v-for="key in FLAG_KEYS" :key="key" class="dev-check">
            <input
              type="checkbox"
              :aria-label="FLAG_LABELS[key]"
              :checked="store.state.flags[key]"
              @change="toggleFlag(key, $event)"
            />
            <span>{{ FLAG_LABELS[key] }}</span>
          </label>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title"><span>事件</span></div>
        <div class="dev-event-row">
          <select v-model="eventToTrigger" aria-label="选择要触发的事件">
            <option v-for="event in eventOptions" :key="event.id" :value="event.id">
              {{ event.label }}
            </option>
          </select>
          <button class="btn btn-secondary btn-small" @click="triggerEvent">立即触发</button>
        </div>
        <p class="tiny muted">立即触发会替换当前事件，并清除同 ID 的待处理/已解决记录。</p>
        <div class="dev-grid">
          <button class="btn btn-ghost btn-small" @click="run('clearCurrentEvent')">
            清除当前事件
          </button>
          <button class="btn btn-ghost btn-small" @click="run('clearPendingEvents')">
            清空待处理
          </button>
        </div>
      </section>

      <section class="dev-section">
        <div class="section-title"><span>存档导入导出</span></div>
        <textarea
          v-model="importText"
          class="dev-textarea"
          rows="5"
          placeholder="点击导出，或粘贴 JSON 后导入"
          aria-label="存档 JSON"
        />
        <div class="dev-grid">
          <button class="btn btn-secondary btn-small" @click="exportState">导出到文本框</button>
          <button class="btn btn-secondary btn-small" @click="importState">从文本框导入</button>
        </div>
      </section>
    </section>
  </div>
</template>

<style scoped>
.dev-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 12px;
  overflow-y: auto;
  background: rgba(10, 35, 33, 0.55);
}

.dev-panel {
  width: min(520px, 100%);
  max-height: calc(100vh - 24px);
  overflow-y: auto;
  padding: 16px;
  border-radius: 18px;
  background: var(--paper-soft);
  box-shadow: 0 24px 60px rgba(11, 59, 59, 0.35);
}

.dev-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.dev-head h2 {
  margin: 4px 0 0;
  font-size: 19px;
  color: var(--jade-900);
}

.dev-head p {
  margin: 2px 0 0;
}

.dev-close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  flex: none;
  background: var(--paper);
  color: var(--ink-soft);
  font-size: 20px;
  line-height: 1;
}

.dev-message {
  margin: 0 0 10px;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  background: var(--jade-100);
  color: var(--jade-800);
}

.dev-section {
  padding: 12px 0;
  border-top: 1px solid rgba(15, 76, 76, 0.1);
}

.dev-section:first-of-type {
  border-top: none;
  padding-top: 0;
}

.dev-grid,
.dev-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
}

.dev-grid .btn {
  min-height: 34px;
  padding: 4px 10px;
}

.dev-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-soft);
}

.dev-field input,
.dev-field select,
.dev-event-row select,
.dev-textarea {
  width: 100%;
  min-height: 34px;
  padding: 7px 9px;
  border: 1px solid rgba(15, 76, 76, 0.16);
  border-radius: var(--radius-sm);
  background: var(--paper);
  color: var(--ink);
  font: inherit;
  font-size: 13px;
}

.dev-checks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 10px;
  margin-top: 8px;
}

.dev-check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--ink-soft);
}

.dev-check input {
  accent-color: var(--jade-600);
}

.dev-event-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  margin-top: 8px;
}

.dev-textarea {
  margin-top: 8px;
  resize: vertical;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}

.chain-note {
  margin: 8px 0 0;
}
</style>
