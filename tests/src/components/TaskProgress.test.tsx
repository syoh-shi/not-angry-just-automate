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
