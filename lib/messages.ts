export type RuntimeMessage =
  | { type: "pomodoro:start"; durationMs: number; phase: string }
  | { type: "pomodoro:pause" }
  | { type: "pomodoro:reset" }
  | { type: "focus:toggle"; enabled: boolean; blocklist: string[] }
