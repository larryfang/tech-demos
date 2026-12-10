"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CostPanel } from "@/components/cost-panel";
import { DiffView } from "@/components/diff-view";
import { HighlightSource } from "@/components/highlight-source";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { runAudit } from "@/lib/audit";
import { RULE_CATALOG } from "@/lib/catalog";
import { FIXTURES, getFixture } from "@/lib/fixtures";
import { cn } from "@/lib/utils";
import type { AiAuditResponse, Finding, StatusResponse } from "@/lib/types";

const DEFAULT_FIXTURE = FIXTURES[0]?.id ?? "support-desk";

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsText(file);
  });
}

export function LabView({ liveAvailable: initialLive }: { liveAvailable: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [liveAvailable, setLiveAvailable] = useState(initialLive);
  const [fixtureId, setFixtureId] = useState(DEFAULT_FIXTURE);
  const [source, setSource] = useState(getFixture(DEFAULT_FIXTURE)?.source ?? "");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [aiFindings, setAiFindings] = useState<Finding[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/status", { cache: "no-store" })
      .then((response) => response.json() as Promise<StatusResponse>)
      .then((data) => setLiveAvailable(data.liveAvailable))
      .catch(() => undefined);
  }, []);

  const audit = useMemo(() => runAudit(source, aiFindings), [source, aiFindings]);

  function pickFixture(id: string) {
    const fixture = getFixture(id);
    if (!fixture) return;
    setFixtureId(fixture.id);
    setSource(fixture.source);
    setAiFindings([]);
    setActiveId(null);
    setError(null);
    setNotice(null);
  }

  function onSourceChange(value: string) {
    setSource(value);
    const match = FIXTURES.find((fixture) => fixture.source === value);
    setFixtureId(match?.id ?? "custom");
    setAiFindings([]);
    setActiveId(null);
  }

  async function onUpload(file: File | undefined) {
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      onSourceChange(text);
      setNotice(`Loaded ${file.name}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed");
    }
  }

  function selectFinding(id: string) {
    setActiveId(id);
    document.getElementById(`finding-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    document.getElementById(`span-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function runAiAudit() {
    if (!liveAvailable) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const data = (await response.json()) as AiAuditResponse;
      setLiveAvailable(data.liveAvailable);
      if (!data.ok) {
        setError(data.error);
        return;
      }
      setAiFindings(data.findings);
      setNotice(
        data.findings.length === 0
          ? "Claude returned no extra findings. Local rules still apply."
          : `Claude added ${data.findings.length} extra finding${data.findings.length === 1 ? "" : "s"}.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "AI audit failed");
    } finally {
      setBusy(false);
    }
  }

  const fixture = getFixture(fixtureId);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
            Harness audit
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Unhobble Lab</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Paste a system prompt, tool list, or harness config. A local rules engine flags
            anti-patterns from{" "}
            <a
              className="underline underline-offset-2"
              href="https://claude.dev/blog/unhobbling-agent-harnesses/"
            >
              Unhobbling agent harnesses
            </a>{" "}
            and suggests rewrites. Inspired by that post — original rules, invented fixtures.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Badge variant="secondary">{audit.findings.length} findings</Badge>
          {liveAvailable ? (
            <Badge variant="outline">Live ready</Badge>
          ) : (
            <Badge variant="outline">Offline</Badge>
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>
              Seeded hobbled fixtures, or paste / upload your own. Audit runs locally as you type.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {FIXTURES.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={fixtureId === item.id ? "default" : "outline"}
                  onClick={() => pickFixture(item.id)}
                >
                  {item.title}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {fixture?.blurb ?? "Custom source — still audited with the same deterministic rules."}
            </p>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="source">Prompt / tools / harness</Label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.md,.json,.yaml,.yml,.prompt"
                    className="hidden"
                    onChange={(event) => {
                      void onUpload(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  <Button type="button" size="xs" variant="outline" onClick={() => fileRef.current?.click()}>
                    Upload
                  </Button>
                </div>
              </div>
              <Textarea
                id="source"
                value={source}
                onChange={(event) => onSourceChange(event.target.value)}
                className="min-h-64 font-mono text-xs"
                spellCheck={false}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" disabled={!liveAvailable || busy} onClick={() => void runAiAudit()}>
                {busy ? "Asking Claude…" : "AI audit"}
              </Button>
              {!liveAvailable ? (
                <p className="text-xs text-muted-foreground">
                  Set <code className="font-mono">ANTHROPIC_API_KEY</code> on the server to enable.
                  Fixtures work without it.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Optional. Extra findings stay on the server; the key is never sent to the browser.
                </p>
              )}
            </div>
            {notice ? <p className="text-sm text-muted-foreground">{notice}</p> : null}
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Findings</CardTitle>
            <CardDescription>
              Highlighted evidence, why it matters, and a suggested rewrite. Click a span or a row.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <HighlightSource
              source={source}
              findings={audit.findings}
              activeId={activeId}
              onSelect={selectFinding}
            />
            <div className="max-h-80 space-y-2 overflow-auto">
              {audit.findings.length === 0 ? (
                <p className="text-sm text-muted-foreground">No anti-patterns matched.</p>
              ) : (
                audit.findings.map((finding) => {
                  const active = finding.id === activeId;
                  return (
                    <button
                      key={finding.id}
                      id={`finding-${finding.id}`}
                      type="button"
                      onClick={() => selectFinding(finding.id)}
                      className={cn(
                        "w-full rounded-lg border border-border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                        active && "ring-2 ring-ring",
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{finding.title}</span>
                        <Badge variant={finding.severity === "high" ? "destructive" : "secondary"}>
                          {finding.severity}
                        </Badge>
                        <Badge variant="outline">{finding.ruleId}</Badge>
                        {finding.source === "ai" ? <Badge variant="outline">AI</Badge> : null}
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {finding.evidence.slice(0, 160)}
                        {finding.evidence.length > 160 ? "…" : ""}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{finding.why}</p>
                      <p className="mt-1 text-xs">
                        <span className="text-muted-foreground">Rewrite: </span>
                        {finding.suggestion.slice(0, 200)}
                        {finding.suggestion.length > 200 ? "…" : ""}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {RULE_CATALOG["redundant-review"].blogDelta}; {RULE_CATALOG["mandatory-delegation"].blogDelta};
              {RULE_CATALOG["verification-ritual"].blogDelta}; {RULE_CATALOG.boosters.blogDelta}.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Unified diff</CardTitle>
            <CardDescription>
              Local suggestions applied to non-overlapping spans (higher severity wins).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {audit.rewritten === source ? (
              <p className="text-sm text-muted-foreground">Nothing to rewrite.</p>
            ) : (
              <DiffView patch={audit.patch} />
            )}
          </CardContent>
        </Card>
        <CostPanel cost={audit.cost} />
      </div>
    </div>
  );
}
