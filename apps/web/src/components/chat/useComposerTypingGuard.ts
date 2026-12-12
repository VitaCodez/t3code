import { useEffect, useState, useSyncExternalStore } from "react";
import {
  COMPOSER_TYPING_IDLE_MS,
  createComposerTypingGuardState,
  updateComposerTypingGuard,
} from "./composerTypingGuard";

function sameStringArray(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function createComposerTypingGuardController(
  initialScope: string,
  initialRequestIds: readonly string[],
) {
  let scope = initialScope;
  let lastRequestIds: readonly string[] = [...initialRequestIds];
  let state = updateComposerTypingGuard(createComposerTypingGuardState(), {
    type: "requests",
    requestIds: initialRequestIds,
    now: Date.now(),
  });
  let timer: number | null = null;
  const listeners = new Set<() => void>();

  const clearIdleTimer = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const notify = () => {
    for (const listener of listeners) listener();
  };

  const rescheduleTimer = () => {
    clearIdleTimer();
    if (state.held.size === 0) return;
    timer = window.setTimeout(
      () => {
        timer = null;
        dispatch({ type: "idle" });
      },
      Math.max(0, state.lastTypedAt + COMPOSER_TYPING_IDLE_MS - Date.now()),
    );
  };

  const dispatch = (event: Parameters<typeof updateComposerTypingGuard>[1]) => {
    const previousHeld = state.held;
    state = updateComposerTypingGuard(state, event);
    rescheduleTimer();
    if (state.held !== previousHeld) {
      notify();
    }
  };

  const syncRequests = (nextScope: string, nextRequestIds: readonly string[]) => {
    if (scope === nextScope && sameStringArray(lastRequestIds, nextRequestIds)) return;
    const sameScope = scope === nextScope;
    scope = nextScope;
    lastRequestIds = [...nextRequestIds];
    const base = sameScope
      ? state
      : { ...createComposerTypingGuardState(), focused: state.focused };
    state = updateComposerTypingGuard(base, {
      type: "requests",
      requestIds: nextRequestIds,
      now: Date.now(),
    });
    rescheduleTimer();
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getHeld: () => state.held,
    syncRequests,
    onDraftChange: () => dispatch({ type: "type", now: Date.now() }),
    onFocus: () => dispatch({ type: "focus" }),
    onBlur: () => dispatch({ type: "blur" }),
    onSend: () => dispatch({ type: "send" }),
    dispose: clearIdleTimer,
  };
}

export function useComposerTypingGuard(scope: string, requestIds: readonly string[]) {
  const [controller] = useState(() => createComposerTypingGuardController(scope, requestIds));
  controller.syncRequests(scope, requestIds);
  const heldRequestIds = useSyncExternalStore(
    controller.subscribe,
    controller.getHeld,
    controller.getHeld,
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears the pending typing-guard release timer on unmount
  useEffect(() => () => controller.dispose(), [controller]);
  return {
    heldRequestIds,
    onDraftChange: controller.onDraftChange,
    onFocus: controller.onFocus,
    onBlur: controller.onBlur,
    onSend: controller.onSend,
  };
}
