# Estratégia de Produto — FocusTab AI

## 1. Estratégia freemium

**Gratuito (aquisição):**

- Pomodoro completo
- Até 10 tarefas ativas
- Até 3 notas
- Modo foco com até 6 domínios na blocklist
- Temas claro/escuro/sistema

**Pro (retenção/monetização):**

- Tarefas e notas ilimitadas
- Blocklist ilimitada + agendamento de modo foco (ex.: ativar automaticamente em horários fixos)
- Resumo de página com IA
- Geração de checklist com IA a partir de qualquer página
- Sincronização entre dispositivos (chrome.storage.sync ou backend próprio)
- Estatísticas de foco (tempo de foco por dia/semana)
- Temas premium adicionais

O gatilho de upgrade acontece no ponto de fricção real (limite de tarefas/notas atingido, tentativa de usar IA no plano gratuito) — não como interrupção genérica, e sim como parte do fluxo (ver `AIPanel.tsx` e o banner de limite em `TaskList.tsx`/`NotesPanel.tsx`).

## 2. Fluxo de monetização

A Chrome Web Store não processa mais pagamentos únicos/assinaturas dentro da própria loja para a maioria dos casos — o modelo padrão do mercado é:

1. Extensão gratuita na Web Store (obrigatório para distribuição).
2. Checkout de assinatura em um backend próprio (Stripe Billing é o mais comum) hospedado fora da extensão.
3. Após o pagamento, o backend emite um token/licença associado à conta do usuário (e-mail ou `chrome.identity`).
4. A extensão consulta esse backend periodicamente (ex.: a cada abertura + cache de 24h) para confirmar o status "pro" e liberar os recursos — isso substitui o `lib/plan.ts` local (hoje um toggle de demonstração em `options.tsx`) por uma fonte de verdade remota.
5. Chaves de API de IA passam a ser gerenciadas pelo backend (proxy), e não mais inseridas pelo próprio usuário — permite cobrar por uso e evita limite de "cada usuário precisa da própria chave", que é uma fricção de conversão hoje presente no MVP.

**Precificação sugerida para validação inicial:** um único plano Pro mensal + anual com desconto, sem múltiplos tiers no lançamento — simplicidade para testar conversão antes de segmentar planos (ex.: Pro Individual vs Pro Times).

## 3. Roadmap técnico

**Fase 0 — MVP local (este repositório):**
Pomodoro, tarefas, notas, modo foco, temas, IA com chave própria do usuário, plano local simulado.

**Fase 1 — Conta e licenciamento:**

- Login (chrome.identity / OAuth)
- Backend mínimo (ex.: Cloudflare Workers ou Node) para checkout (Stripe) e validação de licença
- Proxy de IA no backend (remove necessidade de chave própria do usuário, permite cobrar por uso)

**Fase 2 — Sincronização:**

- Sync de tarefas/notas/configurações entre dispositivos via backend (não apenas `chrome.storage.sync`, que tem limite de ~100KB e não é ideal como única solução)
- Resolução de conflitos simples (last-write-wins com timestamp, já usado localmente)

**Fase 3 — Insights e retenção:**

- Estatísticas de foco (dashboard semanal)
- Integração com calendário (Google Calendar) para bloquear automaticamente no horário de reuniões
- Modo foco agendado (recorrência)

**Fase 4 — Expansão de plataforma:**

- Versão para Edge/Firefox (o core em Plasmo já é portável, exige apenas ajustes de manifest)
- App mobile complementar (visão de tarefas/estatísticas) — opcional, avaliar demanda antes de investir

## 4. Estratégia de publicação na Chrome Web Store

1. **Antes de submeter:** ícone final (16/32/48/128), 3–5 screenshots 1280×800 mostrando nova aba, pomodoro, modo foco e IA; vídeo curto opcional; política de privacidade publicada (obrigatória por usar `storage`/`scripting`/rede) descrevendo claramente que a chave de API é armazenada localmente e nenhuma navegação é enviada a terceiros exceto ao gerar resumos/checklists.
2. **Descrição da loja:** focar no diferencial ("nova aba com IA + foco + produtividade em um só lugar"), não em lista de features — a loja pondera muito conversão de texto+screenshot.
3. **Categoria:** Produtividade.
4. **Justificativa de permissões:** ao submeter, o Chrome Web Store exige justificativa textual para `scripting`, `declarativeNetRequestWithHostAccess` e `host_permissions` — preparar essas justificativas com antecedência (ex.: "scripting é usado somente sob ação explícita do usuário para resumir a página ativa").
5. **Revisão:** extensões com `scripting`/permissões amplas passam por revisão manual mais demorada (dias, não minutos) — considerar isso no planejamento de lançamento.
6. **Pós-publicação:** responder reviews rapidamente nas primeiras semanas (impacta ranking de busca da loja), e usar `npm run package` para gerar builds versionadas reproduzíveis a cada submissão.

## 5. Estratégia de crescimento orgânico

- **SEO da própria loja:** título e descrição com os termos que o público busca ("nova aba produtividade", "pomodoro chrome", "bloqueador de sites foco") nas primeiras linhas, já que a busca da Web Store pondera fortemente o começo do texto.
- **Product Hunt / comunidades de produtividade** (r/productivity, r/chrome_extensions, comunidades de estudantes/devs) no lançamento — esse tipo de ferramenta tem tração natural nesses públicos.
- **Conteúdo educativo:** posts curtos mostrando o fluxo "resumir página → virar checklist → virar tarefa" — é o recurso mais diferenciado e mais fácil de demonstrar em vídeo curto/gif.
- **Indicação embutida no produto:** ao atingir uma sequência de dias de foco (ex. streak), oferecer compartilhamento opcional do resultado — mecanismo leve de boca a boca sem ser invasivo.
- **Parcerias com criadores de conteúdo de produtividade/estudos** (YouTube/TikTok) oferecendo licença Pro gratuita em troca de review honesto.
- **Changelog público:** manter um espaço simples (ex. página no próprio site) mostrando evolução constante — reforça percepção de produto vivo, importante para conversão de free → pro ao longo do tempo.
