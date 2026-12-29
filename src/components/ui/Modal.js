import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { impactFeedback } from "@/lib/native/feedback";

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

// Drag-to-dismiss: a sheet leaves when pulled past 30% of its height (min 96px)
// or flicked down. `sm+` is a centered dialog and never drags.
const DRAG_DISMISS_MIN = 96;
const DRAG_DISMISS_RATIO = 0.3;
const FLICK_VELOCITY = 0.5; // px per ms
const FLICK_MIN_TRAVEL = 40;
// Mirrors --motion-sheet-duration; the sheet stays mounted this long while it
// springs out, so every close path (including a sheet's own Cancel button)
// gets an exit instead of an instant unmount.
const SHEET_EXIT_MS = 420;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function isDesktopLayout() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(min-width: 640px)").matches
  );
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  className,
  maxWidth = "max-w-md",
  role = "dialog",
}) {
  const modalRef = useRef(null);
  const previousActiveElement = useRef(null);
  const reactId = useId();
  const titleId = `modal-title-${reactId}`;
  // SSR-safe mount gate for the portal: server snapshot false, client snapshot true
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // Drag-to-dismiss state (mobile bottom sheet).
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef(null);
  const dragYRef = useRef(0);

  // Presence: stay mounted for the exit animation after `isOpen` flips false.
  // Opening adjusts state during render (the documented prop-mirror pattern),
  // so a reopen never shows a stale closing frame.
  const [rendered, setRendered] = useState(isOpen);
  if (isOpen && !rendered) setRendered(true);
  const closing = rendered && !isOpen;
  const exitMs = prefersReducedMotion() ? 0 : SHEET_EXIT_MS;

  useEffect(() => {
    if (isOpen || !rendered) return undefined;
    const id = setTimeout(() => setRendered(false), exitMs);
    return () => clearTimeout(id);
  }, [isOpen, rendered, exitMs]);

  // Every in-app close path resets the drag offset, so a reopened sheet never
  // starts displaced (no setState-in-effect reset needed).
  const requestClose = useCallback(() => {
    if (closing) return;
    impactFeedback();
    dragRef.current = null;
    dragYRef.current = 0;
    setDragY(0);
    setDragging(false);
    onClose();
  }, [closing, onClose]);

  // Scroll lock lasts until the exit animation has finished unmounting.
  useEffect(() => {
    if (rendered) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = prev; };
    }
  }, [rendered]);

  // Save focus on open, restore on close
  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement;
      const raf = requestAnimationFrame(() => {
        if (modalRef.current) {
          const focusable = modalRef.current.querySelectorAll(FOCUSABLE);
          if (focusable.length > 0) {
            focusable[0].focus();
          } else {
            modalRef.current.focus();
          }
        }
      });
      return () => cancelAnimationFrame(raf);
    }

    if (previousActiveElement.current && typeof previousActiveElement.current.focus === "function") {
      previousActiveElement.current.focus();
      previousActiveElement.current = null;
    }
  }, [isOpen]);

  // Focus trap (Tab/Shift+Tab)
  useEffect(() => {
    if (!isOpen) return;

    const handleTabKey = (e) => {
      if (e.key !== "Tab" || !modalRef.current) return;

      const focusable = modalRef.current.querySelectorAll(FOCUSABLE);
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleTabKey);
    return () => document.removeEventListener("keydown", handleTabKey);
  }, [isOpen]);

  // Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, requestClose]);

  // Hardware back / gesture: close this modal instead of navigating while
  // it is open. BackButtonHandler pops the top entry first, so the most
  // recently opened dialog closes before any page-level back fires.
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return undefined;
    const stack = (window.__backEscapeStack = window.__backEscapeStack || []);
    const entry = { close: onClose };
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [isOpen, onClose]);

  const onDragStart = (event) => {
    if (isDesktopLayout()) return;
    if (event.button !== undefined && event.button !== 0) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startT: now,
      lastY: event.clientY,
      lastT: now,
      velocity: 0,
    };
    dragYRef.current = 0;
    setDragY(0);
    setDragging(true);
    event.preventDefault?.();
  };

  // Window listeners keep the drag alive when the finger leaves the handle.
  useEffect(() => {
    if (!dragging) return undefined;

    const move = (event) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dy = Math.max(0, event.clientY - drag.startY);
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const dt = now - drag.lastT;
      // A flick only counts on a real gesture: ignore sub-frame samples
      // (0ms deltas) and drags shorter than a tap.
      if (now - drag.startT > 50 && dt > 0) {
        drag.velocity = (event.clientY - drag.lastY) / dt;
      }
      drag.lastY = event.clientY;
      drag.lastT = now;
      dragYRef.current = dy;
      setDragY(dy);
    };

    const finish = () => {
      const drag = dragRef.current;
      const travelled = dragYRef.current;
      dragRef.current = null;
      dragYRef.current = 0;
      setDragging(false);
      setDragY(0);

      const height = modalRef.current?.getBoundingClientRect().height ?? 0;
      const threshold = Math.max(DRAG_DISMISS_MIN, height * DRAG_DISMISS_RATIO);
      const flicked =
        (drag?.velocity ?? 0) > FLICK_VELOCITY && travelled > FLICK_MIN_TRAVEL;
      if (travelled > threshold || flicked) requestClose();
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, [dragging, requestClose]);

  if (!rendered) return null;

  const canPortal =
    mounted && typeof window !== "undefined" && typeof document !== "undefined";

  const modalContent = (
    <>
      {/* Backdrop — z-10040: above ALL page chrome (map chips z-400,
          NotificationBell z-500, ChatWidget z-900) so nothing bleeds
          through the dimmed overlay. No floating chrome exists (D9.3). */}
      <div
        onClick={requestClose}
        data-testid="modal-scrim"
        data-closing={closing ? "true" : "false"}
        className={cn(
          "fixed inset-0 z-[10040] animate-[backdrop-in_0.2s_ease] bg-[var(--glass-overlay-scrim)]",
          closing && "pointer-events-none opacity-0 transition-opacity duration-[var(--motion-fade-duration)]"
        )}
        aria-hidden="true"
      />

      {/* Modal Container — portals above the BottomNav (z-40) and every
          fixed page widget. Safe-centering: items-start + my-auto
          centers the dialog when it fits, and when the Android keyboard
          shrinks the viewport the container scrolls — nothing is ever
          pushed below the screen or clipped unreachable. */}
      {/* Mobile: bottom sheet pinned to the safe area. sm+: centered modal. */}
      <div className="fixed inset-0 z-[10041] flex items-end sm:items-start justify-center p-0 sm:p-4 sm:px-6 overflow-y-auto w-full h-full pointer-events-none">
        <div
          ref={modalRef}
          role={role}
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          data-dragging={dragging ? "true" : "false"}
          data-closing={closing ? "true" : "false"}
          aria-hidden={closing || undefined}
          style={{ transform: closing ? "translateY(100%)" : `translateY(${dragY}px)` }}
          className={cn(
            "sheet-spring relative w-full pointer-events-auto animate-[modal-in_var(--motion-sheet-duration)_var(--motion-spring)] motion-reduce:animate-none",
            closing && "pointer-events-none",
            "rounded-t-2xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]",
            "p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:my-auto",
            maxWidth,
            className
          )}
        >
          {/* Mobile grab handle — hold and pull down to dismiss. */}
          <div
            onPointerDown={onDragStart}
            data-testid="sheet-drag-handle"
            aria-hidden="true"
            className="mx-auto -mt-2 mb-2 flex h-7 w-full touch-none cursor-grab items-center justify-center active:cursor-grabbing sm:hidden"
          >
            <span className="h-1.5 w-10 rounded-full bg-[var(--border)]" />
          </div>
          <div className="flex items-center justify-between gap-3 mb-5">
            <h2
              id={titleId}
              className="text-lg font-semibold tracking-tight text-[var(--foreground)]"
            >
              {title}
            </h2>
            <button
              onClick={requestClose}
              aria-label="Close modal"
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]"
            >
              <X size={20} />
            </button>
          </div>

           {/* Content — flex-basis cap instead of a dvh calc so the inner
               area shrinks with the container instead of overflowing it */}
           <div className="max-h-[70dvh] sm:max-h-[60dvh] overflow-y-auto pr-1 custom-scrollbar">
            {children}
           </div>
        </div>
      </div>
    </>
  );

  if (canPortal) {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
}
