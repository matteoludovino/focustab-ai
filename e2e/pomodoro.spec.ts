import { expect, launch, test } from "./fixtures"

test.describe("pomodoro", () => {
  test("pausing keeps the time left, and resuming goes on from it", async ({
    extension
  }) => {
    const tab = await extension.open("newtab.html")
    const clock = tab.getByRole("timer")
    await expect(clock).toHaveText("25:00")

    await tab.getByRole("button", { name: "Iniciar", exact: true }).click()
    await expect(clock).toHaveText("24:57", { timeout: 6000 })
    await tab.getByRole("button", { name: "Pausar" }).click()
    const paused = await clock.textContent()
    await tab.waitForTimeout(2000)
    await expect(clock).toHaveText(paused!)

    // Another view of the same timer agrees.
    const popup = await extension.open("popup.html")
    await expect(popup.getByRole("timer")).toHaveText(paused!)

    await tab.getByRole("button", { name: "Iniciar", exact: true }).click()
    await expect(clock).not.toHaveText(paused!, { timeout: 3000 })
    expect((await clock.textContent())! < paused!).toBe(true)
  })

  test("at the end of focus, moves to the break and notifies", async ({ extension }) => {
    const endsAt = Date.now() + 1500
    await extension.store({
      "focustab:pomodoro-state": {
        phase: "focus",
        isRunning: true,
        endTimestamp: endsAt,
        remainingMs: null,
        cyclesCompleted: 0
      }
    })
    await expect
      .poll(() => extension.read<{ phase: string }>("focustab:pomodoro-state"), {
        timeout: 8000
      })
      .toMatchObject({ phase: "shortBreak", isRunning: false, cyclesCompleted: 1 })
    const notifications = await extension.worker.evaluate(
      () => new Promise<object>((resolve) => chrome.notifications.getAll(resolve))
    )
    expect(Object.keys(notifications)).toHaveLength(1)
  })

  test("a phase that ended while the browser was closed is finished on start", async ({
    profile
  }) => {
    const first = await launch(profile)
    const endsAt = Date.now() + 3000
    await first.store({
      "focustab:pomodoro-state": {
        phase: "focus",
        isRunning: true,
        endTimestamp: endsAt,
        remainingMs: null,
        cyclesCompleted: 2
      }
    })
    // Chrome may drop alarms on restart: the one the worker set for this phase is lost.
    const alarm = () =>
      first.worker.evaluate(
        () => new Promise((resolve) => chrome.alarms.get("focustab-pomodoro", resolve))
      )
    await expect.poll(alarm).toBeTruthy()
    await first.worker.evaluate(
      () => new Promise((resolve) => chrome.alarms.clearAll(resolve))
    )
    await first.context.close()
    await new Promise((resolve) =>
      setTimeout(resolve, Math.max(0, endsAt - Date.now()) + 500)
    )

    const again = await launch(profile)
    try {
      await expect
        .poll(() => again.read("focustab:pomodoro-state"), { timeout: 8000 })
        .toMatchObject({ phase: "shortBreak", isRunning: false, cyclesCompleted: 3 })
    } finally {
      await again.context.close()
    }
  })
})
