"use client";

import { useEffect, useState } from "react";
import {
  Byok,
  PROVIDER_LABELS,
  PROVIDER_MODELS,
  Provider,
  clearByok,
  loadByok,
  saveByok,
} from "@/lib/llm";

type RealProvider = Exclude<Provider, "mock">;

export default function SettingsPage() {
  const [provider, setProvider] = useState<RealProvider>("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(PROVIDER_MODELS.anthropic[0]);
  const [status, setStatus] = useState<"idle" | "saved" | "cleared">("idle");

  useEffect(() => {
    const existing = loadByok();
    if (existing && existing.provider !== "mock") {
      setProvider(existing.provider as RealProvider);
      setApiKey(existing.apiKey);
      setModel(existing.model);
    }
  }, []);

  function onProviderChange(p: RealProvider) {
    setProvider(p);
    setModel(PROVIDER_MODELS[p][0]);
    setStatus("idle");
  }

  function handleSave() {
    const byok: Byok = { provider, apiKey: apiKey.trim(), model };
    saveByok(byok);
    setStatus("saved");
  }

  function handleClear() {
    clearByok();
    setApiKey("");
    setStatus("cleared");
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <section className="panel">
        <h1 className="text-lg font-semibold">Settings · Bring your own key</h1>
        <p className="mt-1 text-sm text-slate-400">
          Live AI runs <strong>browser → provider directly</strong> with your own key. Nothing
          is sent to or stored on this server; the key lives only in your browser&apos;s
          localStorage. Without a key the coach still runs in deterministic mock mode.
        </p>
      </section>

      <section className="panel space-y-4">
        <div>
          <label className="label" htmlFor="provider">
            Provider
          </label>
          <select
            id="provider"
            data-testid="provider-select"
            className="field mt-1"
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as RealProvider)}
          >
            {(Object.keys(PROVIDER_LABELS) as RealProvider[]).map((p) => (
              <option key={p} value={p}>
                {PROVIDER_LABELS[p]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="api-key">
            {PROVIDER_LABELS[provider]} API key
          </label>
          <input
            id="api-key"
            data-testid="api-key"
            type="password"
            className="field mt-1"
            placeholder={`Paste your ${PROVIDER_LABELS[provider]} API key`}
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setStatus("idle");
            }}
          />
        </div>

        <div>
          <label className="label" htmlFor="model">
            Model
          </label>
          <select
            id="model"
            data-testid="model-select"
            className="field mt-1"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          >
            {PROVIDER_MODELS[provider].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button data-testid="save-byok" className="btn btn-primary" onClick={handleSave}>
            Save key
          </button>
          <button data-testid="clear-byok" className="btn" onClick={handleClear}>
            Clear
          </button>
          {status === "saved" && (
            <span className="text-sm font-medium text-emerald-300">✓ Saved to this browser.</span>
          )}
          {status === "cleared" && (
            <span className="text-sm font-medium text-slate-400">Key cleared.</span>
          )}
        </div>
      </section>
    </div>
  );
}
