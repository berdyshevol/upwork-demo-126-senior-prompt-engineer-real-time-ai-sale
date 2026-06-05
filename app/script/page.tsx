"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_SCRIPT,
  ScriptSection,
  loadScript,
  resetScript,
  saveScript,
} from "@/lib/script";

export default function ScriptPage() {
  const [script, setScript] = useState<ScriptSection[]>(DEFAULT_SCRIPT);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setScript(loadScript());
  }, []);

  function updateLine(id: string, lockedLine: string) {
    setScript((prev) => prev.map((s) => (s.id === id ? { ...s, lockedLine } : s)));
    setSaved(false);
  }

  function handleSave() {
    saveScript(script);
    setSaved(true);
  }

  function handleReset() {
    resetScript();
    setScript(DEFAULT_SCRIPT);
    setSaved(false);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <section className="panel">
        <h1 className="text-lg font-semibold">Locked script</h1>
        <p className="mt-1 text-sm text-slate-400">
          These verbatim lines drive the coach&apos;s state machine. The coach may only surface
          the line for the active section — edit one here and it changes what the coach says on
          the very next turn. Exit intents define how the prospect advances each section.
        </p>
      </section>

      {script.map((sec) => (
        <section key={sec.id} className="panel">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">{sec.name}</h2>
            <span className="label">section · {sec.id}</span>
          </div>
          <label className="label">Locked line</label>
          <textarea
            data-testid={`script-line-${sec.id}`}
            className="field mt-1 min-h-[64px] resize-y"
            value={sec.lockedLine}
            onChange={(e) => updateLine(sec.id, e.target.value)}
          />
          <p className="mt-2 text-xs text-slate-500">
            Exit intents: {sec.exitIntents.join(", ")}
          </p>
        </section>
      ))}

      <div className="flex items-center gap-3">
        <button data-testid="save-script" className="btn btn-primary" onClick={handleSave}>
          Save script
        </button>
        <button className="btn" onClick={handleReset}>
          Reset to default
        </button>
        {saved && (
          <span data-testid="save-status" className="text-sm font-medium text-emerald-300">
            ✓ Saved — the console will use these lines now.
          </span>
        )}
      </div>
    </div>
  );
}
