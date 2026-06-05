"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CallState, initialState } from "@/lib/coach";
import { coachTurn } from "@/lib/llm";
import { aiEnabled, Byok, loadByok } from "@/lib/llm";
import {
  DEFAULT_SCRIPT,
  ScriptSection,
  SectionId,
  getSection,
  loadScript,
} from "@/lib/script";

const SAMPLE_LINES = [
  "Sure, go ahead — you've got thirty seconds.",
  "Interesting, tell me more about how that works.",
  "Right now we handle all of it manually in spreadsheets.",
  "Honestly this sounds too expensive for us right now.",
  "Okay, that makes sense, go on.",
  "Alright, let's schedule something — Thursday works.",
];

const SECTION_ORDER: SectionId[] = ["intro", "hook", "qualify", "objection", "close"];

export default function ConsolePage() {
  const [script, setScript] = useState<ScriptSection[]>(DEFAULT_SCRIPT);
  const [byok, setByok] = useState<Byok | null>(null);
  const [state, setState] = useState<CallState>(initialState());
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setScript(loadScript());
    setByok(loadByok());
  }, []);

  const live = aiEnabled(byok);
  const current = getSection(script, state.currentSectionId);
  const lastTurn = state.turnHistory[state.turnHistory.length - 1] ?? null;

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      const res = await coachTurn(state, script, trimmed, byok);
      setState(res.state);
      setInput("");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setState(initialState());
    setInput("");
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      {/* Left column: console + cue */}
      <div className="space-y-5">
        <section className="panel">
          <div className="mb-2 flex items-center justify-between">
            <h1 className="text-lg font-semibold">Live call console</h1>
            <span
              data-testid="ai-status"
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                live ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-700/60 text-slate-300"
              }`}
            >
              {live
                ? `Live AI enabled · ${byok?.provider}/${byok?.model}`
                : "Mock mode (deterministic)"}
            </span>
          </div>
          <p className="text-sm text-slate-400">
            Feed prospect lines one turn at a time. The coach walks the locked script as a
            state machine — it never improvises a pitch and never repeats a cue.
          </p>

          {!live && (
            <div
              data-testid="ai-hint"
              className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200"
            >
              Choose a provider and paste your API key in Settings to enable live AI.{" "}
              <Link href="/settings" className="underline">
                Open Settings
              </Link>
              . The state machine below works fully without a key.
            </div>
          )}

          <div className="mt-4 flex gap-2">
            <input
              data-testid="turn-input"
              className="field"
              placeholder="Type what the prospect just said…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send(input);
              }}
            />
            <button
              data-testid="send-turn"
              className="btn btn-primary whitespace-nowrap"
              disabled={busy}
              onClick={() => send(input)}
            >
              {busy ? "…" : "Send turn"}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {SAMPLE_LINES.map((line) => (
              <button
                key={line}
                className="rounded-full border border-edge bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                disabled={busy}
                onClick={() => send(line)}
              >
                {line.length > 38 ? line.slice(0, 36) + "…" : line}
              </button>
            ))}
            <button
              className="rounded-full border border-edge px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-800"
              onClick={reset}
            >
              ↺ Reset call
            </button>
          </div>
        </section>

        {/* Coach cue */}
        <section className="panel">
          <div className="label mb-2">Coach cue · {current.name}</div>
          <p
            data-testid="locked-line"
            className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-3 text-[15px] font-medium leading-snug text-sky-100"
          >
            {current.lockedLine}
          </p>
          <p data-testid="coach-nudge" className="mt-3 text-sm text-slate-300">
            {lastTurn
              ? lastTurn.coachCue
              : "Open with the Intro line, then pause for permission to continue."}
          </p>
          {lastTurn?.loopGuard && (
            <p
              data-testid="loop-guard"
              className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-200"
            >
              ⚠ Loop guard triggered — this cue already fired and was suppressed so the
              rep doesn&apos;t repeat the same line.
            </p>
          )}
        </section>
      </div>

      {/* Right column: state + history */}
      <aside className="space-y-5">
        <section className="panel">
          <div className="label mb-3">Call state</div>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Current section</dt>
              <dd
                data-testid="current-section"
                className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-200"
              >
                {current.name}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Detected intent</dt>
              <dd data-testid="detected-intent" className="font-medium text-slate-200">
                {lastTurn ? lastTurn.detectedIntent : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Objection</dt>
              <dd
                data-testid="objection-flag"
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  state.objectionActive
                    ? "bg-rose-500/20 text-rose-200"
                    : "bg-slate-700/60 text-slate-300"
                }`}
              >
                {state.objectionActive ? "Active" : "Inactive"}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Turns</dt>
              <dd data-testid="turn-count" className="font-medium text-slate-200">
                {state.turnHistory.length}
              </dd>
            </div>
          </dl>

          {/* Section progress rail */}
          <div className="mt-4 flex flex-wrap gap-1">
            {SECTION_ORDER.map((id) => {
              const sec = getSection(script, id);
              const active = id === state.currentSectionId;
              const fired = state.firedLines.includes(sec.lockedLine);
              return (
                <span
                  key={id}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    active
                      ? "bg-sky-500 text-white"
                      : fired
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {sec.name}
                </span>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <div className="label mb-3">Turn history</div>
          {state.turnHistory.length === 0 ? (
            <p className="text-sm text-slate-500">No turns yet — send a prospect line.</p>
          ) : (
            <ol data-testid="history" className="space-y-2">
              {state.turnHistory.map((t, i) => (
                <li
                  key={i}
                  data-testid="history-item"
                  className="rounded-lg border border-edge bg-slate-900/50 px-3 py-2 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-semibold text-slate-200">
                      #{i + 1} → {getSection(script, t.sectionAfter).name}
                    </span>
                    <span className="text-slate-500">{t.detectedIntent}</span>
                  </div>
                  <p className="text-slate-400">“{t.text}”</p>
                  {t.loopGuard && (
                    <p className="mt-1 font-medium text-rose-300">loop guard · cue suppressed</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      </aside>
    </div>
  );
}
