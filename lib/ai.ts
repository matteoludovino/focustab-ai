const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
const MODEL = "claude-sonnet-4-6"

async function callClaude(apiKey: string, prompt: string): Promise<string> {
  const response = await fetch(ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }]
    })
  })

  if (!response.ok) {
    throw new Error(`Anthropic API error: ${response.status}`)
  }

  const data = (await response.json()) as { content?: { type: string; text?: string }[] }
  const textBlock = data.content?.find((block) => block.type === "text")
  return textBlock?.text ?? ""
}

export async function summarizePage(apiKey: string, pageText: string) {
  const trimmed = pageText.slice(0, 12000)
  const prompt = `Resuma o conteúdo abaixo em até 5 bullet points, em português, direto ao ponto:\n\n${trimmed}`
  return callClaude(apiKey, prompt)
}

export async function generateChecklist(apiKey: string, context: string) {
  const prompt = `Com base no contexto abaixo, gere uma checklist de tarefas acionáveis, curta e objetiva, em português, uma por linha, sem numeração:\n\n${context}`
  return callClaude(apiKey, prompt)
}
