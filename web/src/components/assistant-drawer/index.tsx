import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AssistantPanel } from "@/components/assistant-panel";
import { useI18n } from "@/i18n";

const AUTO_OPEN_KEY = "minudencia.assistant.auto-opened";

export function AssistantDrawer({ mode, month }: { mode: "investor" | "advisor"; month: string }) {
  const { pick } = useI18n();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const manualOpen = useRef(false);
  const shouldFocusTrigger = useRef(false);
  const closedByUser = useRef(false);
  const panelId = `assistant-drawer-${mode}`;
  const label = pick("Pergunte ao extrato", "Ask the statement");

  const close = () => {
    closedByUser.current = true;
    shouldFocusTrigger.current = true;
    setOpen(false);
  };

  const openFromTrigger = () => {
    manualOpen.current = true;
    closedByUser.current = false;
    setOpen(true);
  };

  useEffect(() => {
    if (mode !== "investor" || typeof window === "undefined") return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    try {
      if (window.sessionStorage.getItem(AUTO_OPEN_KEY) === "1") return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      if (closedByUser.current) return;
      try {
        window.sessionStorage.setItem(AUTO_OPEN_KEY, "1");
      } catch {
        // Storage restrictions should not block the demo.
      }
      setOpen(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open || !shouldFocusTrigger.current) return;
    shouldFocusTrigger.current = false;
    triggerRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || !manualOpen.current) return;
    manualOpen.current = false;
    const frame = requestAnimationFrame(() => {
      document.getElementById(`assistant-input-${mode}`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, mode]);

  useEffect(() => {
    document.body.classList.add("has-assistant");
    return () => document.body.classList.remove("has-assistant");
  }, []);

  return createPortal(
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`assistant-fab${open ? " is-hidden" : ""}`}
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        aria-hidden={open || undefined}
        tabIndex={open ? -1 : 0}
        onClick={openFromTrigger}
      >
        <img src="/assets/lina/lina-rosto.png" alt="" aria-hidden="true" width="40" height="40" />
        <span>{label}</span>
        <span className="assistant-fab-dot" aria-hidden="true" />
      </button>
      {open && <div className="assistant-backdrop" aria-hidden="true" onClick={close} />}
      <div
        className={`assistant-drawer${open ? " is-open" : ""}`}
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-label={pick("Assistente do extrato", "Statement assistant")}
      >
        <AssistantPanel mode={mode} month={month} variant="drawer" onClose={close} />
      </div>
    </>,
    document.body,
  );
}
