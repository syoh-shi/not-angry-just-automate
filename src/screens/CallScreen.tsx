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
