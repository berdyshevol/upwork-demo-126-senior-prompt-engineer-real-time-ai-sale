// The locked sales script that drives the deterministic state machine.
// Each section has a verbatim line the coach is allowed to surface — never
// an improvised pitch — and the intents that let the prospect exit it.

export type SectionId = "intro" | "hook" | "qualify" | "objection" | "close";

export interface ScriptSection {
  id: SectionId;
  name: string;
  lockedLine: string;
  exitIntents: string[];
}

// Linear progression of the call. `objection` is a detour, not part of the
// forward order — it is entered on demand and returns to the prior section.
export const MAIN_ORDER: SectionId[] = ["intro", "hook", "qualify", "close"];

export const DEFAULT_SCRIPT: ScriptSection[] = [
  {
    id: "intro",
    name: "Intro",
    lockedLine:
      "Hi, this is Alex from NorthBeam — do you have thirty seconds? I promise to be quick.",
    exitIntents: ["greeting", "hello", "yes", "sure", "go ahead", "ok", "okay"],
  },
  {
    id: "hook",
    name: "Hook",
    lockedLine:
      "Most ops teams we work with lose about ten hours a week to manual reporting — we cut that to near zero.",
    exitIntents: ["interested", "tell me more", "how", "what do you do", "reporting", "more"],
  },
  {
    id: "qualify",
    name: "Qualify",
    lockedLine:
      "Quick question — how is your team handling that reporting workflow today?",
    exitIntents: ["we use", "currently", "today we", "manually", "spreadsheet", "team", "process"],
  },
  {
    id: "objection",
    name: "Objection",
    lockedLine:
      "Totally fair — most folks feel that way until they see the hours it gives back. Can I show you in two minutes?",
    exitIntents: ["resolved", "fine", "go on", "makes sense", "ok", "okay", "alright"],
  },
  {
    id: "close",
    name: "Close",
    lockedLine:
      "Let's grab fifteen minutes Thursday — does morning or afternoon work better for you?",
    exitIntents: ["book", "schedule", "thursday", "calendar", "yes"],
  },
];

// Phrases that signal a prospect objection regardless of the active section.
export const OBJECTION_CUES: string[] = [
  "not interested",
  "no time",
  "don't have time",
  "do not have time",
  "too busy",
  "busy",
  "too expensive",
  "expensive",
  "cost",
  "price",
  "too much",
  "already have",
  "send me an email",
  "send an email",
  "call back",
  "not a good time",
  "stop",
];

const STORAGE_KEY = "script";

// Read the active script: visitor edits from /script (localStorage) override
// the defaults, falling back to DEFAULT_SCRIPT on the server or first load.
export function loadScript(): ScriptSection[] {
  if (typeof window === "undefined") return DEFAULT_SCRIPT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SCRIPT;
    const parsed = JSON.parse(raw) as ScriptSection[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SCRIPT;
    // Keep structure stable: merge saved lockedLines onto the default shape.
    return DEFAULT_SCRIPT.map((def) => {
      const saved = parsed.find((p) => p.id === def.id);
      return saved ? { ...def, lockedLine: saved.lockedLine } : def;
    });
  } catch {
    return DEFAULT_SCRIPT;
  }
}

export function saveScript(script: ScriptSection[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(script));
}

export function resetScript(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function getSection(script: ScriptSection[], id: SectionId): ScriptSection {
  return script.find((s) => s.id === id) ?? script[0];
}
