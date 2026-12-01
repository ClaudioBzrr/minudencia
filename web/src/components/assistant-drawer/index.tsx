import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AssistantPanel } from "@/components/assistant-panel";
import { useI18n } from "@/i18n";

export function AssistantDrawer({ mode, month }: { mode: "investor" | "advisor"; month: string }) {
  const { pick } = useI18n();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = `assistant-drawer-${mode}`;
  const label = pick("Pergunte ao extrato", "Ask the statement");

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const frame = requestAnimationFrame(() => {
      document.getElementById(`assistant-input-${mode}`)?.focus();
    });
    return () => {
      document.removeEventListener("keydown", onKey);
      cancelAnimationFrame(frame);
    };
  }, [open, mode]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="assistant-trigger"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <img src="/assets/lina/lina-rosto.png" alt="" aria-hidden="true" width="28" height="28" />
        <span>{label}</span>
      </button>
      {createPortal(
        <>
          {open && (
            <div className="assistant-backdrop" aria-hidden="true" onClick={close} />
          )}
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
      )}
    </>
  );
}
