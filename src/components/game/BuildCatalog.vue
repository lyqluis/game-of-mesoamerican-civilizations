<script setup lang="ts">
import { computed } from 'vue'
import {
  BUILDINGS,
  BUILD_ORDER,
  SAN_LORENZO_PROJECT,
  SAN_LORENZO_STAGE_IDS,
  costsForLevel,
  isSanLorenzoCoreBuilt,
  sanLorenzoStagesBuilt,
} from '@/game/buildings'
import { RESOURCE_ICONS, RESOURCE_LABELS } from '@/game/constants'
import type { BuildId, PotteryUse, ResourceKey, Resources } from '@/game/types'

const props = defineProps<{
  buildings: Record<BuildId, number>
  resources: Resources
  potteryUse: PotteryUse | null
  queue: { id: BuildId }[]
  disabled: boolean
  showKiln: boolean
  monumentMaterialsDiscount?: number
  monumentToolsDiscount?: number
  check: (id: BuildId) => { ok: boolean; reason: string }
}>()

const emit = defineEmits<{ start: [id: BuildId] }>()

const sanLorenzoStageIds = new Set<BuildId>(SAN_LORENZO_STAGE_IDS)

function catalogItem(id: BuildId) {
  const def = BUILDINGS[id]
  const level = props.buildings[id] ?? 0
  return {
    id,
    def,
    level,
    repeatable: def.repeatable === true,
    maxed: def.repeatable ? false : level >= (def.maxLevel ?? 1),
    queued: props.queue.some((order) => order.id === id),
    check: props.check(id),
    costs: Object.entries(
      costsForLevel(def, level, props.potteryUse, {
        monumentMaterialsDiscount: props.monumentMaterialsDiscount ?? 0,
        monumentToolsDiscount: props.monumentToolsDiscount ?? 0,
      }),
    ) as [ResourceKey, number][],
  }
}

type CatalogItem = ReturnType<typeof catalogItem>
type CatalogEntry =
  | { kind: 'item'; key: BuildId; item: CatalogItem }
  | { kind: 'project'; key: 'sanLorenzoProject' }

const entries = computed<CatalogEntry[]>(() => {
  const result: CatalogEntry[] = []
  let projectAdded = false

  for (const id of BUILD_ORDER) {
    if (sanLorenzoStageIds.has(id)) {
      if (!projectAdded) {
        result.push({ kind: 'project', key: 'sanLorenzoProject' })
        projectAdded = true
      }
      continue
    }
    if (BUILDINGS[id].hidden && id !== 'kiln') continue
    if (id === 'kiln' && !props.showKiln) continue
    result.push({ kind: 'item', key: id, item: catalogItem(id) })
  }

  return result
})

const projectBuilt = computed(() => sanLorenzoStagesBuilt(props.buildings))
const altarActive = computed(() => isSanLorenzoCoreBuilt(props.buildings))
const projectStages = computed(() => SAN_LORENZO_STAGE_IDS.map(catalogItem))

function stageLabel(stage: CatalogItem): string {
  if (stage.maxed) return '已完成'
  if (stage.check.ok) return '建造'
  return stage.check.reason
}

function costTone(key: ResourceKey, amount: number): string {
  return props.resources[key] < amount ? 'lack' : ''
}
</script>

<template>
  <section class="catalog card">
    <div class="section-title">
      <span>可建造项目</span>
      <small>点击「建造」占用队列，可随时取消</small>
    </div>

    <div class="list">
      <template v-for="entry in entries" :key="entry.key">
        <article v-if="entry.kind === 'project'" class="item project">
          <div class="top">
            <span class="icon" aria-hidden="true">{{ SAN_LORENZO_PROJECT.icon }}</span>
            <div class="title">
              <strong>{{ SAN_LORENZO_PROJECT.name }}</strong>
              <span class="tiny muted">
                {{ projectBuilt }} / {{ SAN_LORENZO_PROJECT.stageIds.length }} ·
                {{ altarActive ? '祭坛 I 已生效' : '祭坛 I 未生效' }}
              </span>
            </div>
            <span class="pill gold"
              >{{ projectBuilt }}/{{ SAN_LORENZO_PROJECT.stageIds.length }}</span
            >
          </div>
          <p v-if="projectBuilt === SAN_LORENZO_PROJECT.stageIds.length" class="desc tiny muted">
            四段完成，选择巨像路线后节点 3 结算；祭坛 I 已在第三段生效。
          </p>
          <p v-else-if="altarActive" class="desc tiny muted">
            第三段完成，祭坛 I 已生效；继续营建巨石头像。
          </p>

          <div class="stages">
            <article
              v-for="(stage, index) in projectStages"
              :key="stage.id"
              class="stage"
              :class="{ done: stage.maxed, locked: !stage.maxed && !stage.check.ok }"
            >
              <div class="top">
                <span class="stage-index" aria-hidden="true">{{ index + 1 }}</span>
                <span class="icon" aria-hidden="true">{{ stage.def.icon }}</span>
                <div class="title">
                  <strong>{{ stage.def.name }}</strong>
                  <span class="tiny muted">{{ stage.def.effect }}</span>
                </div>
                <span v-if="stage.maxed" class="pill">已完成</span>
                <span v-else-if="stage.queued" class="pill gold">已排程</span>
                <span v-else class="pill gold">未建造</span>
              </div>
              <p class="desc tiny muted">{{ stage.def.description }}</p>
              <div class="bottom">
                <div class="costs">
                  <span
                    v-for="[key, amount] in stage.costs"
                    :key="key"
                    class="cost tiny"
                    :class="costTone(key, amount)"
                  >
                    {{ RESOURCE_ICONS[key] }}{{ RESOURCE_LABELS[key] }} {{ amount }}
                  </span>
                  <span class="cost tiny muted">⏱ 进度 {{ stage.def.progress }}</span>
                  <span class="cost tiny muted">▦ {{ stage.def.slots }} 格</span>
                </div>
                <button
                  class="btn btn-primary btn-small"
                  :disabled="disabled || stage.maxed || !stage.check.ok"
                  :title="stage.check.reason"
                  @click="emit('start', stage.id)"
                >
                  {{ stageLabel(stage) }}
                </button>
              </div>
            </article>
          </div>
        </article>

        <article v-else class="item" :class="{ locked: !entry.item.check.ok && !entry.item.maxed }">
          <div class="top">
            <span class="icon" aria-hidden="true">{{ entry.item.def.icon }}</span>
            <div class="title">
              <strong>{{ entry.item.def.name }}</strong>
              <span class="tiny muted">{{ entry.item.def.effect }}</span>
            </div>
            <span v-if="entry.item.maxed" class="pill">已建满</span>
            <span v-else-if="entry.item.repeatable" class="pill gold"
              >已建 {{ entry.item.level }}</span
            >
            <span v-else class="pill gold"
              >{{ entry.item.level }}/{{ entry.item.def.maxLevel ?? 1 }}</span
            >
          </div>
          <p class="desc tiny muted">{{ entry.item.def.description }}</p>
          <div class="bottom">
            <div class="costs">
              <span
                v-for="[key, amount] in entry.item.costs"
                :key="key"
                class="cost tiny"
                :class="costTone(key, amount)"
              >
                {{ RESOURCE_ICONS[key] }}{{ RESOURCE_LABELS[key] }} {{ amount }}
              </span>
              <span class="cost tiny muted">⏱ 进度 {{ entry.item.def.progress }}</span>
              <span class="cost tiny muted">▦ {{ entry.item.def.slots }} 格</span>
            </div>
            <button
              class="btn btn-primary btn-small"
              :disabled="disabled || entry.item.maxed || !entry.item.check.ok"
              :title="entry.item.check.reason"
              @click="emit('start', entry.item.id)"
            >
              {{
                entry.item.maxed
                  ? '已建满'
                  : entry.item.check.ok
                    ? entry.item.repeatable && entry.item.level > 0
                      ? '继续建造'
                      : '建造'
                    : entry.item.check.reason
              }}
            </button>
          </div>
        </article>
      </template>
    </div>
  </section>
</template>

<style scoped>
.catalog {
  padding: 14px 16px 16px;
}

.item.project {
  background: var(--paper-soft);
  border-color: rgba(15, 76, 76, 0.2);
}

.stages {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed rgba(15, 76, 76, 0.14);
}

.stage {
  padding: 9px 10px;
  border-radius: var(--radius-sm);
  background: var(--paper);
  border: 1px solid rgba(15, 76, 76, 0.06);
}

.stage.done {
  border-color: rgba(15, 76, 76, 0.16);
}

.stage.locked {
  opacity: 0.72;
}

.stage .icon {
  font-size: 18px;
}

.stage-index {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--jade-100);
  color: var(--jade-700);
  font-size: 10px;
  font-weight: 700;
}

.stage.done .stage-index {
  background: var(--jade-600);
  color: #fff;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}

.item {
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: var(--paper);
  border: 1px solid rgba(15, 76, 76, 0.08);
}

.item.locked {
  opacity: 0.72;
}

.top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon {
  font-size: 22px;
  line-height: 1;
}

.title {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.title strong {
  font-size: 13px;
  color: var(--jade-900);
}

.desc {
  margin: 6px 0 8px;
}

.bottom {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.costs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  flex: 1;
}

.cost {
  white-space: nowrap;
  color: var(--ink-soft);
}

.cost.lack {
  color: var(--danger);
  font-weight: 700;
}
</style>
