// src/lib/useQuizLockdown.ts
// Browsers CANNOT block Alt+Tab or minimizing (that's the OS). Instead we:
//  - force real fullscreen (+ Keyboard Lock so Esc needs a long press in Chromium)
//  - detect every exit/blur/tab-switch and give a STRIKE
//  - auto-fail the attempt when strikes run out
//  - block copy/paste, right-click, dev-tools & refresh shortcuts
import { useCallback, useEffect, useRef, useState } from 'react';

interface Options {
  active: boolean;
  maxStrikes: number;
  onStrikeOut: (reason: string) => void;
}

export const fullscreenSupported = () =>
  typeof document !== 'undefined' && !!document.documentElement.requestFullscreen && document.fullscreenEnabled;

export function useQuizLockdown({ active, maxStrikes, onStrikeOut }: Options) {
  const [strikes, setStrikes] = useState(0);
  const [needsReturn, setNeedsReturn] = useState(false);
  const [lastReason, setLastReason] = useState('');
  const strikesRef = useRef(0);
  const lastHitRef = useRef(0);
  const strikeOutRef = useRef(onStrikeOut);
  strikeOutRef.current = onStrikeOut;

  const enterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      }
      // Chromium only: makes Esc require a press-and-hold to exit
      await (navigator as any).keyboard?.lock?.(['Escape']);
      setNeedsReturn(false);
      return true;
    } catch {
      return false;
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    try {
      (navigator as any).keyboard?.unlock?.();
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch {
      /* ignore */
    }
  }, []);

  const resetStrikes = useCallback(() => {
    strikesRef.current = 0;
    setStrikes(0);
    setNeedsReturn(false);
    setLastReason('');
  }, []);

  useEffect(() => {
    if (!active) return;

    // One Alt+Tab fires blur + visibilitychange + fullscreenchange at once.
    // Debounce so it counts as a single strike.
    const violation = (reason: string) => {
      const now = Date.now();
      if (now - lastHitRef.current < 1500) return;
      lastHitRef.current = now;

      strikesRef.current += 1;
      setStrikes(strikesRef.current);
      setLastReason(reason);
      setNeedsReturn(true);

      if (strikesRef.current >= maxStrikes) strikeOutRef.current(reason);
    };

    const onVisibility = () => document.hidden && violation('You switched tabs or windows.');
    const onBlur = () => violation('You left the quiz window (Alt+Tab / minimize / clicked away).');
    const onFullscreen = () => {
      if (!document.fullscreenElement) violation('You exited fullscreen.');
    };

    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      const block =
        k === 'f11' || k === 'f12' || k === 'f5' || k === 'printscreen' ||
        (ctrl && ['r', 'u', 'p', 's', 'c', 'v', 'x', 'a', 'f', 'l', 't', 'n'].includes(k)) ||
        (ctrl && e.shiftKey && ['i', 'j', 'c', 'n'].includes(k));
      if (block) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const stop = (e: Event) => e.preventDefault();
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('contextmenu', stop);
    document.addEventListener('copy', stop);
    document.addEventListener('cut', stop);
    document.addEventListener('paste', stop);
    document.addEventListener('dragstart', stop);
    window.addEventListener('beforeunload', beforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('contextmenu', stop);
      document.removeEventListener('copy', stop);
      document.removeEventListener('cut', stop);
      document.removeEventListener('paste', stop);
      document.removeEventListener('dragstart', stop);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [active, maxStrikes]);

  return { strikes, needsReturn, lastReason, enterFullscreen, exitFullscreen, resetStrikes };
}