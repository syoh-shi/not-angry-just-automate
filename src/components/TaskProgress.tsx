import { TaskStepId } from "../types";

export function TaskProgress(props: { steps: TaskStepId[]; completed: Set<TaskStepId> }) {
  return (
    <ol>
      {props.steps.map((step) => (
        <li key={step} data-status={props.completed.has(step) ? "done" : "pending"}>
          <span aria-hidden="true">{props.completed.has(step) ? "✓ " : "○ "}</span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}
