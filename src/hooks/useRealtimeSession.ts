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
${form.imageDescription ? `参考画像の情報: ${form.imageDescription}\n` : ""}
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
      let args: any;
      try {
        args = JSON.parse(event.arguments);
      } catch (err) {
        console.error("Failed to parse mark_step_complete arguments", err);
        return;
      }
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
      dc.addEventListener("message", (e) => {
        let parsed: any;
        try {
          parsed = JSON.parse(e.data);
        } catch (err) {
          console.error("Failed to parse Realtime server event", err);
          return;
        }
        handleServerEvent(parsed);
      });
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
