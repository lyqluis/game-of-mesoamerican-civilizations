<script setup lang="ts">
import { computed, ref } from 'vue'
import { CIVILIZATION_TARGET, FAVOR_BANDS, RESOURCE_ICONS, RESOURCE_LABELS } from '@/game/constants'
import { favorBand } from '@/game/formulas'
import type { EventDefinition } from '@/game/events'
import type { EventChoiceView } from '@/game/types'

const props = defineProps<{
  event: EventDefinition
  choices: EventChoiceView[]
  turn: number
  favor: number
  civilization: number
  pendingCount?: number
}>()

defineEmits<{
  choose: [index: number]
  defer: []
}>()

const label = computed(() => props.event.label)
const costs = (choice: EventChoiceView) =>
  choice.cost ? (Object.entries(choice.cost) as [keyof typeof RESOURCE_LABELS, number][]) : []

const storyStep = ref(0)
const story = computed(() => props.event.story ?? [])
const showStory = computed(() => story.value.length > 0 && storyStep.value < story.value.length)
const currentStory = computed(
  () => story.value[Math.min(storyStep.value, story.value.length - 1)] ?? story.value[0],
)
const isLastStory = computed(() => storyStep.value >= story.value.length - 1)
const historyParagraphs = computed(() =>
  (props.event.history?.text ?? '')
    .split('\n')
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0),
)
const bandLabel = computed(() => FAVOR_BANDS[favorBand(props.favor)].label)
const remaining = computed(() => Math.max(0, CIVILIZATION_TARGET - Math.round(props.civilization)))

function advanceStory() {
  storyStep.value += 1
}
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" :aria-label="event.title">
    <div class="panel">
      <div class="head">
        <span class="kind">{{ label }}</span>
        <span class="tiny muted">
          <template v-if="pendingCount && !event.guidance">
            还有 {{ pendingCount }} 个事件 ·
          </template>
          第 {{ turn }} 回合
        </span>
      </div>
      <h2>{{ event.title }}</h2>
      <p class="desc">{{ event.description }}</p>

      <details v-if="event.history" class="history" open>
        <summary>
          <span class="history-label">历史知识</span>
          <span v-if="event.history.title" class="history-title">
            · {{ event.history.title }}
          </span>
        </summary>
        <div class="history-text">
          <p v-for="(paragraph, index) in historyParagraphs" :key="index">{{ paragraph }}</p>
        </div>
        <p v-if="event.history.caveat" class="history-caveat tiny">
          {{ event.history.caveat }}
        </p>
      </details>

      <div v-if="showStory" class="story">
        <span class="story-step tiny">序章 {{ storyStep + 1 }} / {{ story.length }}</span>
        <h3>{{ currentStory?.title }}</h3>
        <p class="tiny">{{ currentStory?.text }}</p>
        <div class="story-dots" aria-hidden="true">
          <span
            v-for="(_, index) in story"
            :key="index"
            class="dot"
            :class="{ active: index === storyStep }"
          />
        </div>
        <button class="btn btn-primary story-next" @click="advanceStory">
          {{ isLastStory ? '选择落脚点' : '继续' }}
        </button>
      </div>

      <template v-else>
        <div class="choices">
          <button
            v-for="choice in choices"
            :key="choice.index"
            class="choice"
            :class="[choice.tone ?? 'neutral', { disabled: choice.disabled }]"
            :disabled="choice.disabled"
            @click="$emit('choose', choice.index)"
          >
            <div class="choice-head">
              <strong>{{ choice.label }}</strong>
              <span v-if="choice.disabled" class="tiny reason">{{ choice.reason }}</span>
            </div>
            <span class="tiny muted choice-desc">{{ choice.description }}</span>
            <div v-if="choice.cost" class="costs">
              <span v-for="[key, amount] in costs(choice)" :key="key" class="cost tiny">
                {{ RESOURCE_ICONS[key] }} {{ RESOURCE_LABELS[key] }} {{ amount }}
              </span>
            </div>
            <span v-if="choice.resultHint" class="hint tiny">{{ choice.resultHint }}</span>
          </button>
        </div>

        <button v-if="event.canDefer" class="defer tiny" @click="$emit('defer')">稍后处理</button>
        <p v-if="event.canDefer" class="defer-note tiny">移入本回合待决，结束回合前必须处理。</p>
      </template>

      <div v-if="!event.guidance" class="reference tiny">
        <span>神恩 {{ bandLabel }}</span>
        <span>文明点 {{ Math.round(civilization) }} / {{ CIVILIZATION_TARGET }}</span>
        <span v-if="remaining > 0">距阈值还差 {{ remaining }}</span>
        <span v-else>已达到阈值</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 55;
  background: rgba(10, 35, 33, 0.52);
  display: grid;
  place-items: center;
  padding: 16px;
}

.panel {
  width: min(440px, 100%);
  max-height: 88vh;
  overflow-y: auto;
  background: var(--paper-soft);
  border-radius: 22px;
  padding: 18px;
  box-shadow: 0 24px 60px rgba(11, 59, 59, 0.3);
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.kind {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--clay-soft);
  color: var(--clay);
  font-size: 10px;
  font-weight: 700;
}

.panel h2 {
  margin: 8px 0 5px;
  font-size: 21px;
  color: var(--jade-900);
}

.desc {
  margin: 0 0 14px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-soft);
  white-space: pre-line;
}

.history {
  margin: 0 0 14px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #f7f0da, #fbf8ee);
  border: 1px solid rgba(201, 162, 39, 0.24);
}

.history summary {
  display: flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  list-style: none;
  color: var(--jade-900);
  font-size: 12px;
  font-weight: 700;
}

.history summary::-webkit-details-marker {
  display: none;
}

.history summary::before {
  content: '▸';
  color: var(--clay);
  font-size: 10px;
}

.history[open] summary::before {
  content: '▾';
}

.history-label {
  letter-spacing: 0.04em;
}

.history-title {
  color: var(--clay);
  font-weight: 600;
}

.history-text {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-soft);
}

.history-text p {
  margin: 0;
}

.history-text p + p {
  margin-top: 4px;
}

.history-caveat {
  margin: 6px 0 0;
  padding-top: 6px;
  border-top: 1px dashed rgba(201, 162, 39, 0.24);
  color: var(--ink-soft);
  opacity: 0.8;
  line-height: 1.55;
  white-space: pre-line;
}

.story {
  padding: 13px 14px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, var(--jade-100), #f6f0df);
  border: 1px solid rgba(15, 76, 76, 0.1);
}

.story-step {
  color: var(--clay);
  font-weight: 700;
  letter-spacing: 0.06em;
}

.story h3 {
  margin: 5px 0 4px;
  font-size: 16px;
  color: var(--jade-900);
}

.story p {
  margin: 0;
  line-height: 1.7;
  color: var(--ink-soft);
}

.story-dots {
  display: flex;
  gap: 5px;
  margin: 11px 0;
}

.dot {
  width: 18px;
  height: 4px;
  border-radius: 999px;
  background: rgba(15, 76, 76, 0.16);
}

.dot.active {
  background: var(--clay);
}

.story-next {
  width: 100%;
}

.reference {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 12px;
  padding-top: 9px;
  border-top: 1px dashed rgba(15, 76, 76, 0.12);
  color: var(--ink-soft);
}

.choices {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.choice {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 11px 12px;
  border-radius: var(--radius-md);
  background: var(--jade-100);
  border: 1px solid transparent;
  text-align: left;
}

.choice.primary {
  background: #e4f1e9;
  border-color: rgba(47, 146, 126, 0.18);
}

.choice.danger {
  background: #fbebe7;
  border-color: rgba(180, 72, 60, 0.15);
}

.choice.disabled {
  opacity: 0.52;
}

.choice-desc {
  white-space: pre-line;
}

.choice-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.choice-head strong {
  font-size: 13px;
  color: var(--jade-900);
}

.reason {
  color: var(--danger);
  font-weight: 700;
}

.costs {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 2px;
}

.cost {
  padding: 1px 7px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid rgba(15, 76, 76, 0.1);
  color: var(--jade-800);
  font-weight: 600;
}

.hint {
  color: var(--clay);
  font-weight: 600;
}

.defer {
  width: 100%;
  margin-top: 12px;
  padding: 9px;
  border-radius: 999px;
  color: var(--ink-soft);
  background: var(--paper);
  font-weight: 600;
}

.defer-note {
  margin: 6px 0 0;
  color: var(--ink-soft);
  text-align: center;
}
</style>
