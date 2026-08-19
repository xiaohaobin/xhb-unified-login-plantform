import { onUnmounted, watch, type Ref } from 'vue'

export function useInfiniteScroll(
  sentinel: Ref<HTMLElement | null>,
  onHitBottom: () => void,
  enabled: () => boolean,
) {
  let observer: IntersectionObserver | null = null

  function bind() {
    unbind()
    const el = sentinel.value
    if (!el) return
    observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting)
        if (hit && enabled()) onHitBottom()
      },
      { root: null, rootMargin: '120px', threshold: 0 },
    )
    observer.observe(el)
  }

  function unbind() {
    observer?.disconnect()
    observer = null
  }

  watch(() => sentinel.value, bind, { immediate: true })
  onUnmounted(unbind)
}
