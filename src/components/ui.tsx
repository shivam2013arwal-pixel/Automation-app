"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, Info, X } from "lucide-react";
import type { ReactNode } from "react";

export type ToastMessage = { id: number; title: string; detail?: string; tone?: "success" | "error" | "info" };

export function Toasts({ items, dismiss }: { items: ToastMessage[]; dismiss: (id: number) => void }) {
  return <div className="fixed bottom-5 right-5 z-[100] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
    <AnimatePresence initial={false}>
      {items.map((toast) => <motion.div key={toast.id} initial={{ opacity: 0, x: 30, scale: .96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 20, scale: .97 }} transition={{ type: "spring", stiffness: 380, damping: 30 }} className="panel flex items-start gap-3 rounded-2xl p-4 shadow-2xl">
        <div className={`mt-0.5 rounded-full p-1 ${toast.tone === "error" ? "bg-[#ff8f78]/10 text-[#ff8f78]" : toast.tone === "info" ? "bg-[#75dff3]/10 text-[#75dff3]" : "bg-[#c9ff4a]/10 text-[#c9ff4a]"}`}>
          {toast.tone === "error" ? <AlertCircle size={15} /> : toast.tone === "info" ? <Info size={15} /> : <Check size={15} />}
        </div>
        <div className="min-w-0 flex-1"><p className="m-0 text-[13px] font-semibold">{toast.title}</p>{toast.detail && <p className="mb-0 mt-1 text-[11px] leading-relaxed text-muted">{toast.detail}</p>}</div>
        <button onClick={() => dismiss(toast.id)} className="text-[#69746c] transition hover:text-white" aria-label="Dismiss notification"><X size={15} /></button>
      </motion.div>)}
    </AnimatePresence>
  </div>;
}

export function Modal({ open, onClose, children, wide = false, label }: { open: boolean; onClose: () => void; children: ReactNode; wide?: boolean; label: string }) {
  return <AnimatePresence>
    {open && <motion.div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.button aria-label={`Close ${label}`} onClick={onClose} className="absolute inset-0 cursor-default bg-[#030504]/80 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.section role="dialog" aria-modal="true" aria-label={label} initial={{ opacity: 0, y: 50, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: .98 }} transition={{ type: "spring", stiffness: 320, damping: 30 }} className={`panel relative max-h-[92svh] w-full overflow-y-auto rounded-t-[26px] shadow-2xl sm:rounded-[26px] ${wide ? "max-w-4xl" : "max-w-xl"}`}>
        <button onClick={onClose} className="icon-btn absolute right-5 top-5 z-10" aria-label="Close dialog"><X size={17} /></button>
        {children}
      </motion.section>
    </motion.div>}
  </AnimatePresence>;
}

export function EmptyState({ icon, title, copy, action }: { icon: ReactNode; title: string; copy: string; action?: ReactNode }) {
  return <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
    <div className="mb-5 grid size-12 place-items-center rounded-2xl border border-[#c9ff4a]/20 bg-[#c9ff4a]/5 text-[#c9ff4a]">{icon}</div>
    <h3 className="m-0 text-lg font-medium tracking-tight">{title}</h3>
    <p className="mb-5 mt-2 max-w-sm text-[13px] leading-relaxed text-muted">{copy}</p>{action}
  </div>;
}

export function Spinner({ size = 15 }: { size?: number }) {
  return <span className="inline-block animate-spin rounded-full border-2 border-current border-t-transparent" style={{ width: size, height: size }} aria-label="Loading" />;
}
