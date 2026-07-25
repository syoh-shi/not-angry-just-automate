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
  imageDescription?: string;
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
