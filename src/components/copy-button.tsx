"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return <button className="btn-secondary !px-3 !py-2" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }}>{copied ? <Check size={12} /> : <Copy size={12} />}{copied ? "Copied" : label}</button>;
}
