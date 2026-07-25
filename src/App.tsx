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

  async function handleFormSubmit(data: RequestFormData) {
    if (data.imageBase64) {
      try {
        const res = await fetch("/api/analyze-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: data.imageBase64 }),
        });
        const { description } = await res.json();
        if (description) {
          data = { ...data, imageDescription: description };
        }
      } catch (err) {
        console.error(err);
      }
    }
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
