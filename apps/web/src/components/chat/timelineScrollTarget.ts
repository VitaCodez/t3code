export function isHorizontalWheel(
  deltaY: number,
  wheel?: Pick<WheelEvent, "deltaX" | "shiftKey">,
): boolean {
  // Shift-wheel scrolls sideways; trackpads can add vertical noise to a horizontal swipe.
  return Boolean(wheel?.shiftKey || Math.abs(wheel?.deltaX ?? 0) > Math.abs(deltaY));
}

// Cache positive ancestor walks briefly during wheel bursts so 120-240Hz scrolling
// does not call getComputedStyle up 15+ DOM ancestors on every wheel tick.
const WHEEL_TARGET_CACHE_TTL_MS = 100;
let cachedWheelTarget: Element | null = null;
let cachedWheelTimeline: HTMLElement | null = null;
let cachedWheelExpiresAt = 0;

export function isTimelineScrollTarget(
  target: EventTarget | null,
  timeline: HTMLElement,
  deltaY: number,
  wheel?: Pick<WheelEvent, "deltaX" | "shiftKey">,
): boolean {
  if (!(target instanceof Element) || !timeline.contains(target) || deltaY === 0) return false;
  if (isHorizontalWheel(deltaY, wheel)) return false;

  const now = performance.now();
  if (
    target === cachedWheelTarget &&
    timeline === cachedWheelTimeline &&
    now < cachedWheelExpiresAt
  ) {
    return true;
  }

  let sawScrollableAncestor = false;
  for (
    let element: Element | null = target;
    element && element !== timeline;
    element = element.parentElement
  ) {
    const style = getComputedStyle(element);
    if (style.overflowY !== "auto" && style.overflowY !== "scroll") continue;
    sawScrollableAncestor = true;

    const canScroll =
      deltaY < 0
        ? element.scrollTop > 0
        : element.scrollTop < element.scrollHeight - element.clientHeight;
    if (
      canScroll ||
      style.overscrollBehaviorY === "contain" ||
      style.overscrollBehaviorY === "none"
    ) {
      return false;
    }
  }
  // Only cache when no ancestor is scrollable in either direction so edge chaining stays exact.
  if (!sawScrollableAncestor) {
    cachedWheelTarget = target;
    cachedWheelTimeline = timeline;
    cachedWheelExpiresAt = now + WHEEL_TARGET_CACHE_TTL_MS;
  }
  return true;
}

// Sandboxed iframe gestures are invisible to the parent; only their chained scroll arrives.
export function createUpwardScrollDetector(initial: { top: number; height: number }) {
  let baseline = initial;
  return (next: { top: number; height: number; programmatic?: boolean }) => {
    if (next.programmatic || next.height < baseline.height || next.top > baseline.top) {
      baseline = next;
      return false;
    }
    if (next.top < baseline.top - 1) {
      baseline = next;
      return true;
    }
    // A slow scroll can move under a pixel per event; let those moves add up.
    baseline = { top: baseline.top, height: next.height };
    return false;
  };
}
