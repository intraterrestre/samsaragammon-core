// src/UI/PathNotice.tsx — 30 dic 2026, Fase 2.
//
// Los pocos avisos que necesita el guardado. Solo salen si hay algo que
// decidir; guardar y recuperar no se anuncian. La pintura sigue a la vista.
import { useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n";

export type PathNoticeKind = "failed" | "failedHard" | "elsewhere" | "unreadable" | "occupied" | "noSave";
type Props = { kind: PathNoticeKind; onPrimary: () => void; onSecondary?: () => void };

export function PathNotice({ kind, onPrimary, onSecondary }: Props) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const k = (part: string) => t(`path.${kind}.${part}` as MessageKey);
  const once = (fn: () => void) => () => {
    if (busy) return;
    setBusy(true);
    // Si la decisión no cierra el aviso (sigue sin haber espacio), se puede repetir.
    window.setTimeout(() => setBusy(false), 700);
    fn();
  };
  return createPortal(
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000001, display: "flex", alignItems: "center", justifyContent: "center",
        padding: "max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))",
        background: "rgba(2,4,10,0.45)",
      }}
    >
      <div
        role="alertdialog"
        aria-label={k("title")}
        style={{
          maxWidth: 460, padding: "22px 34px", borderRadius: 60, textAlign: "center", color: "#f2e8d4",
          background: "rgba(14,12,10,0.94)", border: "1px solid rgba(255,210,74,0.55)", fontFamily: "Georgia, 'Times New Roman', serif",
        }}
      >
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{k("title")}</div>
        <div style={{ fontSize: 16, lineHeight: 1.4, marginBottom: 16 }}>{k("text")}</div>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={busy}
            onClick={once(onPrimary)}
            style={{ minHeight: 44, padding: "8px 20px", borderRadius: 999, border: "none", background: "#ffd24a", color: "#1a1200", fontWeight: 800, fontSize: 15, cursor: "pointer" }}
          >
            {k("primary")}
          </button>
          {onSecondary && (
            <button
              type="button"
              disabled={busy}
              onClick={once(onSecondary)}
              style={{ minHeight: 44, padding: "8px 18px", borderRadius: 999, border: "1px solid rgba(242,232,212,0.5)", background: "transparent", color: "#f2e8d4", fontSize: 15, cursor: "pointer" }}
            >
              {k("secondary")}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
