import { test, expect, Page } from "@playwright/test";
import { DEFAULT_SCRIPT } from "../lib/script";

const lockedLine = (id: string) =>
  DEFAULT_SCRIPT.find((s) => s.id === id)!.lockedLine;

// Send one prospect turn through the console and wait for the cue to update.
async function sendTurn(page: Page, text: string) {
  const before = await page.getByTestId("turn-count").textContent();
  await page.getByTestId("turn-input").fill(text);
  await page.getByTestId("send-turn").click();
  await expect(page.getByTestId("turn-count")).not.toHaveText(before ?? "");
}

test.describe("Script-Locked Sales Coach", () => {
  // Acceptance #1
  test("stepping through a call advances the section state per turn", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("current-section")).toHaveText("Intro");

    await sendTurn(page, "Sure, go ahead — you've got thirty seconds.");
    await expect(page.getByTestId("current-section")).toHaveText("Hook");

    await sendTurn(page, "Interesting, tell me more about how that works.");
    await expect(page.getByTestId("current-section")).toHaveText("Qualify");

    await sendTurn(page, "Right now we do all of it manually in spreadsheets.");
    await expect(page.getByTestId("current-section")).toHaveText("Close");

    // The sidebar history reflects each step.
    await expect(page.getByTestId("history-item")).toHaveCount(3);
  });

  // Acceptance #2
  test("coach returns the exact locked line for the active section, never an improvised pitch", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("locked-line")).toHaveText(lockedLine("intro"));

    await sendTurn(page, "Yes, go ahead.");
    await expect(page.getByTestId("current-section")).toHaveText("Hook");
    await expect(page.getByTestId("locked-line")).toHaveText(lockedLine("hook"));
  });

  // Acceptance #3
  test("repeating a prospect line does not repeat the cue and the loop-guard flag appears", async ({
    page,
  }) => {
    await page.goto("/");

    // First neutral turn fires the Intro cue (no advance).
    await sendTurn(page, "Hmm, okay...");
    await expect(page.getByTestId("loop-guard")).toBeHidden();

    // Same line again -> same section -> cue already fired -> loop guard.
    await sendTurn(page, "Hmm, okay...");
    await expect(page.getByTestId("loop-guard")).toBeVisible();
    await expect(page.getByTestId("loop-guard")).toContainText(/loop guard/i);
  });

  // Acceptance #4
  test("an objection flips objectionActive, routes to Objection, then returns to the prior section", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("objection-flag")).toHaveText("Inactive");

    // Advance into Hook so we have a real section to return to.
    await sendTurn(page, "Sure, go ahead.");
    await expect(page.getByTestId("current-section")).toHaveText("Hook");

    // Objection turn.
    await sendTurn(page, "Honestly this sounds too expensive for us right now.");
    await expect(page.getByTestId("current-section")).toHaveText("Objection");
    await expect(page.getByTestId("objection-flag")).toHaveText("Active");

    // Resolve the objection -> back to Hook, flag cleared.
    await sendTurn(page, "Okay, that makes sense, go on.");
    await expect(page.getByTestId("current-section")).toHaveText("Hook");
    await expect(page.getByTestId("objection-flag")).toHaveText("Inactive");
  });

  // Acceptance #5
  test("editing a script line in /script immediately changes what the coach says", async ({
    page,
  }) => {
    const custom = "CUSTOM INTRO LINE — proves the script drives the machine.";

    await page.goto("/script");
    await page.getByTestId("script-line-intro").fill(custom);
    await page.getByTestId("save-script").click();
    await expect(page.getByTestId("save-status")).toBeVisible();

    await page.goto("/");
    // Active section is still Intro; the cue reflects the edited line at once.
    await expect(page.getByTestId("locked-line")).toHaveText(custom);
  });
});

test.describe("BYOK gate", () => {
  const mockByok = JSON.stringify({ provider: "mock", apiKey: "test", model: "mock" });

  // BYOK gate — no key
  test("with no key, live AI is disabled and the inline hint is shown", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("ai-hint")).toBeVisible();
    await expect(page.getByTestId("ai-hint")).toContainText(
      "Choose a provider and paste your API key in Settings to enable live AI."
    );
    await expect(page.getByTestId("ai-status")).toContainText(/mock/i);
  });

  // BYOK happy path — mock key set
  test("with a saved key the hint is gone and the coach produces a cue", async ({ page }) => {
    await page.addInitScript((value) => {
      window.localStorage.setItem("byok", value as string);
    }, mockByok);

    await page.goto("/");
    await expect(page.getByTestId("ai-hint")).toBeHidden();
    await expect(page.getByTestId("ai-status")).toContainText(/enabled/i);

    await page.getByTestId("turn-input").fill("Sure, go ahead.");
    await page.getByTestId("send-turn").click();
    await expect(page.getByTestId("current-section")).toHaveText("Hook");
    await expect(page.getByTestId("coach-nudge")).not.toBeEmpty();
  });

  // Settings can clear the saved key. Drive the real UI: save a key, confirm
  // the hint is gone, then clear and confirm the hint returns.
  test("settings clear button removes the saved key and the hint returns", async ({ page }) => {
    await page.goto("/settings");
    await page.getByTestId("api-key").fill("sk-test-fake-key");
    await page.getByTestId("save-byok").click();

    await page.goto("/");
    await expect(page.getByTestId("ai-hint")).toBeHidden();

    await page.goto("/settings");
    await page.getByTestId("clear-byok").click();

    await page.goto("/");
    await expect(page.getByTestId("ai-hint")).toBeVisible();
  });
});
