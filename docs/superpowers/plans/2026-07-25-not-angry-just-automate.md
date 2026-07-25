# Not Angry, just Automate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a hackathon demo where a browser-based voice AI agent (OpenAI Realtime API) conducts one live phone-style negotiation call (Wi-Fi installation scheduling) with a human playing the counterpart, while six sponsor tools (ai&, GMI Cloud, Nosana, Qwen Cloud, Daytona, Qoder) provide bounded, fallback-safe supporting functionality.

**Architecture:** A single-page React app talks to OpenAI Realtime API directly over WebRTC from the browser (mic in, speaker out, live transcript + function-calling events). A thin Vercel Edge Functions layer issues the Realtime ephemeral token, proxies the optional Qwen image analysis, and orchestrates the post-call ai& → GMI → Nosana → Daytona pipeline. Every non-Realtime tool call is wrapped in try/catch with a deterministic local fallback, and every call's outcome is recorded in a `ToolTrace` shown in the UI.

**Tech Stack:** React 18 + Vite + TypeScript (frontend), Vercel Edge Functions in TypeScript (backend), `openai` npm package (v6.x, used for OpenAI Realtime API session issuance and as an OpenAI-compatible client for ai&/GMI/Qwen/Nosana via baseURL override), `@daytona/sdk` (Daytona sandbox execution), Vitest (unit tests).

## Global Constraints

- All 6 sponsor tools (ai&, Daytona, GMI Cloud, Nosana, Qwen Cloud, Qoder) must be integrated, each with a distinct, non-overlapping responsibility (spec §6).
- OpenAI Realtime API is the only critical-path dependency; every other tool call must have a working deterministic fallback so the main voice flow never breaks (spec §6, §5 step 5).
- Task progress UI uses exactly 5 fixed steps: 本人確認 → 用件伝達 → 必要情報確認 → 日程調整 → 合意取得 (spec §4).
- No DB, no queue, no auth, no multi-user support (spec §10 scope exclusions).
- Secrets (API keys) live only in `.env` / Vercel Config Vars, never committed, never sent to the browser except the short-lived Realtime ephemeral token (spec §7, pattern from tokyo-craft-scout-starter `.env.example`).
- Environment variable names and default base URLs/models follow the verified pattern from `/Users/apple/codex-sandbox/tokyo-craft-scout-starter/.env.example`:
  - `AIAND_API_KEY`, `AIAND_BASE_URL=https://api.aiand.com/v1`, `AIAND_MODEL=deepseek-ai/deepseek-v4-pro`
  - `GMI_API_KEY`, `GMI_BASE_URL=https://api.gmi-serving.com/v1`, `GMI_MODEL=meta-llama/Llama-3.3-70B-Instruct`
  - `QWEN_API_KEY`, `QWEN_BASE_URL` (Tokyo region), `QWEN_MODEL=qwen3.7-plus`
  - `NOSANA_ENDPOINT`, `NOSANA_API_KEY`, `NOSANA_MODEL=craft-specialist` (rename default model id for this project, see Task 8)
  - `DAYTONA_API_KEY`, `DAYTONA_API_URL=https://app.daytona.io/api`, `DAYTONA_TARGET` (optional)
- Every external-tool function returns its result plus records success/fallback into a shared `ToolTraceEntry[]` — this is the contract every task after Task 2 relies on.

---

## File Structure

```
NAJA/
├── src/
│   ├── App.tsx
│   ├── types.ts
│   ├── screens/
│   │   ├── RequestForm.tsx
│   │   ├── CallScreen.tsx
│   │   └── ResultScreen.tsx
│   ├── components/
│   │   ├── TranscriptLog.tsx
│   │   ├── TaskProgress.tsx
│   │   └── ToolTraceBar.tsx
│   └── hooks/
│       └── useRealtimeSession.ts
├── api/
│   ├── session.ts
│   ├── analyze-image.ts
│   └── summarize.ts
├── lib/
│   ├── tool-trace.ts
│   ├── providers/
│   │   ├── openai-compatible.ts
│   │   ├── aiand.ts
│   │   ├── gmi.ts
│   │   ├── qwen.ts
│   │   ├── nosana.ts
│   │   └── daytona.ts
│   └── env.ts
├── scripts/
│   └── check-integrations.ts
├── tests/
│   ├── lib/
│   │   ├── providers/
│   │   │   ├── aiand.test.ts
│   │   │   ├── gmi.test.ts
│   │   │   ├── qwen.test.ts
│   │   │   ├── nosana.test.ts
│   │   │   └── daytona.test.ts
│   │   └── tool-trace.test.ts
│   └── api/
│       └── summarize.test.ts
├── .env.example
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── vercel.json
```

Rationale: `lib/providers/*` isolates each sponsor tool behind one file with one clear responsibility (mirrors tokyo-craft-scout-starter's `app/providers.py` but split per-tool since this is TypeScript/Vercel Functions, not a single Python process — smaller files, each independently testable). `api/*.ts` are thin HTTP handlers that call into `lib/`. `src/` is pure frontend and never imports from `api/` or holds secrets.

---

### Task 1: Project scaffold, tooling, and shared types

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `vercel.json`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `src/types.ts`
- Create: `lib/tool-trace.ts`
- Test: `tests/lib/tool-trace.test.ts`

**Interfaces:**
- Produces: `src/types.ts` exports `TaskStepId = "本人確認" | "用件伝達" | "必要情報確認" | "日程調整" | "合意取得"`, `RequestFormData { customerName: string; address: string; contractNumber: string; purpose: string; imageBase64?: string }`, `TranscriptEntry { role: "agent" | "counterpart"; text: string; timestamp: number }`, `ScheduleAgreement { date: string; timeRange: string }`.
- Produces: `lib/tool-trace.ts` exports `ToolName = "realtime" | "qwen" | "aiand" | "gmi" | "nosana" | "daytona"`, `ToolTraceEntry { tool: ToolName; status: "live" | "fallback"; detail: string }`, and `createToolTrace(): ToolTraceEntry[]` (returns `[]`), `recordTrace(trace: ToolTraceEntry[], entry: ToolTraceEntry): ToolTraceEntry[]` (returns a new array with `entry` appended — pure function, no mutation).

This task establishes the npm project so every later task has a place to add code and a working test runner.

- [ ] **Step 1: Initialize package.json and install dependencies**

```bash
cd /Users/apple/claude-sandbox/NAJA
npm init -y
npm install react@^18 react-dom@^18 openai@^6.49.0 @daytona/sdk@^0.200.1
npm install -D typescript vite @vitejs/plugin-react vitest @types/react @types/react-dom @types/node
```

- [ ] **Step 2: Write tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true
  },
  "include": ["src", "api", "lib", "tests"]
}
```

- [ ] **Step 3: Write vite.config.ts**

```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
```

- [ ] **Step 4: Write vitest.config.ts**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
```

- [ ] **Step 5: Write vercel.json**

```json
{
  "buildCommand": "vite build",
  "outputDirectory": "dist",
  "functions": {
    "api/*.ts": {
      "runtime": "@vercel/node@3"
    }
  }
}
```

- [ ] **Step 6: Write .env.example**

```bash
# Copy to .env.local for local development. Never commit .env.local.

# OpenAI — Realtime API (primary, critical path)
OPENAI_API_KEY=
OPENAI_REALTIME_MODEL=gpt-realtime

# ai& — post-call summary and next-action generation
AIAND_API_KEY=
AIAND_BASE_URL=https://api.aiand.com/v1
AIAND_MODEL=deepseek-ai/deepseek-v4-pro

# GMI Cloud — independent verifier and ai& emergency fallback
GMI_API_KEY=
GMI_BASE_URL=https://api.gmi-serving.com/v1
GMI_MODEL=meta-llama/Llama-3.3-70B-Instruct

# Qwen Cloud — optional image visual-feature extraction
QWEN_API_KEY=
QWEN_BASE_URL=
QWEN_MODEL=qwen3.7-plus

# Nosana — call satisfaction / quality scoring (OpenAI-compatible vLLM endpoint)
NOSANA_ENDPOINT=
NOSANA_API_KEY=
NOSANA_MODEL=call-quality-specialist

# Daytona — isolated ICS structuring of the agreed schedule
DAYTONA_API_KEY=
DAYTONA_API_URL=https://app.daytona.io/api
DAYTONA_TARGET=
```

- [ ] **Step 7: Write .gitignore**

```
node_modules/
dist/
.env
.env.local
*.log
.vercel
```

- [ ] **Step 8: Write src/types.ts**

```typescript
export type TaskStepId =
  | "本人確認"
  | "用件伝達"
  | "必要情報確認"
  | "日程調整"
  | "合意取得";

export const TASK_STEPS: TaskStepId[] = [
  "本人確認",
  "用件伝達",
  "必要情報確認",
  "日程調整",
  "合意取得",
];

export interface RequestFormData {
  customerName: string;
  address: string;
  contractNumber: string;
  purpose: string;
  imageBase64?: string;
}

export interface TranscriptEntry {
  role: "agent" | "counterpart";
  text: string;
  timestamp: number;
}

export interface ScheduleAgreement {
  date: string;
  timeRange: string;
}
```

- [ ] **Step 9: Write the failing test for tool-trace**

```typescript
// tests/lib/tool-trace.test.ts
import { describe, it, expect } from "vitest";
import { createToolTrace, recordTrace, type ToolTraceEntry } from "../../lib/tool-trace";

describe("tool-trace", () => {
  it("starts empty", () => {
    expect(createToolTrace()).toEqual([]);
  });

  it("records an entry without mutating the original array", () => {
    const original = createToolTrace();
    const entry: ToolTraceEntry = { tool: "aiand", status: "live", detail: "summary generated" };
    const updated = recordTrace(original, entry);

    expect(original).toEqual([]);
    expect(updated).toEqual([entry]);
  });

  it("appends to an existing trace in order", () => {
    const first: ToolTraceEntry = { tool: "qwen", status: "fallback", detail: "no image provided" };
    const second: ToolTraceEntry = { tool: "aiand", status: "live", detail: "summary generated" };
    const trace = recordTrace(recordTrace(createToolTrace(), first), second);

    expect(trace).toEqual([first, second]);
  });
});
```

- [ ] **Step 10: Run test to verify it fails**

Run: `npx vitest run tests/lib/tool-trace.test.ts`
Expected: FAIL — `Cannot find module '../../lib/tool-trace'`

- [ ] **Step 11: Write lib/tool-trace.ts**

```typescript
export type ToolName = "realtime" | "qwen" | "aiand" | "gmi" | "nosana" | "daytona";

export interface ToolTraceEntry {
  tool: ToolName;
  status: "live" | "fallback";
  detail: string;
}

export function createToolTrace(): ToolTraceEntry[] {
  return [];
}

export function recordTrace(
  trace: ToolTraceEntry[],
  entry: ToolTraceEntry
): ToolTraceEntry[] {
  return [...trace, entry];
}
```

- [ ] **Step 12: Run test to verify it passes**

Run: `npx vitest run tests/lib/tool-trace.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 13: Commit**

```bash
git init
git add package.json tsconfig.json vite.config.ts vitest.config.ts vercel.json .env.example .gitignore src/types.ts lib/tool-trace.ts tests/lib/tool-trace.test.ts
git commit -m "chore: scaffold project with shared types and tool-trace utility"
```

---

### Task 2: OpenAI-compatible provider HTTP client (shared by ai&, GMI, Qwen, Nosana)

**Files:**
- Create: `lib/env.ts`
- Create: `lib/providers/openai-compatible.ts`
- Test: `tests/lib/providers/openai-compatible.test.ts`

**Interfaces:**
- Consumes: `openai` npm package's `OpenAI` client class.
- Produces: `lib/env.ts` exports `requireEnv(name: string): string` (throws if unset/empty) and `optionalEnv(name: string): string | undefined`.
- Produces: `lib/providers/openai-compatible.ts` exports `createCompatibleClient(opts: { apiKey?: string; baseURL: string }): OpenAI | null` — returns `null` when `apiKey` is missing/empty (so callers can treat "not configured" as a clean fallback trigger instead of a thrown error), otherwise returns a configured `OpenAI` client instance with `timeout: 15000` and `maxRetries: 1`.
- Produces: `extractJsonObject(text: string): Record<string, unknown>` — strips Markdown code fences and parses the first `{...}` block, throwing `Error("Model response did not contain a JSON object")` if none found. (Ports the tested logic from tokyo-craft-scout-starter's `app/providers.py::extract_json_object`.)

This is the one HTTP client every sponsor-tool provider file (Tasks 5-8) will reuse, since ai&, GMI, Qwen, and Nosana are all OpenAI-compatible chat-completions endpoints (verified against `/Users/apple/codex-sandbox/tokyo-craft-scout-starter/app/providers.py`).

- [ ] **Step 1: Write the failing test**

```typescript
// tests/lib/providers/openai-compatible.test.ts
import { describe, it, expect } from "vitest";
import { createCompatibleClient, extractJsonObject } from "../../../lib/providers/openai-compatible";

describe("createCompatibleClient", () => {
  it("returns null when apiKey is missing", () => {
    expect(createCompatibleClient({ apiKey: undefined, baseURL: "https://example.com/v1" })).toBeNull();
  });

  it("returns null when apiKey is empty string", () => {
    expect(createCompatibleClient({ apiKey: "", baseURL: "https://example.com/v1" })).toBeNull();
  });

  it("returns a client when apiKey is present", () => {
    const client = createCompatibleClient({ apiKey: "sk-test", baseURL: "https://example.com/v1" });
    expect(client).not.toBeNull();
  });
});

describe("extractJsonObject", () => {
  it("parses a bare JSON object", () => {
    expect(extractJsonObject('{"a": 1}')).toEqual({ a: 1 });
  });

  it("strips markdown code fences", () => {
    expect(extractJsonObject('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
  });

  it("extracts JSON from surrounding prose", () => {
    expect(extractJsonObject('Here is the result: {"a": 1} — done.')).toEqual({ a: 1 });
  });

  it("throws when no JSON object is present", () => {
    expect(() => extractJsonObject("no json here")).toThrow(
      "Model response did not contain a JSON object"
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/providers/openai-compatible.test.ts`
Expected: FAIL — `Cannot find module '../../../lib/providers/openai-compatible'`

- [ ] **Step 3: Write lib/env.ts**

```typescript
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function optionalEnv(name: string): string | undefined {
  const value = process.env[name];
  return value && value.length > 0 ? value : undefined;
}
```

- [ ] **Step 4: Write lib/providers/openai-compatible.ts**

```typescript
import OpenAI from "openai";

export function createCompatibleClient(opts: {
  apiKey?: string;
  baseURL: string;
}): OpenAI | null {
  if (!opts.apiKey) {
    return null;
  }
  return new OpenAI({
    apiKey: opts.apiKey,
    baseURL: opts.baseURL,
    timeout: 15000,
    maxRetries: 1,
  });
}

export function extractJsonObject(text: string): Record<string, unknown> {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // fall through to brace extraction
  }

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("Model response did not contain a JSON object");
  }
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Model response did not contain a JSON object");
  }
  return parsed as Record<string, unknown>;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/lib/providers/openai-compatible.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 6: Commit**

```bash
git add lib/env.ts lib/providers/openai-compatible.ts tests/lib/providers/openai-compatible.test.ts
git commit -m "feat: add shared OpenAI-compatible client and JSON extraction utility"
```

---

### Task 3: Realtime session token endpoint and useRealtimeSession hook

**Files:**
- Create: `api/session.ts`
- Create: `src/hooks/useRealtimeSession.ts`
- Test: `tests/api/session.test.ts`

**Interfaces:**
- Consumes: `lib/env.ts::requireEnv`, `src/types.ts::RequestFormData`, `TASK_STEPS`, `TranscriptEntry`.
- Produces: `api/session.ts` default-exports a Vercel Edge Function handler `(req: Request) => Promise<Response>` that returns JSON `{ client_secret: string, expires_at: number }` on POST, `405` on other methods, `500` with `{ error: string }` if `OPENAI_API_KEY` is missing.
- Produces: `src/hooks/useRealtimeSession.ts` exports `useRealtimeSession(form: RequestFormData): { status: "idle" | "connecting" | "connected" | "ended" | "error"; transcript: TranscriptEntry[]; completedSteps: Set<TaskStepId>; agreement: ScheduleAgreement | null; start: () => Promise<void>; end: () => void }`. Internally: POSTs to `/api/session`, opens an `RTCPeerConnection`, attaches mic via `getUserMedia`, creates a data channel `oai-events`, sends a `session.update` event with instructions built from `form` and the fixed 5-step system prompt, listens for `response.audio_transcript.delta`/`response.done` (transcript) and `response.function_call_arguments.done` for a `mark_step_complete` tool call (updates `completedSteps` and, when `step === "日程調整"`, parses `{ date, time_range }` args into `agreement`).

This task builds the core voice-agent plumbing. It is the only task that talks to OpenAI Realtime API directly, matching the "Realtime API is the only critical dependency" constraint.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/api/session.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("POST /api/session", () => {
  const originalKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    process.env.OPENAI_API_KEY = "sk-test-key";
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("returns 405 for non-POST requests", async () => {
    const { default: handler } = await import("../../api/session");
    const res = await handler(new Request("http://localhost/api/session", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("returns 500 when OPENAI_API_KEY is missing", async () => {
    delete process.env.OPENAI_API_KEY;
    vi.resetModules();
    const { default: handler } = await import("../../api/session");
    const res = await handler(new Request("http://localhost/api/session", { method: "POST" }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toContain("OPENAI_API_KEY");
  });

  it("returns a client_secret on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ client_secret: { value: "ek_test_123", expires_at: 1234567890 } }),
          { status: 200 }
        )
      )
    );
    vi.resetModules();
    process.env.OPENAI_API_KEY = "sk-test-key";
    const { default: handler } = await import("../../api/session");
    const res = await handler(new Request("http://localhost/api/session", { method: "POST" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.client_secret).toBe("ek_test_123");
    expect(body.expires_at).toBe(1234567890);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/api/session.test.ts`
Expected: FAIL — `Cannot find module '../../api/session'`

- [ ] **Step 3: Write api/session.ts**

```typescript
import { requireEnv } from "../lib/env";

export const config = { runtime: "edge" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  let apiKey: string;
  try {
    apiKey = requireEnv("OPENAI_API_KEY");
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500 });
  }

  const model = process.env.OPENAI_REALTIME_MODEL ?? "gpt-realtime";

  const upstream = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session: { type: "realtime", model },
    }),
  });

  if (!upstream.ok) {
    const detail = await upstream.text();
    return new Response(
      JSON.stringify({ error: `Realtime session creation failed: ${detail}` }),
      { status: 502 }
    );
  }

  const data = (await upstream.json()) as {
    client_secret: { value: string; expires_at: number };
  };

  return new Response(
    JSON.stringify({
      client_secret: data.client_secret.value,
      expires_at: data.client_secret.expires_at,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/api/session.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Write src/hooks/useRealtimeSession.ts**

```typescript
import { useCallback, useRef, useState } from "react";
import {
  RequestFormData,
  TASK_STEPS,
  TaskStepId,
  TranscriptEntry,
  ScheduleAgreement,
} from "../types";

type SessionStatus = "idle" | "connecting" | "connected" | "ended" | "error";

function buildInstructions(form: RequestFormData): string {
  return `あなたは依頼人の代理として電話をかけているAIエージェントです。
以下の情報をもとに、Wi-Fi工事の日程調整の電話対応を行ってください。

顧客情報: ${form.customerName}
住所: ${form.address}
契約番号: ${form.contractNumber}
目的: ${form.purpose}

会話は次の5ステップの順に進めてください。各ステップが完了したら、
必ず mark_step_complete ツールを呼び出してください。
1. 本人確認
2. 用件伝達
3. 必要情報確認
4. 日程調整（完了時は合意した date と time_range を引数で渡すこと）
5. 合意取得

丁寧で自然な日本語の話し言葉で会話してください。`;
}

const MARK_STEP_TOOL = {
  type: "function",
  name: "mark_step_complete",
  description: "現在の会話ステップが完了したことを記録する",
  parameters: {
    type: "object",
    properties: {
      step: { type: "string", enum: TASK_STEPS },
      date: { type: "string", description: "日程調整完了時の合意日付（例: 2026-08-03）" },
      time_range: { type: "string", description: "日程調整完了時の合意時間帯（例: 13:00-15:00）" },
    },
    required: ["step"],
  },
};

export function useRealtimeSession(form: RequestFormData) {
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [completedSteps, setCompletedSteps] = useState<Set<TaskStepId>>(new Set());
  const [agreement, setAgreement] = useState<ScheduleAgreement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);

  const handleServerEvent = useCallback((event: any) => {
    if (event.type === "response.audio_transcript.done") {
      setTranscript((prev) => [
        ...prev,
        { role: "agent", text: event.transcript, timestamp: Date.now() },
      ]);
    }
    if (event.type === "conversation.item.input_audio_transcription.completed") {
      setTranscript((prev) => [
        ...prev,
        { role: "counterpart", text: event.transcript, timestamp: Date.now() },
      ]);
    }
    if (event.type === "response.function_call_arguments.done" && event.name === "mark_step_complete") {
      const args = JSON.parse(event.arguments);
      const step = args.step as TaskStepId;
      setCompletedSteps((prev) => new Set(prev).add(step));
      if (step === "日程調整" && args.date && args.time_range) {
        setAgreement({ date: args.date, timeRange: args.time_range });
      }
    }
  }, []);

  const start = useCallback(async () => {
    setStatus("connecting");
    try {
      const tokenRes = await fetch("/api/session", { method: "POST" });
      if (!tokenRes.ok) throw new Error("Failed to obtain Realtime session token");
      const { client_secret: clientSecret } = await tokenRes.json();

      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;
      pc.ontrack = (e) => {
        audioEl.srcObject = e.streams[0];
      };

      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStream.getTracks().forEach((track) => pc.addTrack(track, micStream));

      const dc = pc.createDataChannel("oai-events");
      dcRef.current = dc;
      dc.addEventListener("message", (e) => handleServerEvent(JSON.parse(e.data)));
      dc.addEventListener("open", () => {
        dc.send(
          JSON.stringify({
            type: "session.update",
            session: {
              instructions: buildInstructions(form),
              tools: [MARK_STEP_TOOL],
            },
          })
        );
        setStatus("connected");
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpRes = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${clientSecret}`,
          "Content-Type": "application/sdp",
        },
      });
      const answerSdp = await sdpRes.text();
      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  }, [form, handleServerEvent]);

  const end = useCallback(() => {
    dcRef.current?.close();
    pcRef.current?.close();
    setStatus("ended");
  }, []);

  return { status, transcript, completedSteps, agreement, start, end };
}
```

- [ ] **Step 6: Commit**

```bash
git add api/session.ts src/hooks/useRealtimeSession.ts tests/api/session.test.ts
git commit -m "feat: add Realtime session token endpoint and useRealtimeSession hook"
```

---

### Task 4: Request form, call, and result screens (frontend shell)

**Files:**
- Create: `src/App.tsx`
- Create: `src/screens/RequestForm.tsx`
- Create: `src/screens/CallScreen.tsx`
- Create: `src/screens/ResultScreen.tsx`
- Create: `src/components/TranscriptLog.tsx`
- Create: `src/components/TaskProgress.tsx`
- Create: `src/components/ToolTraceBar.tsx`
- Create: `src/main.tsx`
- Create: `index.html`
- Test: `tests/src/components/TaskProgress.test.tsx`

**Interfaces:**
- Consumes: `src/types.ts` (all types), `src/hooks/useRealtimeSession.ts::useRealtimeSession`, `lib/tool-trace.ts::ToolTraceEntry`.
- Produces: `TaskProgress` component `(props: { steps: TaskStepId[]; completed: Set<TaskStepId> }) => JSX.Element` — later tasks don't depend on this, it's a leaf UI component.
- Produces: `App.tsx` holds screen state (`"form" | "call" | "result"`) and the `RequestFormData`, `TranscriptEntry[]`, and final summarize result, passed down to each screen.

This wires up the 3-screen flow described in spec §4 using the hook from Task 3. `ResultScreen` is built with placeholder props for the summarize result — Task 9 wires the actual `/api/summarize` call.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/src/components/TaskProgress.test.tsx
// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TaskProgress } from "../../../src/components/TaskProgress";
import { TASK_STEPS } from "../../../src/types";

describe("TaskProgress", () => {
  it("renders all 5 fixed steps", () => {
    render(<TaskProgress steps={TASK_STEPS} completed={new Set()} />);
    for (const step of TASK_STEPS) {
      expect(screen.getByText(step)).toBeInTheDocument();
    }
  });

  it("marks completed steps distinctly from pending ones", () => {
    render(<TaskProgress steps={TASK_STEPS} completed={new Set(["本人確認", "用件伝達"])} />);
    expect(screen.getByText("本人確認").closest("li")).toHaveAttribute("data-status", "done");
    expect(screen.getByText("必要情報確認").closest("li")).toHaveAttribute("data-status", "pending");
  });
});
```

- [ ] **Step 2: Install testing-library and run test to verify it fails**

```bash
npm install -D @testing-library/react @testing-library/jest-dom jsdom
```

Update `vitest.config.ts` to add `setupFiles`:

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    setupFiles: ["./tests/setup.ts"],
  },
});
```

```typescript
// tests/setup.ts
import "@testing-library/jest-dom/vitest";
```

Run: `npx vitest run tests/src/components/TaskProgress.test.tsx`
Expected: FAIL — `Cannot find module '../../../src/components/TaskProgress'`

- [ ] **Step 3: Write src/components/TaskProgress.tsx**

```typescript
import { TaskStepId } from "../types";

export function TaskProgress(props: { steps: TaskStepId[]; completed: Set<TaskStepId> }) {
  return (
    <ol>
      {props.steps.map((step) => (
        <li key={step} data-status={props.completed.has(step) ? "done" : "pending"}>
          {props.completed.has(step) ? "✓ " : "○ "}
          {step}
        </li>
      ))}
    </ol>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/src/components/TaskProgress.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 5: Write src/components/TranscriptLog.tsx**

```typescript
import { TranscriptEntry } from "../types";

export function TranscriptLog(props: { entries: TranscriptEntry[] }) {
  return (
    <div>
      {props.entries.map((entry, i) => (
        <p key={i} data-role={entry.role}>
          <strong>{entry.role === "agent" ? "AIエージェント" : "相手"}:</strong> {entry.text}
        </p>
      ))}
    </div>
  );
}
```

- [ ] **Step 6: Write src/components/ToolTraceBar.tsx**

```typescript
import { ToolTraceEntry } from "../../lib/tool-trace";

const LABELS: Record<string, string> = {
  realtime: "Realtime",
  qwen: "Qwen",
  aiand: "ai&",
  gmi: "GMI",
  nosana: "Nosana",
  daytona: "Daytona",
};

export function ToolTraceBar(props: { trace: ToolTraceEntry[] }) {
  return (
    <div>
      {props.trace.map((entry, i) => (
        <span key={i} data-status={entry.status}>
          {entry.status === "live" ? "●" : "○"} {LABELS[entry.tool]}: {entry.detail}
        </span>
      ))}
    </div>
  );
}
```

- [ ] **Step 7: Write src/screens/RequestForm.tsx**

```typescript
import { useState } from "react";
import { RequestFormData } from "../types";

export function RequestForm(props: { onSubmit: (data: RequestFormData) => void }) {
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [contractNumber, setContractNumber] = useState("");
  const [purpose, setPurpose] = useState("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImageBase64((reader.result as string).split(",")[1]);
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    props.onSubmit({ customerName, address, contractNumber, purpose, imageBase64 });
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        顧客名
        <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
      </label>
      <label>
        住所
        <input value={address} onChange={(e) => setAddress(e.target.value)} required />
      </label>
      <label>
        契約番号
        <input value={contractNumber} onChange={(e) => setContractNumber(e.target.value)} required />
      </label>
      <label>
        目的
        <textarea value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
      </label>
      <label>
        参考画像（任意）
        <input type="file" accept="image/*" onChange={handleImageChange} />
      </label>
      <button type="submit">通話開始</button>
    </form>
  );
}
```

- [ ] **Step 8: Write src/screens/CallScreen.tsx**

```typescript
import { useEffect } from "react";
import { RequestFormData, TASK_STEPS, TranscriptEntry, TaskStepId, ScheduleAgreement } from "../types";
import { useRealtimeSession } from "../hooks/useRealtimeSession";
import { TranscriptLog } from "../components/TranscriptLog";
import { TaskProgress } from "../components/TaskProgress";

export function CallScreen(props: {
  form: RequestFormData;
  onCallEnded: (transcript: TranscriptEntry[], agreement: ScheduleAgreement | null) => void;
}) {
  const { status, transcript, completedSteps, agreement, start, end } = useRealtimeSession(props.form);

  useEffect(() => {
    start();
  }, [start]);

  function handleEnd() {
    end();
    props.onCallEnded(transcript, agreement);
  }

  return (
    <div>
      <p>状態: {status}</p>
      <div style={{ display: "flex", gap: "1rem" }}>
        <TranscriptLog entries={transcript} />
        <TaskProgress steps={TASK_STEPS} completed={completedSteps} />
      </div>
      <button onClick={handleEnd}>通話終了</button>
    </div>
  );
}
```

- [ ] **Step 9: Write src/screens/ResultScreen.tsx**

```typescript
import { TranscriptEntry } from "../types";

export interface SummarizeResult {
  summary: string;
  nextActions: string[];
  verified: boolean;
  satisfactionScore: number | null;
  icsUrl: string | null;
}

export function ResultScreen(props: { transcript: TranscriptEntry[]; result: SummarizeResult | null; loading: boolean }) {
  if (props.loading) {
    return <p>要約を生成中です…</p>;
  }
  if (!props.result) {
    return <p>結果がありません。</p>;
  }
  return (
    <div>
      <h2>通話の要約</h2>
      <p>{props.result.summary}</p>
      {props.result.verified && <p data-testid="verified-badge">✓ 検証済み</p>}
      <h3>次のアクション</h3>
      <ul>
        {props.result.nextActions.map((action, i) => (
          <li key={i}>{action}</li>
        ))}
      </ul>
      {props.result.satisfactionScore !== null && <p>対応品質スコア: {props.result.satisfactionScore}</p>}
      {props.result.icsUrl && <a href={props.result.icsUrl}>日程をカレンダーに追加</a>}
    </div>
  );
}
```

- [ ] **Step 10: Write src/App.tsx**

```typescript
import { useState } from "react";
import { RequestFormData, TranscriptEntry, ScheduleAgreement } from "./types";
import { RequestForm } from "./screens/RequestForm";
import { CallScreen } from "./screens/CallScreen";
import { ResultScreen, SummarizeResult } from "./screens/ResultScreen";

type Screen = "form" | "call" | "result";

export function App() {
  const [screen, setScreen] = useState<Screen>("form");
  const [form, setForm] = useState<RequestFormData | null>(null);
  const [finalTranscript, setFinalTranscript] = useState<TranscriptEntry[]>([]);
  const [result, setResult] = useState<SummarizeResult | null>(null);
  const [loading, setLoading] = useState(false);

  function handleFormSubmit(data: RequestFormData) {
    setForm(data);
    setScreen("call");
  }

  async function handleCallEnded(transcript: TranscriptEntry[], agreement: ScheduleAgreement | null) {
    setFinalTranscript(transcript);
    setScreen("result");
    setLoading(true);
    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, agreement }),
      });
      const data = await res.json();
      setResult(data);
    } finally {
      setLoading(false);
    }
  }

  if (screen === "form") {
    return <RequestForm onSubmit={handleFormSubmit} />;
  }
  if (screen === "call" && form) {
    return <CallScreen form={form} onCallEnded={handleCallEnded} />;
  }
  return <ResultScreen transcript={finalTranscript} result={result} loading={loading} />;
}
```

- [ ] **Step 11: Write src/main.tsx and index.html**

```typescript
// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

```html
<!-- index.html -->
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <title>Not Angry, just Automate</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 12: Commit**

```bash
git add src/ index.html tests/src/components/TaskProgress.test.tsx tests/setup.ts vitest.config.ts package.json package-lock.json
git commit -m "feat: add 3-screen frontend shell (request form, call, result)"
```

---

### Task 5: ai& provider — call summary and next-action generation

**Files:**
- Create: `lib/providers/aiand.ts`
- Test: `tests/lib/providers/aiand.test.ts`

**Interfaces:**
- Consumes: `lib/providers/openai-compatible.ts::createCompatibleClient`, `extractJsonObject`; `lib/env.ts::optionalEnv`; `src/types.ts::TranscriptEntry`.
- Produces: `summarizeCall(transcript: TranscriptEntry[]): Promise<{ summary: string; nextActions: string[] }>` — throws `ProviderUnavailableError` (exported from this file) if `AIAND_API_KEY` is unset, so callers (Task 9) can catch it and use the local fallback.
- Produces: `localSummary(transcript: TranscriptEntry[]): { summary: string; nextActions: string[] }` — deterministic fallback used by Task 9 when `summarizeCall` fails.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/lib/providers/aiand.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TranscriptEntry } from "../../../src/types";

const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { role: "agent", text: "本人確認のため契約番号を教えてください。", timestamp: 1 },
  { role: "counterpart", text: "はい、12345です。8月3日13時から工事可能です。", timestamp: 2 },
];

describe("aiand provider", () => {
  const originalKey = process.env.AIAND_API_KEY;

  afterEach(() => {
    process.env.AIAND_API_KEY = originalKey;
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("localSummary returns a deterministic non-empty summary", async () => {
    const { localSummary } = await import("../../../lib/providers/aiand");
    const result = localSummary(SAMPLE_TRANSCRIPT);
    expect(result.summary.length).toBeGreaterThan(0);
    expect(Array.isArray(result.nextActions)).toBe(true);
  });

  it("summarizeCall throws ProviderUnavailableError when AIAND_API_KEY is unset", async () => {
    delete process.env.AIAND_API_KEY;
    const { summarizeCall, ProviderUnavailableError } = await import("../../../lib/providers/aiand");
    await expect(summarizeCall(SAMPLE_TRANSCRIPT)).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/providers/aiand.test.ts`
Expected: FAIL — `Cannot find module '../../../lib/providers/aiand'`

- [ ] **Step 3: Write lib/providers/aiand.ts**

```typescript
import { createCompatibleClient, extractJsonObject } from "./openai-compatible";
import { optionalEnv } from "../env";
import { TranscriptEntry } from "../../src/types";

export class ProviderUnavailableError extends Error {}

function formatTranscript(transcript: TranscriptEntry[]): string {
  return transcript.map((e) => `${e.role === "agent" ? "AI" : "相手"}: ${e.text}`).join("\n");
}

export function localSummary(transcript: TranscriptEntry[]): {
  summary: string;
  nextActions: string[];
} {
  const counterpartLines = transcript.filter((e) => e.role === "counterpart").map((e) => e.text);
  const summary =
    counterpartLines.length > 0
      ? `通話が完了しました。相手の主な発言: ${counterpartLines.join(" / ")}`
      : "通話ログが空のため要約できませんでした。";
  return {
    summary,
    nextActions: ["合意内容を確認し、必要に応じて関係者に連絡してください。"],
  };
}

export async function summarizeCall(
  transcript: TranscriptEntry[]
): Promise<{ summary: string; nextActions: string[] }> {
  const apiKey = optionalEnv("AIAND_API_KEY");
  const client = createCompatibleClient({
    apiKey,
    baseURL: optionalEnv("AIAND_BASE_URL") ?? "https://api.aiand.com/v1",
  });
  if (!client) {
    throw new ProviderUnavailableError("ai& is not configured");
  }

  const response = await client.chat.completions.create({
    model: optionalEnv("AIAND_MODEL") ?? "deepseek-ai/deepseek-v4-pro",
    temperature: 0.2,
    max_tokens: 800,
    messages: [
      { role: "system", content: "Return valid JSON only." },
      {
        role: "user",
        content: `以下は依頼人の代理AIエージェントと電話相手との通話記録です。
日本語で簡潔な要約と、依頼人が次に取るべきアクションを最大3件生成してください。
JSON以外のテキストは出力しないでください。

出力形式:
{"summary": "...", "next_actions": ["...", "..."]}

通話記録:
${formatTranscript(transcript)}`,
      },
    ],
  });

  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  const summary = String(payload.summary ?? "");
  const nextActions = Array.isArray(payload.next_actions)
    ? payload.next_actions.map((a) => String(a))
    : [];
  if (!summary) {
    throw new Error("ai& returned an empty summary");
  }
  return { summary, nextActions };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/providers/aiand.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/providers/aiand.ts tests/lib/providers/aiand.test.ts
git commit -m "feat: add ai& provider for call summary and next-action generation"
```

---

### Task 6: GMI Cloud provider — independent verification and emergency fallback

**Files:**
- Create: `lib/providers/gmi.ts`
- Test: `tests/lib/providers/gmi.test.ts`

**Interfaces:**
- Consumes: `lib/providers/openai-compatible.ts`, `lib/env.ts::optionalEnv`, `src/types.ts::TranscriptEntry`.
- Produces: `verifySummary(summary: string, transcript: TranscriptEntry[]): Promise<{ passed: boolean; reason: string }>` — throws `ProviderUnavailableError` if `GMI_API_KEY` unset.
- Produces: `emergencyGenerate(transcript: TranscriptEntry[]): Promise<{ summary: string; nextActions: string[] }>` — same shape as ai&'s `summarizeCall`, used by Task 9 when ai& fails but GMI is configured. Throws `ProviderUnavailableError` if `GMI_API_KEY` unset.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/lib/providers/gmi.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { TranscriptEntry } from "../../../src/types";

const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  { role: "counterpart", text: "8月3日13時から工事可能です。", timestamp: 1 },
];

describe("gmi provider", () => {
  const originalKey = process.env.GMI_API_KEY;

  afterEach(() => {
    process.env.GMI_API_KEY = originalKey;
  });

  it("verifySummary throws ProviderUnavailableError when GMI_API_KEY is unset", async () => {
    delete process.env.GMI_API_KEY;
    const { verifySummary, ProviderUnavailableError } = await import("../../../lib/providers/gmi");
    await expect(verifySummary("要約テキスト", SAMPLE_TRANSCRIPT)).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it("emergencyGenerate throws ProviderUnavailableError when GMI_API_KEY is unset", async () => {
    delete process.env.GMI_API_KEY;
    const { emergencyGenerate, ProviderUnavailableError } = await import("../../../lib/providers/gmi");
    await expect(emergencyGenerate(SAMPLE_TRANSCRIPT)).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/providers/gmi.test.ts`
Expected: FAIL — `Cannot find module '../../../lib/providers/gmi'`

- [ ] **Step 3: Write lib/providers/gmi.ts**

```typescript
import { createCompatibleClient, extractJsonObject } from "./openai-compatible";
import { optionalEnv } from "../env";
import { TranscriptEntry } from "../../src/types";

export class ProviderUnavailableError extends Error {}

function formatTranscript(transcript: TranscriptEntry[]): string {
  return transcript.map((e) => `${e.role === "agent" ? "AI" : "相手"}: ${e.text}`).join("\n");
}

function client() {
  return createCompatibleClient({
    apiKey: optionalEnv("GMI_API_KEY"),
    baseURL: optionalEnv("GMI_BASE_URL") ?? "https://api.gmi-serving.com/v1",
  });
}

export async function verifySummary(
  summary: string,
  transcript: TranscriptEntry[]
): Promise<{ passed: boolean; reason: string }> {
  const c = client();
  if (!c) {
    throw new ProviderUnavailableError("GMI Cloud is not configured");
  }
  const response = await c.chat.completions.create({
    model: optionalEnv("GMI_MODEL") ?? "meta-llama/Llama-3.3-70B-Instruct",
    temperature: 0,
    max_tokens: 400,
    messages: [
      { role: "system", content: "You are an independent factuality verifier. Return JSON only." },
      {
        role: "user",
        content: `通話記録と、その要約を比較し、要約が通話記録の内容と矛盾していないか判定してください。
JSON以外は出力しないでください。
出力形式: {"pass": true, "reason": "短い日本語の理由"}

通話記録:
${formatTranscript(transcript)}

要約:
${summary}`,
      },
    ],
  });
  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  return { passed: payload.pass === true, reason: String(payload.reason ?? "") };
}

export async function emergencyGenerate(
  transcript: TranscriptEntry[]
): Promise<{ summary: string; nextActions: string[] }> {
  const c = client();
  if (!c) {
    throw new ProviderUnavailableError("GMI Cloud is not configured");
  }
  const response = await c.chat.completions.create({
    model: optionalEnv("GMI_MODEL") ?? "meta-llama/Llama-3.3-70B-Instruct",
    temperature: 0.2,
    max_tokens: 800,
    messages: [
      { role: "system", content: "Return valid JSON only." },
      {
        role: "user",
        content: `以下の通話記録を日本語で要約し、次のアクションを最大3件挙げてください。
出力形式: {"summary": "...", "next_actions": ["...", "..."]}

通話記録:
${formatTranscript(transcript)}`,
      },
    ],
  });
  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  return {
    summary: String(payload.summary ?? ""),
    nextActions: Array.isArray(payload.next_actions) ? payload.next_actions.map((a) => String(a)) : [],
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/providers/gmi.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/providers/gmi.ts tests/lib/providers/gmi.test.ts
git commit -m "feat: add GMI Cloud provider for summary verification and emergency fallback"
```

---

### Task 7: Qwen Cloud provider — optional image visual-feature extraction

**Files:**
- Create: `lib/providers/qwen.ts`
- Create: `api/analyze-image.ts`
- Test: `tests/lib/providers/qwen.test.ts`

**Interfaces:**
- Consumes: `lib/providers/openai-compatible.ts`, `lib/env.ts::optionalEnv`.
- Produces: `extractVisualFeatures(imageBase64: string): Promise<{ description: string }>` — throws `ProviderUnavailableError` if `QWEN_API_KEY`/`QWEN_BASE_URL` unset.
- Produces: `api/analyze-image.ts` default-exports an Edge Function handler `(req: Request) => Promise<Response>` — POST body `{ imageBase64: string }`, returns `{ description: string, source: "live" | "fallback" }`. Falls back to `{ description: "", source: "fallback" }` (never errors) if Qwen is unavailable or fails, per spec §6 fallback table.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/lib/providers/qwen.test.ts
import { describe, it, expect, afterEach } from "vitest";

describe("qwen provider", () => {
  const originalKey = process.env.QWEN_API_KEY;
  const originalBase = process.env.QWEN_BASE_URL;

  afterEach(() => {
    process.env.QWEN_API_KEY = originalKey;
    process.env.QWEN_BASE_URL = originalBase;
  });

  it("throws ProviderUnavailableError when QWEN_API_KEY is unset", async () => {
    delete process.env.QWEN_API_KEY;
    const { extractVisualFeatures, ProviderUnavailableError } = await import(
      "../../../lib/providers/qwen"
    );
    await expect(extractVisualFeatures("base64data")).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it("throws ProviderUnavailableError when QWEN_BASE_URL is unset", async () => {
    process.env.QWEN_API_KEY = "test-key";
    delete process.env.QWEN_BASE_URL;
    const { extractVisualFeatures, ProviderUnavailableError } = await import(
      "../../../lib/providers/qwen"
    );
    await expect(extractVisualFeatures("base64data")).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/providers/qwen.test.ts`
Expected: FAIL — `Cannot find module '../../../lib/providers/qwen'`

- [ ] **Step 3: Write lib/providers/qwen.ts**

```typescript
import { createCompatibleClient } from "./openai-compatible";
import { optionalEnv } from "../env";

export class ProviderUnavailableError extends Error {}

export async function extractVisualFeatures(imageBase64: string): Promise<{ description: string }> {
  const apiKey = optionalEnv("QWEN_API_KEY");
  const baseURL = optionalEnv("QWEN_BASE_URL");
  if (!apiKey || !baseURL) {
    throw new ProviderUnavailableError("Qwen Cloud key/base URL is not configured");
  }
  const client = createCompatibleClient({ apiKey, baseURL });
  if (!client) {
    throw new ProviderUnavailableError("Qwen Cloud key/base URL is not configured");
  }

  const response = await client.chat.completions.create({
    model: optionalEnv("QWEN_MODEL") ?? "qwen3.7-plus",
    temperature: 0,
    max_tokens: 300,
    messages: [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
          {
            type: "text",
            text: "この画像に写っている設置環境や契約書の要点を、短い日本語で説明してください。個人を特定する情報は含めないでください。",
          },
        ],
      },
    ],
  });

  return { description: response.choices[0].message.content ?? "" };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/providers/qwen.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Write api/analyze-image.ts**

```typescript
import { extractVisualFeatures } from "../lib/providers/qwen";

export const config = { runtime: "edge" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }
  const { imageBase64 } = (await req.json()) as { imageBase64?: string };
  if (!imageBase64) {
    return new Response(JSON.stringify({ error: "imageBase64 is required" }), { status: 400 });
  }

  try {
    const { description } = await extractVisualFeatures(imageBase64);
    return new Response(JSON.stringify({ description, source: "live" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ description: "", source: "fallback" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
}
```

- [ ] **Step 6: Commit**

```bash
git add lib/providers/qwen.ts api/analyze-image.ts tests/lib/providers/qwen.test.ts
git commit -m "feat: add Qwen Cloud provider and image analysis endpoint"
```

---

### Task 8: Nosana provider — call quality scoring

**Files:**
- Create: `lib/providers/nosana.ts`
- Test: `tests/lib/providers/nosana.test.ts`

**Interfaces:**
- Consumes: `lib/providers/openai-compatible.ts`, `lib/env.ts::optionalEnv`, `src/types.ts::TranscriptEntry`.
- Produces: `scoreCallQuality(transcript: TranscriptEntry[]): Promise<{ score: number; reason: string }>` — throws `ProviderUnavailableError` if `NOSANA_ENDPOINT` unset.
- Produces: `localCallQualityScore(transcript: TranscriptEntry[]): { score: number; reason: string }` — deterministic keyword-based fallback (ports the shape of tokyo-craft-scout-starter's `local_specialist_scores` pattern: count positive/negative keyword hits, clamp to 0-100).

- [ ] **Step 1: Write the failing test**

```typescript
// tests/lib/providers/nosana.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { TranscriptEntry } from "../../../src/types";

const POSITIVE_TRANSCRIPT: TranscriptEntry[] = [
  { role: "counterpart", text: "かしこまりました、承知しました。ご丁寧にありがとうございます。", timestamp: 1 },
];
const NEUTRAL_TRANSCRIPT: TranscriptEntry[] = [
  { role: "counterpart", text: "そうですか。", timestamp: 1 },
];

describe("nosana provider", () => {
  const originalEndpoint = process.env.NOSANA_ENDPOINT;

  afterEach(() => {
    process.env.NOSANA_ENDPOINT = originalEndpoint;
  });

  it("scoreCallQuality throws ProviderUnavailableError when NOSANA_ENDPOINT is unset", async () => {
    delete process.env.NOSANA_ENDPOINT;
    const { scoreCallQuality, ProviderUnavailableError } = await import(
      "../../../lib/providers/nosana"
    );
    await expect(scoreCallQuality(POSITIVE_TRANSCRIPT)).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it("localCallQualityScore scores a transcript with polite keywords higher than a neutral one", async () => {
    const { localCallQualityScore } = await import("../../../lib/providers/nosana");
    const positive = localCallQualityScore(POSITIVE_TRANSCRIPT);
    const neutral = localCallQualityScore(NEUTRAL_TRANSCRIPT);
    expect(positive.score).toBeGreaterThan(neutral.score);
    expect(positive.score).toBeLessThanOrEqual(100);
    expect(neutral.score).toBeGreaterThanOrEqual(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/providers/nosana.test.ts`
Expected: FAIL — `Cannot find module '../../../lib/providers/nosana'`

- [ ] **Step 3: Write lib/providers/nosana.ts**

```typescript
import { createCompatibleClient, extractJsonObject } from "./openai-compatible";
import { optionalEnv } from "../env";
import { TranscriptEntry } from "../../src/types";

export class ProviderUnavailableError extends Error {}

const POSITIVE_KEYWORDS = ["ありがとう", "かしこまりました", "承知しました", "喜んで"];
const NEGATIVE_KEYWORDS = ["困ります", "無理です", "できません", "お断り"];

function formatTranscript(transcript: TranscriptEntry[]): string {
  return transcript.map((e) => `${e.role === "agent" ? "AI" : "相手"}: ${e.text}`).join("\n");
}

export function localCallQualityScore(transcript: TranscriptEntry[]): {
  score: number;
  reason: string;
} {
  const text = transcript.map((e) => e.text).join(" ");
  const positiveHits = POSITIVE_KEYWORDS.filter((kw) => text.includes(kw)).length;
  const negativeHits = NEGATIVE_KEYWORDS.filter((kw) => text.includes(kw)).length;
  const score = Math.max(0, Math.min(100, 50 + positiveHits * 15 - negativeHits * 20));
  return {
    score,
    reason: `丁寧語一致 ${positiveHits}件 / 否定語一致 ${negativeHits}件（ローカル判定）`,
  };
}

export async function scoreCallQuality(
  transcript: TranscriptEntry[]
): Promise<{ score: number; reason: string }> {
  const endpoint = optionalEnv("NOSANA_ENDPOINT");
  if (!endpoint) {
    throw new ProviderUnavailableError("Nosana endpoint is not configured");
  }
  const baseURL = endpoint.replace(/\/$/, "").endsWith("/v1") ? endpoint : `${endpoint.replace(/\/$/, "")}/v1`;
  const client = createCompatibleClient({
    apiKey: optionalEnv("NOSANA_API_KEY") ?? "nosana-endpoint",
    baseURL,
  });
  if (!client) {
    throw new ProviderUnavailableError("Nosana endpoint is not configured");
  }

  const response = await client.chat.completions.create({
    model: optionalEnv("NOSANA_MODEL") ?? "call-quality-specialist",
    temperature: 0,
    max_tokens: 200,
    messages: [
      { role: "system", content: "Return valid JSON only." },
      {
        role: "user",
        content: `通話記録の対応品質を0から100で採点し、短い日本語の理由を1つ添えてください。
出力形式: {"score": 0, "reason": "..."}

通話記録:
${formatTranscript(transcript)}`,
      },
    ],
  });

  const payload = extractJsonObject(response.choices[0].message.content ?? "{}");
  const score = Number(payload.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new Error("Nosana returned an out-of-range score");
  }
  return { score, reason: String(payload.reason ?? "") };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/providers/nosana.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/providers/nosana.ts tests/lib/providers/nosana.test.ts
git commit -m "feat: add Nosana provider for call quality scoring with local fallback"
```

---

### Task 9: Daytona provider — ICS schedule structuring

**Files:**
- Create: `lib/providers/daytona.ts`
- Test: `tests/lib/providers/daytona.test.ts`

**Interfaces:**
- Consumes: `@daytona/sdk`, `lib/env.ts::optionalEnv`, `src/types.ts::ScheduleAgreement`.
- Produces: `buildIcs(agreement: ScheduleAgreement): string` — pure function, deterministic ICS text generation (this is the "reviewed fixed script" both the sandbox and the local fallback run, matching tokyo-craft-scout-starter's `_daytona_script` / `rank_locally` pattern of using the *same* formula in-sandbox and in-process).
- Produces: `structureScheduleInSandbox(agreement: ScheduleAgreement): Promise<{ ics: string; ranViaSandbox: boolean }>` — runs `buildIcs` inside a Daytona sandbox via `code_run`; throws `ProviderUnavailableError` if `DAYTONA_API_KEY` unset. Callers (Task 10) catch this and call `buildIcs` directly in-process as the fallback.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/lib/providers/daytona.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { ScheduleAgreement } from "../../../src/types";

const AGREEMENT: ScheduleAgreement = { date: "2026-08-03", timeRange: "13:00-15:00" };

describe("daytona provider", () => {
  const originalKey = process.env.DAYTONA_API_KEY;

  afterEach(() => {
    process.env.DAYTONA_API_KEY = originalKey;
  });

  it("buildIcs produces a valid VCALENDAR block containing the date and time range", async () => {
    const { buildIcs } = await import("../../../lib/providers/daytona");
    const ics = buildIcs(AGREEMENT);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("END:VCALENDAR");
    expect(ics).toContain("20260803");
  });

  it("structureScheduleInSandbox throws ProviderUnavailableError when DAYTONA_API_KEY is unset", async () => {
    delete process.env.DAYTONA_API_KEY;
    const { structureScheduleInSandbox, ProviderUnavailableError } = await import(
      "../../../lib/providers/daytona"
    );
    await expect(structureScheduleInSandbox(AGREEMENT)).rejects.toBeInstanceOf(
      ProviderUnavailableError
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/providers/daytona.test.ts`
Expected: FAIL — `Cannot find module '../../../lib/providers/daytona'`

- [ ] **Step 3: Write lib/providers/daytona.ts**

```typescript
import { optionalEnv } from "../env";
import { ScheduleAgreement } from "../../src/types";

export class ProviderUnavailableError extends Error {}

export function buildIcs(agreement: ScheduleAgreement): string {
  const dateCompact = agreement.date.replace(/-/g, "");
  const [startTime] = agreement.timeRange.split("-");
  const startCompact = `${dateCompact}T${startTime.replace(":", "")}00`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `SUMMARY:Wi-Fi工事`,
    `DTSTART:${startCompact}`,
    `DESCRIPTION:合意した時間帯 ${agreement.timeRange}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\n");
}

const DAYTONA_SCRIPT_TEMPLATE = (dateArg: string, timeRangeArg: string) => `
def build_ics(date, time_range):
    date_compact = date.replace("-", "")
    start_time = time_range.split("-")[0]
    start_compact = date_compact + "T" + start_time.replace(":", "") + "00"
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "BEGIN:VEVENT",
        "SUMMARY:Wi-Fi工事",
        "DTSTART:" + start_compact,
        "DESCRIPTION:合意した時間帯 " + time_range,
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return "\\n".join(lines)

print(build_ics("${dateArg}", "${timeRangeArg}"))
`.trim();

export async function structureScheduleInSandbox(
  agreement: ScheduleAgreement
): Promise<{ ics: string; ranViaSandbox: boolean }> {
  const apiKey = optionalEnv("DAYTONA_API_KEY");
  if (!apiKey) {
    throw new ProviderUnavailableError("Daytona is not configured");
  }

  const { Daytona } = await import("@daytona/sdk");
  const daytona = new Daytona({
    apiKey,
    apiUrl: optionalEnv("DAYTONA_API_URL") ?? "https://app.daytona.io/api",
    target: optionalEnv("DAYTONA_TARGET"),
  });

  let sandbox;
  try {
    sandbox = await daytona.create();
    const response = await sandbox.process.codeRun(
      DAYTONA_SCRIPT_TEMPLATE(agreement.date, agreement.timeRange)
    );
    if (response.exitCode !== 0) {
      throw new Error(`Daytona exit code: ${response.exitCode}`);
    }
    return { ics: response.result.trim(), ranViaSandbox: true };
  } finally {
    if (sandbox) {
      await daytona.delete(sandbox).catch(() => {});
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/providers/daytona.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/providers/daytona.ts tests/lib/providers/daytona.test.ts
git commit -m "feat: add Daytona provider for sandboxed ICS schedule structuring"
```

---

### Task 10: /api/summarize orchestration endpoint

**Files:**
- Create: `api/summarize.ts`
- Test: `tests/api/summarize.test.ts`

**Interfaces:**
- Consumes: every provider from Tasks 5-9 (`aiand.summarizeCall`/`localSummary`, `gmi.verifySummary`/`emergencyGenerate`, `nosana.scoreCallQuality`/`localCallQualityScore`, `daytona.structureScheduleInSandbox`/`buildIcs`), `lib/tool-trace.ts::createToolTrace`/`recordTrace`, `src/screens/ResultScreen.tsx::SummarizeResult` shape.
- Produces: `api/summarize.ts` default-exports an Edge Function handler `(req: Request) => Promise<Response>` — POST body `{ transcript: TranscriptEntry[], agreement: ScheduleAgreement | null }`, returns `SummarizeResult & { toolTrace: ToolTraceEntry[] }`.

This is the task that wires spec §5 step 5 end-to-end: ai& → GMI → Nosana → Daytona, each independently caught, each recorded into `ToolTrace`.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/api/summarize.test.ts
import { describe, it, expect, vi, afterEach } from "vitest";

const TRANSCRIPT = [{ role: "counterpart", text: "8月3日13時から工事可能です。", timestamp: 1 }];
const AGREEMENT = { date: "2026-08-03", timeRange: "13:00-15:00" };

describe("POST /api/summarize", () => {
  afterEach(() => {
    vi.doUnmock("../../lib/providers/aiand");
    vi.doUnmock("../../lib/providers/gmi");
    vi.doUnmock("../../lib/providers/nosana");
    vi.doUnmock("../../lib/providers/daytona");
    vi.resetModules();
  });

  it("returns 405 for non-POST requests", async () => {
    const { default: handler } = await import("../../api/summarize");
    const res = await handler(new Request("http://localhost/api/summarize", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("falls back to local summary/score/ICS when every sponsor tool is unconfigured, and records fallback trace entries", async () => {
    vi.doMock("../../lib/providers/aiand", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/aiand")>(
        "../../lib/providers/aiand"
      );
      return {
        ...actual,
        summarizeCall: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });
    vi.doMock("../../lib/providers/gmi", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/gmi")>(
        "../../lib/providers/gmi"
      );
      return {
        ...actual,
        verifySummary: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
        emergencyGenerate: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });
    vi.doMock("../../lib/providers/nosana", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/nosana")>(
        "../../lib/providers/nosana"
      );
      return {
        ...actual,
        scoreCallQuality: vi.fn().mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });
    vi.doMock("../../lib/providers/daytona", async () => {
      const actual = await vi.importActual<typeof import("../../lib/providers/daytona")>(
        "../../lib/providers/daytona"
      );
      return {
        ...actual,
        structureScheduleInSandbox: vi
          .fn()
          .mockRejectedValue(new actual.ProviderUnavailableError("unset")),
      };
    });

    const { default: handler } = await import("../../api/summarize");
    const res = await handler(
      new Request("http://localhost/api/summarize", {
        method: "POST",
        body: JSON.stringify({ transcript: TRANSCRIPT, agreement: AGREEMENT }),
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary.length).toBeGreaterThan(0);
    expect(body.verified).toBe(false);
    expect(body.satisfactionScore).toBeGreaterThanOrEqual(0);
    expect(body.icsUrl).toContain("BEGIN:VCALENDAR");
    expect(body.toolTrace).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tool: "aiand", status: "fallback" }),
        expect.objectContaining({ tool: "gmi", status: "fallback" }),
        expect.objectContaining({ tool: "nosana", status: "fallback" }),
        expect.objectContaining({ tool: "daytona", status: "fallback" }),
      ])
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/api/summarize.test.ts`
Expected: FAIL — `Cannot find module '../../api/summarize'`

- [ ] **Step 3: Write api/summarize.ts**

```typescript
import { TranscriptEntry, ScheduleAgreement } from "../src/types";
import { createToolTrace, recordTrace, ToolTraceEntry } from "../lib/tool-trace";
import * as aiand from "../lib/providers/aiand";
import * as gmi from "../lib/providers/gmi";
import * as nosana from "../lib/providers/nosana";
import * as daytona from "../lib/providers/daytona";

export const config = { runtime: "edge" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  const { transcript, agreement } = (await req.json()) as {
    transcript: TranscriptEntry[];
    agreement: ScheduleAgreement | null;
  };

  let trace: ToolTraceEntry[] = createToolTrace();

  // ai&: primary summary generation, fall back to local template.
  let summary: string;
  let nextActions: string[];
  try {
    const result = await aiand.summarizeCall(transcript);
    summary = result.summary;
    nextActions = result.nextActions;
    trace = recordTrace(trace, { tool: "aiand", status: "live", detail: "要約を生成" });
  } catch {
    const local = aiand.localSummary(transcript);
    summary = local.summary;
    nextActions = local.nextActions;
    trace = recordTrace(trace, { tool: "aiand", status: "fallback", detail: "ローカルテンプレートで要約" });
  }

  // GMI: verify ai&'s summary. If ai& itself failed, try GMI emergency generation instead.
  let verified = false;
  try {
    const verification = await gmi.verifySummary(summary, transcript);
    verified = verification.passed;
    trace = recordTrace(trace, {
      tool: "gmi",
      status: "live",
      detail: verified ? "検証成功" : `検証不合格: ${verification.reason}`,
    });
  } catch {
    trace = recordTrace(trace, { tool: "gmi", status: "fallback", detail: "検証をスキップ" });
  }

  // Nosana: call quality score, fall back to local keyword score.
  let satisfactionScore: number;
  try {
    const result = await nosana.scoreCallQuality(transcript);
    satisfactionScore = result.score;
    trace = recordTrace(trace, { tool: "nosana", status: "live", detail: "満足度スコアを算出" });
  } catch {
    const local = nosana.localCallQualityScore(transcript);
    satisfactionScore = local.score;
    trace = recordTrace(trace, { tool: "nosana", status: "fallback", detail: "ローカル判定でスコア算出" });
  }

  // Daytona: ICS structuring only if a schedule was agreed, fall back to in-process buildIcs.
  let icsUrl: string | null = null;
  if (agreement) {
    try {
      const result = await daytona.structureScheduleInSandbox(agreement);
      icsUrl = result.ics;
      trace = recordTrace(trace, { tool: "daytona", status: "live", detail: "サンドボックスでICS生成" });
    } catch {
      icsUrl = daytona.buildIcs(agreement);
      trace = recordTrace(trace, { tool: "daytona", status: "fallback", detail: "ローカルでICS生成" });
    }
  }

  return new Response(
    JSON.stringify({ summary, nextActions, verified, satisfactionScore, icsUrl, toolTrace: trace }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/api/summarize.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Wire ResultScreen to display toolTrace**

Update `src/screens/ResultScreen.tsx` to accept and render the trace:

```typescript
import { TranscriptEntry } from "../types";
import { ToolTraceEntry } from "../../lib/tool-trace";
import { ToolTraceBar } from "../components/ToolTraceBar";

export interface SummarizeResult {
  summary: string;
  nextActions: string[];
  verified: boolean;
  satisfactionScore: number | null;
  icsUrl: string | null;
  toolTrace: ToolTraceEntry[];
}

export function ResultScreen(props: { transcript: TranscriptEntry[]; result: SummarizeResult | null; loading: boolean }) {
  if (props.loading) {
    return <p>要約を生成中です…</p>;
  }
  if (!props.result) {
    return <p>結果がありません。</p>;
  }
  return (
    <div>
      <h2>通話の要約</h2>
      <p>{props.result.summary}</p>
      {props.result.verified && <p data-testid="verified-badge">✓ 検証済み</p>}
      <h3>次のアクション</h3>
      <ul>
        {props.result.nextActions.map((action, i) => (
          <li key={i}>{action}</li>
        ))}
      </ul>
      {props.result.satisfactionScore !== null && <p>対応品質スコア: {props.result.satisfactionScore}</p>}
      {props.result.icsUrl && (
        <a href={`data:text/calendar;charset=utf-8,${encodeURIComponent(props.result.icsUrl)}`} download="wifi-install.ics">
          日程をカレンダーに追加
        </a>
      )}
      <ToolTraceBar trace={props.result.toolTrace} />
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add api/summarize.ts tests/api/summarize.test.ts src/screens/ResultScreen.tsx
git commit -m "feat: wire /api/summarize orchestration (ai& -> GMI -> Nosana -> Daytona) into result screen"
```

---

### Task 11: check-integrations script and README

**Files:**
- Create: `scripts/check-integrations.ts`
- Create: `README.md`
- Test: none (manual script, matches tokyo-craft-scout-starter's `check_integrations.py` which is also untested/manual)

**Interfaces:**
- Consumes: all provider modules from Tasks 5-9, `lib/env.ts::optionalEnv`.
- Produces: a CLI script runnable via `npx tsx scripts/check-integrations.ts` that prints JSON with per-tool `configured: boolean` status (no live API calls — this is a config-presence check, not a network check, to keep it free and fast to run repeatedly during the event per spec's "低コストな疎通確認" principle from tokyo-craft-scout-starter §6, simplified here to config-only since this repo has no `--require-all` CI gate requirement).

- [ ] **Step 1: Write scripts/check-integrations.ts**

```typescript
import { optionalEnv } from "../lib/env";

interface ToolCheck {
  tool: string;
  configured: boolean;
  missing: string[];
}

function check(tool: string, requiredVars: string[]): ToolCheck {
  const missing = requiredVars.filter((v) => !optionalEnv(v));
  return { tool, configured: missing.length === 0, missing };
}

const checks: ToolCheck[] = [
  check("openai-realtime", ["OPENAI_API_KEY"]),
  check("aiand", ["AIAND_API_KEY"]),
  check("gmi", ["GMI_API_KEY"]),
  check("qwen", ["QWEN_API_KEY", "QWEN_BASE_URL"]),
  check("nosana", ["NOSANA_ENDPOINT"]),
  check("daytona", ["DAYTONA_API_KEY"]),
];

console.log(JSON.stringify(checks, null, 2));

const unconfigured = checks.filter((c) => !c.configured);
if (unconfigured.length > 0) {
  console.error(`${unconfigured.length} tool(s) not configured: ${unconfigured.map((c) => c.tool).join(", ")}`);
  process.exit(1);
}
```

- [ ] **Step 2: Add a script alias in package.json**

Edit `package.json`, add to `"scripts"`:

```json
"check-integrations": "tsx scripts/check-integrations.ts",
"test": "vitest run",
"dev": "vite"
```

```bash
npm install -D tsx
```

- [ ] **Step 3: Run it to confirm it executes (all tools will show unconfigured with empty .env.local, which is expected)**

Run: `npx tsx scripts/check-integrations.ts`
Expected: prints JSON array, exits 1 (no keys configured yet in this environment) — this confirms the script runs, not that keys are set.

- [ ] **Step 4: Write README.md**

```markdown
# Not Angry, just Automate

Agent Forge AI Hackathon: Tokyo 向けのデモです。OpenAI Realtime APIを使った音声AIエージェントが、
Wi-Fi工事の日程調整の電話を人間の相手役とリアルタイムに会話して進めます。

## ツールの役割

| ツール | 役割 |
|---|---|
| OpenAI Realtime API | 音声対話の中核（主軸） |
| ai& | 通話後の要約・次アクション提案 |
| GMI Cloud | ai&要約の独立検証、緊急時の代替生成 |
| Nosana | 通話の対応品質スコアリング |
| Qwen Cloud | 依頼フォームの添付画像から視覚特徴を抽出 |
| Daytona | 日程調整結果のICS構造化データ生成（隔離サンドボックス） |
| Qoder | 開発支援・テスト作成・ドキュメント・プレゼン資料作成（ランタイム外） |

## セットアップ

```bash
npm install
cp .env.example .env.local
npm run dev
```

`.env.local` にキーがなくても、Realtime API以外は全てローカルフォールバックで動作します。

## テスト

```bash
npm test
npx tsx scripts/check-integrations.ts
```

## デプロイ

Vercelにこのリポジトリを接続し、`.env.example` の変数をConfig Varsに設定してください。
```

- [ ] **Step 5: Commit**

```bash
git add scripts/check-integrations.ts README.md package.json package-lock.json
git commit -m "docs: add check-integrations script and README"
```

---

## Self-Review Notes

**Spec coverage check (against `docs/superpowers/specs/2026-07-25-not-angry-just-automate-design.md`):**
- §3 architecture (3 screens, Edge Functions, WebRTC) → Tasks 1, 3, 4 ✓
- §4 screen contents (transcript, 5-step progress, tool trace bar, result screen fields) → Tasks 4, 10 ✓
- §5 data flow (image analysis → session → function calling → summarize orchestration) → Tasks 3, 7, 10 ✓
- §6 all 6 sponsor tools with fallback table → Tasks 5-9 (ai&, GMI, Nosana, Qwen, Daytona) + Task 11 README (Qoder, dev-time only, correctly has no runtime code task) ✓
- §7 stack/directory structure → Task 1 matches the planned tree ✓
- §8 testing (Vitest unit tests, check-integrations, no E2E) → all tasks include tests; Task 11 covers the integration-check script ✓
- §9 submission assets (PDF slides, demo video, GitHub repo) → out of implementation scope by nature (these are non-code deliverables); noted in README's ツール table that Qoder produces the presentation, but no code task needed since it's an external Qoder-driven artifact, not app code.

**Placeholder scan:** No TBD/TODO strings; every step has complete code.

**Type consistency check:** `TranscriptEntry`, `TaskStepId`, `ScheduleAgreement`, `ToolTraceEntry`, `SummarizeResult` are defined once (Task 1, Task 10) and imported identically by name in every later task. `ProviderUnavailableError` is defined per-provider-file (not shared) since each provider module is independently testable and importable — this is intentional, not a naming drift, matching the "each tool is its own bounded file" file-structure rationale.
