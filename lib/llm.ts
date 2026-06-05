// BYOK (Bring Your Own Key) LLM layer.
//
// Every live call goes browser -> provider directly via the Vercel AI SDK using
// the visitor's own key from localStorage. We never call a provider from server
// credentials and never persist the key anywhere but the visitor's browser.
//
// Mock mode (provider === "mock", or no key) is the default and runs the
// deterministic rule engine in coach.ts — no network, no key, fully functional.

import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";

import {
  CallState,
  CoachResult,
  Classification,
  classifyMock,
  runTurn,
} from "./coach";
import { ScriptSection, getSection } from "./script";

export type Provider = "anthropic" | "openai" | "google" | "mock";

export interface Byok {
  provider: Provider;
  apiKey: string;
  model: string;
}

export const PROVIDER_MODELS: Record<Exclude<Provider, "mock">, string[]> = {
  anthropic: ["claude-haiku-4-5", "claude-sonnet-4-6", "claude-opus-4-7"],
  openai: ["gpt-4o-mini", "gpt-4o", "o1-mini"],
  google: ["gemini-2.0-flash", "gemini-2.5-pro"],
};

export const PROVIDER_LABELS: Record<Exclude<Provider, "mock">, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
};

const BYOK_KEY = "byok";

export function loadByok(): Byok | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BYOK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Byok;
    if (!parsed.provider) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveByok(byok: Byok): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BYOK_KEY, JSON.stringify(byok));
}

export function clearByok(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(BYOK_KEY);
}

// The visitor has configured AI when any key is saved — including the "mock"
// sentinel used by tests. This drives the gate: the inline hint shows only when
// no key is saved.
export function aiEnabled(byok: Byok | null): boolean {
  return !!byok && byok.apiKey.trim().length > 0;
}

// A *live* network call happens only for a real provider with a key. The "mock"
// sentinel keeps AI "enabled" in the UI but routes to the deterministic engine,
// so tests exercise the happy path with zero network and zero real keys.
export function isLiveAi(byok: Byok | null): boolean {
  return aiEnabled(byok) && byok!.provider !== "mock";
}

function getModel(byok: Byok) {
  switch (byok.provider) {
    case "anthropic": {
      const anthropic = createAnthropic({
        apiKey: byok.apiKey,
        // Required to allow the direct browser -> Anthropic call.
        headers: { "anthropic-dangerous-direct-browser-access": "true" },
      });
      return anthropic(byok.model);
    }
    case "openai": {
      const openai = createOpenAI({ apiKey: byok.apiKey });
      return openai(byok.model);
    }
    case "google": {
      const google = createGoogleGenerativeAI({ apiKey: byok.apiKey });
      return google(byok.model);
    }
    default:
      throw new Error(`Unsupported provider: ${byok.provider}`);
  }
}

const classificationSchema = z.object({
  intent: z.string().describe("Short human-readable label for the prospect's intent"),
  isObjection: z.boolean().describe("True if the prospect raised an objection"),
  matchesExit: z
    .boolean()
    .describe("True if the prospect satisfied the current section's exit intents"),
  nudge: z.string().describe("One short coaching nudge for the rep, max 18 words"),
});

// Live classification: the model decides intent + nudge, but it is constrained
// to a structured verdict. The locked line and transition stay deterministic in
// coach.ts, so the model can never rewrite the script.
async function classifyLive(
  byok: Byok,
  text: string,
  current: ScriptSection,
  objectionActive: boolean
): Promise<{ classification: Classification; nudge: string }> {
  const { object } = await generateObject({
    model: getModel(byok),
    schema: classificationSchema,
    prompt: [
      "You are a real-time cold-call sales coach working a locked script.",
      `Active section: "${current.name}".`,
      `Locked line for this section: "${current.lockedLine}".`,
      `Exit intents that advance this section: ${current.exitIntents.join(", ")}.`,
      `An objection is currently ${objectionActive ? "ACTIVE" : "not active"}.`,
      `The prospect just said: "${text}".`,
      "Classify the turn and write one short nudge. Do NOT rewrite the locked line.",
    ].join("\n"),
  });

  return {
    classification: {
      intent: object.intent,
      isObjection: object.isObjection,
      matchesExit: object.matchesExit,
    },
    nudge: object.nudge,
  };
}

// Single entry point used by the console. Picks mock vs live transparently.
export async function coachTurn(
  state: CallState,
  script: ScriptSection[],
  text: string,
  byok: Byok | null
): Promise<CoachResult> {
  const current = getSection(script, state.currentSectionId);

  if (isLiveAi(byok)) {
    try {
      const { classification, nudge } = await classifyLive(
        byok!,
        text,
        current,
        state.objectionActive
      );
      return runTurn(state, script, text, classification, nudge);
    } catch {
      // Fall back to deterministic mode if the live call fails for any reason.
      const classification = classifyMock(text, current, state.objectionActive);
      return runTurn(state, script, text, classification);
    }
  }

  const classification = classifyMock(text, current, state.objectionActive);
  return runTurn(state, script, text, classification);
}
