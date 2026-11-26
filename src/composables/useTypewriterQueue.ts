import { computed, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

export interface TypewriterQueueOptions {
  charDelay?: number
  lineDelay?: number
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function useTypewriterQueue(
  texts: MaybeRefOrGetter<readonly string[]>,
  options: TypewriterQueueOptions = {},
) {
  const charDelay = options.charDelay ?? 22
  const lineDelay = options.lineDelay ?? 80
  const items = computed(() => toValue(texts))
  const index = shallowRef(0)
  const typedText = shallowRef('')
  const done = shallowRef(false)
  let timer: ReturnType<typeof setTimeout> | null = null
  let charIndex = 0

  function clearTimer() {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
  }

  function currentText(): string {
    return items.value[index.value] ?? ''
  }

  function finishLine() {
    clearTimer()
    typedText.value = currentText()
    if (index.value >= items.value.length - 1) {
      done.value = true
      return
    }
    timer = setTimeout(advance, lineDelay)
  }

  function advance() {
    timer = null
    if (done.value) return
    if (index.value >= items.value.length - 1) {
      done.value = true
      return
    }
    index.value += 1
    charIndex = 0
    typedText.value = ''
    tick()
  }

  function tick() {
    timer = null
    if (done.value) return
    const text = currentText()
    if (charIndex >= text.length) {
      finishLine()
      return
    }
    charIndex += 1
    typedText.value = text.slice(0, charIndex)
    timer = setTimeout(tick, charDelay)
  }

  function skipAll() {
    clearTimer()
    if (!items.value.length) {
      index.value = 0
      typedText.value = ''
      done.value = true
      return
    }
    index.value = items.value.length - 1
    typedText.value = items.value[index.value] ?? ''
    done.value = true
  }

  function reset() {
    clearTimer()
    index.value = 0
    charIndex = 0
    typedText.value = ''
    done.value = false
    if (!items.value.length || prefersReducedMotion()) {
      skipAll()
      return
    }
    tick()
  }

  function completeCurrent() {
    if (done.value) return
    clearTimer()
    const full = currentText()
    if (typedText.value !== full) {
      typedText.value = full
      finishLine()
      return
    }
    advance()
  }

  watch(items, reset, { immediate: true })
  onScopeDispose(clearTimer)

  return {
    activeIndex: computed(() => (done.value || !items.value.length ? -1 : index.value)),
    typedText,
    done,
    completeCurrent,
    skipAll,
  }
}
