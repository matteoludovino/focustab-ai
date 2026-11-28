import { test } from "@playwright/test"
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, rmSync } from "node:fs"
import type { Page } from "@playwright/test"
import { launch, newProfile } from "../e2e/fixtures"
import { API, GRANTED_BUILD } from "../e2e/paths"
import { signInExtension } from "../e2e/server"

/*
 * The Chrome Web Store images (1280×800 screenshots, 440×280 and 1400×560 promo tiles) and the
 * README's GIF, taken from the extension and its server running locally. The article is a local
 * page, and so are the AI's answers: this recording has no Anthropic key, so the summary and the
 * checklist shown are written here (with a key, Claude writes them).
 */

const SCREENSHOTS = "store/screenshots"
const FRAMES = "test-results/gif-frames"
const ARTICLE_URL = "https://blog.exemplo.com.br/foco-profundo"

const SUMMARY = [
  "Uma interrupção custa cerca de 20 minutos de foco.",
  "Blocos de 25 a 50 minutos sem notificações rendem mais.",
  "E-mail e mensagens funcionam melhor com hora marcada.",
  "O ambiente pesa mais que a força de vontade."
]
const CHECKLIST = [
  "Desligar as notificações do celular durante os blocos de foco",
  "Definir dois horários fixos para responder e-mails",
  "Planejar os três blocos de foco de amanhã",
  "Bloquear redes sociais no navegador até as 17h",
  "Fazer uma pausa de 5 minutos a cada bloco"
]

const ARTICLE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>Foco profundo: como proteger seu tempo</title>
<style>
  body { margin: 0; font: 18px/1.7 Georgia, serif; color: #222; background: #fff }
  header { border-bottom: 1px solid #eee; padding: 18px 48px; font: 600 16px system-ui; color: #0f766e }
  article { max-width: 680px; margin: 40px 0 0 120px }
  h1 { font: 700 40px/1.2 system-ui; margin: 0 0 12px; color: #111 }
  .meta { font: 14px system-ui; color: #888; margin-bottom: 28px }
</style></head><body>
<header>Blog Trabalho Melhor</header>
<article>
<h1>Foco profundo: como proteger seu tempo em um mundo de notificações</h1>
<p class="meta">8 min de leitura · Produtividade</p>
<p>Cada notificação parece inofensiva, mas pesquisas mostram que o cérebro leva cerca de vinte
minutos para voltar ao mesmo nível de concentração depois de uma interrupção. Em um dia com dezenas
delas, o trabalho que exige raciocínio simplesmente não acontece.</p>
<p>A saída não é força de vontade: é desenho do ambiente. Blocos de 25 a 50 minutos sem
notificações, com uma tarefa clara para cada um, rendem mais do que um dia inteiro fragmentado.</p>
<p>Mensagens e e-mails continuam importantes, mas podem ter hora marcada. Dois ou três horários fixos
por dia bastam para a maioria das pessoas e acabam com a checagem compulsiva.</p>
</article></body></html>`

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test("store images and the README's GIF", async () => {
  rmSync(FRAMES, { recursive: true, force: true })
  mkdirSync(FRAMES, { recursive: true })
  mkdirSync(SCREENSHOTS, { recursive: true })
  let frameNumber = 0
  const frame = (page: Page) =>
    page.screenshot({ path: `${FRAMES}/${String(++frameNumber).padStart(2, "0")}.png` })
  /** Lets the page settle (state read from storage animates in), away from the mouse and focus. */
  const settle = async (page: Page) => {
    await page.mouse.move(1279, 799)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await pause(600)
  }

  const extension = await launch(newProfile(), GRANTED_BUILD, {
    locale: "pt-BR",
    viewport: { width: 1280, height: 800 }
  })
  const { context } = extension
  await context.route(ARTICLE_URL, (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: ARTICLE_HTML })
  )
  await context.route(`${API}/api/ai/page`, (route) => {
    const { task } = route.request().postDataJSON() as { task: string }
    return route.fulfill({
      json: { items: task === "summary" ? SUMMARY : CHECKLIST, truncated: false }
    })
  })

  await signInExtension(extension, { pro: true })
  const now = Date.now()
  await extension.store({
    "focustab:tasks": [
      ["Revisar a proposta do cliente", false],
      ["Responder os e-mails da manhã", true],
      ["Preparar a reunião de planejamento", false],
      ["Ler o artigo sobre foco profundo", true],
      ["Estudar inglês por 30 minutos", false]
    ].map(([title, done], i) => ({ id: `t${i}`, title, done, createdAt: now - i }))
  })
  await extension.store({
    "focustab:pomodoro-state": {
      phase: "focus",
      isRunning: true,
      endTimestamp: now + (18 * 60 + 42) * 1000,
      remainingMs: null,
      cyclesCompleted: 2
    },
    "focustab:focus-mode": {
      enabled: true,
      blocklist: ["instagram.com", "x.com", "tiktok.com", "youtube.com", "reddit.com"]
    }
  })

  // The new tab: the timer (in the dark theme), the tasks, focus mode.
  await extension.store({ "focustab:theme": "dark" })
  const tab = await extension.open("newtab.html")
  await tab.getByRole("timer").waitFor()
  await settle(tab)
  await tab.screenshot({ path: `${SCREENSHOTS}/1-pomodoro.png` })
  await frame(tab)
  await extension.store({ "focustab:theme": "light" })
  await tab.getByRole("button", { name: /Tarefas$/ }).click()
  await tab.getByText("Revisar a proposta do cliente").waitFor()
  await settle(tab)
  await tab.screenshot({ path: `${SCREENSHOTS}/2-tarefas.png` })
  await frame(tab)
  await tab.getByRole("button", { name: /Foco$/ }).click()
  await tab.getByRole("switch", { name: "Modo Foco" }).waitFor()
  await settle(tab)
  await tab.screenshot({ path: `${SCREENSHOTS}/3-modo-foco.png` })
  await frame(tab)

  // A distracting site, blocked.
  const distraction = await context.newPage()
  await distraction.goto("https://www.instagram.com/").catch(() => undefined)
  await pause(300)
  await frame(distraction)
  await distraction.close()

  // The toolbar popup over an article: its summary, then a checklist turned into tasks.
  const popup = await extension.open("popup.html")
  await popup.setViewportSize({ width: 288, height: 900 })
  const site = await context.newPage() // the active tab, as under an open popup
  await site.goto(ARTICLE_URL)
  const siteShot = await site.screenshot()
  const popupShot = async () => {
    await settle(popup)
    const height = await popup.evaluate(() =>
      Math.ceil(document.querySelector("#__plasmo > *")!.getBoundingClientRect().height)
    )
    return popup.screenshot({ clip: { x: 0, y: 0, width: 288, height } })
  }
  const composite = async (popupImage: Buffer, path?: string) => {
    const canvas = await context.newPage()
    await canvas.setContent(`<html><body style="margin:0;width:1280px;height:800px;position:relative;
      background:url(data:image/png;base64,${siteShot.toString("base64")})">
      <img src="data:image/png;base64,${popupImage.toString("base64")}"
        style="position:absolute;top:12px;right:16px;border-radius:10px;
        box-shadow:0 12px 40px rgba(0,0,0,.25),0 0 0 1px rgba(0,0,0,.08)"></body></html>`)
    if (path) await canvas.screenshot({ path })
    await frame(canvas)
    await canvas.close()
    await site.bringToFront()
  }

  await popup.getByRole("button", { name: "Resumir" }).click()
  await popup.getByText(SUMMARY[0]!).waitFor()
  await composite(await popupShot(), `${SCREENSHOTS}/4-resumo-ia.png`)

  await popup.getByRole("button", { name: "Checklist" }).click()
  await popup.getByText(CHECKLIST[0]!).waitFor()
  await composite(await popupShot(), `${SCREENSHOTS}/5-checklist-ia.png`)
  await popup.getByRole("button", { name: "+ tarefa" }).nth(0).click()
  await popup.getByRole("button", { name: "+ tarefa" }).nth(2).click()

  await tab.bringToFront()
  await tab.getByRole("button", { name: /Tarefas$/ }).click()
  await tab.getByText(CHECKLIST[2]!).waitFor()
  await settle(tab)
  await frame(tab)

  // Promo tiles.
  const icon = readFileSync("assets/icon.png").toString("base64")
  const tile = await context.newPage()
  const tileHtml = (
    width: number,
    height: number,
    extra = ""
  ) => `<html><body style="margin:0;
    width:${width}px;height:${height}px;background:#111113;display:flex;align-items:center;
    gap:${width > 600 ? 56 : 20}px;padding:0 ${width > 600 ? 72 : 32}px;box-sizing:border-box;
    font-family:Inter,system-ui,sans-serif;color:#fff">
    <img src="data:image/png;base64,${icon}" style="width:${width > 600 ? 140 : 96}px;border-radius:24px">
    <div><div style="font-size:${width > 600 ? 56 : 34}px;font-weight:700">FocusTab AI</div>
    <div style="font-size:${width > 600 ? 26 : 17}px;color:#8b8ff8;margin-top:8px">
    Foco, tarefas e IA${width > 600 ? " " : "<br>"}na sua nova aba</div></div>${extra}</body></html>`
  await tile.setViewportSize({ width: 440, height: 280 })
  await tile.setContent(tileHtml(440, 280))
  await tile.screenshot({ path: "store/promo-small.png" })
  const preview = readFileSync(`${SCREENSHOTS}/4-resumo-ia.png`).toString("base64")
  await tile.setViewportSize({ width: 1400, height: 560 })
  await tile.setContent(
    tileHtml(
      1400,
      560,
      `<img src="data:image/png;base64,${preview}" style="margin-left:auto;width:560px;
      border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.5)">`
    )
  )
  await tile.screenshot({ path: "store/promo-marquee.png" })
  await context.close()

  // The GIF: two seconds a frame, 960 px wide, one shared palette.
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    "1/2",
    "-i",
    `${FRAMES}/%02d.png`,
    "-vf",
    "scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer",
    "-loop",
    "0",
    "docs/demo.gif"
  ])
})
