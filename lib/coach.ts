// Deterministic script state machine. This is the architecture the demo is
// proving: section state is tracked between turns and the coach only ever
// surfaces the locked line for the active section — it never reinvents a pitch.
//
// The LLM (when a BYOK key is set) refines intent detection and writes the
// one-line nudge, but the *transition* and the *locked line* stay deterministic
// so the coach can never drift off script. In mock mode (default) the rules
// below run end to end with zero network calls.

import {
  MAIN_ORDER,
  OBJECTION_CUES,
  ScriptSection,
  SectionId,
  getSection,
} from "./script";

export interface TurnRecord {
  speaker: "prospect";
  text: string;
  detectedIntent: string;
  sectionAfter: SectionId;
  coachCue: string;
  loopGuard: boolean;
}

export interface CallState {
  currentSectionId: SectionId;
  turnHistory: TurnRecord[];
  firedLines: string[];
  objectionActive: boolean;
  // Section to come back to once the active objection is handled.
  returnSectionId: SectionId | null;
}

export function initialState(): CallState {
  return {
    currentSectionId: "intro",
    turnHistory: [],
    firedLines: [],
    objectionActive: false,
    returnSectionId: null,
  };
}

export interface Classification {
  // A short, human-readable label shown in the state panel.
  intent: string;
  isObjection: boolean;
  // Whether the turn satisfies the active section's exit intents.
  matchesExit: boolean;
}

function norm(text: string): string {
  return text.toLowerCase().trim();
}

// Rule-based classifier used in mock mode (and as the deterministic fallback).
export function classifyMock(
  text: string,
  current: ScriptSection,
  objectionActive: boolean
): Classification {
  const t = norm(text);

  const objectionHit = OBJECTION_CUES.find((c) => t.includes(c));
  if (objectionHit && !objectionActive) {
    return { intent: `objection: "${objectionHit}"`, isObjection: true, matchesExit: false };
  }

  const exitHit = current.exitIntents.find((c) => t.includes(norm(c)));
  if (exitHit) {
    return {
      intent: objectionActive ? "objection handled" : `ready: "${exitHit}"`,
      isObjection: false,
      matchesExit: true,
    };
  }

  return {
    intent: objectionActive ? "still hesitant" : "neutral / listening",
    isObjection: false,
    matchesExit: false,
  };
}

function nextMainSection(current: SectionId): SectionId {
  const idx = MAIN_ORDER.indexOf(current);
  if (idx === -1 || idx === MAIN_ORDER.length - 1) return current;
  return MAIN_ORDER[idx + 1];
}

// Pure transition: given the current state and a classification, compute the
// section the call should be in *after* this turn.
export function transition(
  state: CallState,
  classification: Classification
): { sectionId: SectionId; objectionActive: boolean; returnSectionId: SectionId | null } {
  // 1. A fresh objection always routes to the Objection section and remembers
  //    where to come back to.
  if (classification.isObjection && !state.objectionActive) {
    return {
      sectionId: "objection",
      objectionActive: true,
      returnSectionId: state.currentSectionId,
    };
  }

  // 2. An active objection that the prospect resolves returns to the prior
  //    section so the rep can pick up exactly where they left off.
  if (state.objectionActive) {
    if (classification.matchesExit) {
      const back = state.returnSectionId ?? "hook";
      return { sectionId: back, objectionActive: false, returnSectionId: null };
    }
    // Still objecting — hold in the objection section.
    return {
      sectionId: "objection",
      objectionActive: true,
      returnSectionId: state.returnSectionId,
    };
  }

  // 3. Normal forward progress through the main order.
  if (classification.matchesExit) {
    return {
      sectionId: nextMainSection(state.currentSectionId),
      objectionActive: false,
      returnSectionId: null,
    };
  }

  // 4. No exit intent — stay put.
  return {
    sectionId: state.currentSectionId,
    objectionActive: false,
    returnSectionId: null,
  };
}

export interface CoachResult {
  state: CallState;
  turn: TurnRecord;
}

// Default per-section nudges used in mock mode. Live mode overrides `nudge`.
const MOCK_NUDGES: Record<SectionId, string> = {
  intro: "Deliver the opener warmly, then pause for permission.",
  hook: "Lead with the ten-hours stat — let the number land before you continue.",
  qualify: "Ask, then stop talking. Let them describe today's workflow.",
  objection: "Acknowledge first, reframe to value, then ask for two minutes.",
  close: "Offer two concrete time options — make saying yes easy.",
};

// Run one prospect turn through the machine. `nudgeOverride` lets live AI
// supply the one-line nudge; the locked line and transition stay deterministic.
export function runTurn(
  state: CallState,
  script: ScriptSection[],
  text: string,
  classification: Classification,
  nudgeOverride?: string
): CoachResult {
  const next = transition(state, classification);
  const section = getSection(script, next.sectionId);
  const lockedLine = section.lockedLine;

  // Anti-loop guard: if this exact locked line has already fired, we suppress
  // repeating the cue and flag it instead of letting the coach loop.
  const loopGuard = state.firedLines.includes(lockedLine);

  const nudge = nudgeOverride ?? MOCK_NUDGES[next.sectionId];
  const coachCue = loopGuard
    ? `Loop guard: "${section.name}" cue already fired — held back to avoid repeating it. ${nudge}`
    : nudge;

  const turn: TurnRecord = {
    speaker: "prospect",
    text,
    detectedIntent: classification.intent,
    sectionAfter: next.sectionId,
    coachCue,
    loopGuard,
  };

  const firedLines = loopGuard ? state.firedLines : [...state.firedLines, lockedLine];

  return {
    state: {
      currentSectionId: next.sectionId,
      turnHistory: [...state.turnHistory, turn],
      firedLines,
      objectionActive: next.objectionActive,
      returnSectionId: next.returnSectionId,
    },
    turn,
  };
}
