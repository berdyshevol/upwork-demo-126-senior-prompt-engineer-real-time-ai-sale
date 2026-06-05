// Server-side coach turn — the deterministic state machine, no key required.
//
// This mirrors the agent design from the PRD as a server action. Live BYOK
// calls are made client-side (browser -> provider) to keep the visitor's key
// off our server; this endpoint runs the rule-based engine so the architecture
// is demonstrable without any credentials.

import { NextResponse } from "next/server";
import { classifyMock, initialState, runTurn, CallState } from "@/lib/coach";
import { DEFAULT_SCRIPT, ScriptSection, getSection } from "@/lib/script";

export const runtime = "nodejs";

interface CoachRequest {
  state?: CallState;
  script?: ScriptSection[];
  turnText: string;
}

export async function POST(req: Request) {
  let body: CoachRequest;
  try {
    body = (await req.json()) as CoachRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.turnText || typeof body.turnText !== "string") {
    return NextResponse.json({ error: "turnText is required" }, { status: 400 });
  }

  const script = body.script?.length ? body.script : DEFAULT_SCRIPT;
  const state = body.state ?? initialState();
  const current = getSection(script, state.currentSectionId);

  const classification = classifyMock(body.turnText, current, state.objectionActive);
  const result = runTurn(state, script, body.turnText, classification);

  return NextResponse.json(result);
}
