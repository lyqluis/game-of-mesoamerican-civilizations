<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { favorKindLabel } from '@/game/events'
import type { TurnReport } from '@/game/types'
import { useTypewriterQueue } from '@/composables/useTypewriterQueue'
import { buildTurnReportLines, type ReportLine } from './turnReportLines'

const props = defineProps<{ report: TurnReport }>()
const emit = defineEmits<{ close: [] }>()

const lines = computed(() => buildTurnReportLines(props.report))
const typingTexts = computed(() => lines.value.map((line) => line.text))
const { activeIndex, typedText, done, completeCurrent, skipAll } = useTypewriterQueue(typingTexts, {
  charDelay: 22,
  lineDelay: 80,
})

const visibleLines = computed(() => {
  const end = done.value ? lines.value.length : Math.min(activeIndex.value + 1, lines.value.length)
  return lines.value.slice(0, end).map((line, index) => ({ line, index }))
})

const announced = computed(() => {
  if (!lines.value.length) return ''
  const index = done.value ? lines.value.length - 1 : activeIndex.value - 1
  const line = index >= 0 ? lines.value[index] : undefined
  if (!line) return ''
  return line.kind === 'row' ? `${line.label ?? ''} ${line.text}`.trim() : line.text
})

const scrollEl = useTemplateRef<HTMLElement>('scroll')

watch(
  activeIndex,
  async (index) => {
    if (index < 0) return
    await nextTick()
    const el = scrollEl.value
    if (!el) return
    const active = el.querySelector<HTMLElement>('.is-active')
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' })
      return
    }
    el.scrollTop = el.scrollHeight
  },
  { flush: 'post' },
)

function textFor(line: ReportLine, index: number): string {
  return done.value || index < activeIndex.value ? line.text : typedText.value
}

function isActive(index: number): boolean {
  return !done.value && index === activeIndex.value
}

function toneClass(line: ReportLine): string | undefined {
  return line.tone ? `tone-${line.tone}` : undefined
}
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" aria-label="回合结算">
    <div class="sheet">
      <div class="grab" aria-hidden="true" />
      <header class="head">
        <div class="head-title">
          <span class="tiny muted">第 {{ report.turn }} 回合</span>
          <h2>回合结算</h2>
        </div>
        <div class="head-actions">
          <span v-if="report.favorEvent" class="pill" :class="`favor-${report.favorEvent.kind}`">
            {{ favorKindLabel(report.favorEvent.kind) }} · {{ report.favorEvent.title }}
          </span>
          <span v-else class="pill">平稳度过</span>
          <button v-if="!done" class="btn btn-ghost btn-small skip" type="button" @click="skipAll">
            全部显示
          </button>
        </div>
      </header>

      <div ref="scroll" class="scroll" @click="completeCurrent">
        <template v-for="entry in visibleLines" :key="entry.line.id">
          <h3
            v-if="entry.line.kind === 'section'"
            class="report-section"
            :class="{
              'is-active': isActive(entry.index),
              'with-divider': entry.index > 0,
            }"
          >
            {{ textFor(entry.line, entry.index) }}
            <span v-if="isActive(entry.index)" class="caret" aria-hidden="true" />
          </h3>
          <div
            v-else-if="entry.line.kind === 'row'"
            class="line"
            :class="{ 'is-active': isActive(entry.index) }"
          >
            <span class="line-label">{{ entry.line.label }}</span>
            <span
              class="values"
              :class="[toneClass(entry.line), { 'is-typing': isActive(entry.index) }]"
              :data-text="entry.line.text"
            >
              <span class="value-typed">
                {{ textFor(entry.line, entry.index) }}
                <span v-if="isActive(entry.index)" class="caret" aria-hidden="true" />
              </span>
            </span>
          </div>
          <p
            v-else-if="entry.line.kind === 'alert'"
            class="alert tiny"
            :class="{ 'is-active': isActive(entry.index) }"
          >
            {{ textFor(entry.line, entry.index) }}
            <span v-if="isActive(entry.index)" class="caret" aria-hidden="true" />
          </p>
          <p v-else class="note tiny muted" :class="{ 'is-active': isActive(entry.index) }">
            {{ textFor(entry.line, entry.index) }}
            <span v-if="isActive(entry.index)" class="caret" aria-hidden="true" />
          </p>
        </template>
      </div>

      <div class="footer">
        <p v-if="!done" class="tap-hint tiny muted">点击正文可补全当前行</p>
        <button class="btn btn-primary confirm" :disabled="!done" @click="emit('close')">
          {{ done ? (report.eraEnded ? '查看时代结算' : '进入下一回合') : '结算展示中…' }}
        </button>
      </div>

      <div class="sr-only" aria-live="polite" aria-atomic="true">{{ announced }}</div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(10, 35, 33, 0.45);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.sheet {
  width: min(480px, 100%);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: var(--paper-soft);
  border-radius: 22px 22px 0 0;
  padding: 8px 16px calc(14px + env(safe-area-inset-bottom));
  animation: rise 0.22s ease;
}

@keyframes rise {
  from {
    transform: translateY(24px);
    opacity: 0.6;
  }
}

.grab {
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: rgba(15, 76, 76, 0.2);
  margin: 0 auto 8px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(15, 76, 76, 0.1);
}

.head-title {
  flex: none;
}

.head h2 {
  margin: 0;
  font-size: 18px;
  color: var(--jade-900);
}

.head-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}

.skip {
  color: var(--jade-700);
}

.scroll {
  overflow-y: auto;
  padding: 8px 0;
  cursor: pointer;
}

.report-section {
  margin: 10px 0 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.07em;
  color: var(--ink-soft);
  text-transform: uppercase;
}

.report-section:first-child {
  margin-top: 0;
}

.report-section.with-divider {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid rgba(15, 76, 76, 0.12);
}

.line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 3px 0;
  font-size: 12px;
}

.line-label {
  color: var(--ink);
}

.values {
  position: relative;
  display: inline-block;
  max-width: 62%;
  text-align: right;
  vertical-align: top;
}

.values::before {
  content: attr(data-text);
  visibility: hidden;
}

.value-typed {
  position: absolute;
  inset: 0;
  text-align: right;
}

.values.is-typing .value-typed {
  text-align: left;
}

.tone-up {
  color: var(--jade-600);
}

.tone-down {
  color: var(--danger);
}

.tone-muted {
  color: var(--ink-soft);
}

.alert {
  margin: 4px 0 0;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  background: #f6dedb;
  color: var(--danger);
}

.note {
  margin: 2px 0;
}

.caret {
  display: inline-block;
  width: 1px;
  height: 1.1em;
  margin-left: 1px;
  vertical-align: -0.15em;
  background: currentColor;
  animation: blink 0.8s steps(1) infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

.footer {
  margin-top: 10px;
}

.tap-hint {
  margin: 0 0 6px;
  text-align: center;
}

.confirm {
  width: 100%;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (prefers-reduced-motion: reduce) {
  .sheet {
    animation: none;
  }

  .caret {
    animation: none;
  }
}
</style>
