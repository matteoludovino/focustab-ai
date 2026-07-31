# Arquitetura — FocusTab AI

## Visão geral
A extensão segue uma arquitetura em camadas, separando UI, estado/persistência e integrações com as APIs do Chrome:

\`\`\`
UI (newtab / popup / options)
   ↓ usa
Hooks (usePomodoro, useTasks, useNotes, useTheme, useFocusMode)
   ↓ leem/escrevem via
lib/storage.ts (chrome.storage.local)
   ↓ eventos assíncronos
background.ts (service worker: alarms, notifications, declarativeNetRequest)
\`\`\`

## Decisões de arquitetura

**Fonte da verdade única por domínio.** Cada feature (tarefas, notas, pomodoro, foco) tem uma chave própria em `chrome.storage.local`, definida em `lib/constants.ts`. A UI nunca guarda estado "verdadeiro" em memória por muito tempo — ela lê do storage e escuta mudanças via `chrome.storage.onChanged`, o que mantém `newtab`, `popup` e `options` sempre sincronizados entre si sem necessidade de um gerenciador de estado global (Redux/Zustand), o que seria complexidade desnecessária para o tamanho do domínio.

**Pomodoro resiliente ao ciclo de vida do service worker.** Em MV3 o service worker pode ser encerrado a qualquer momento, então o timer não depende de `setInterval` rodando em background. Em vez disso: guardamos um `endTimestamp` no storage; a UI calcula o tempo restante localmente a partir dele (funciona mesmo se o worker for descartado e recriado); o `background.ts` agenda um único `chrome.alarms` para o instante exato em que a fase termina, e é o alarme que dispara a notificação e avança a fase — isso é o que garante que o pomodoro continue "rodando" mesmo com o popup fechado.

**Modo foco via declarativeNetRequest.** Bloqueio de domínios usa regras dinâmicas (`updateDynamicRules`), recriadas a cada alteração da blocklist. É a abordagem recomendada pelo Chrome em MV3 (substituiu o antigo `webRequest` blocking).

**Recursos de IA como camada isolada.** `lib/ai.ts` encapsula toda chamada à API da Anthropic. Isso permite trocar de provedor, adicionar cache, ou migrar para um backend próprio sem tocar nos componentes.

**Componentização por feature, não por tipo.** `components/tasks`, `components/notes` etc. ao invés de uma pasta `components/` genérica — isso facilita split de código e leitura por qualquer pessoa que entre no projeto.

## Fluxo de dados do pomodoro (exemplo)
1. Usuário clica "Iniciar" → hook calcula `endTimestamp` e grava no storage.
2. Hook envia mensagem `pomodoro:start` para o background.
3. Background cria `chrome.alarms` para o `endTimestamp`.
4. UI (qualquer aba aberta) recalcula `secondsLeft` a cada segundo localmente.
5. Ao disparar, o alarme atualiza a fase no storage e dispara notificação nativa.
6. Toda UI aberta reage à mudança de storage automaticamente.

## Considerações de performance
- Sem polling desnecessário: apenas um `setInterval` de UI (1s) por painel aberto, puramente para exibição.
- `chrome.storage.local` evitando `chrome.storage.sync` como padrão (mais rápido, sem limite de quota agressivo); sync é oferecido como opção avançada.
- Tailwind com purge automático de classes não usadas via `content` no `tailwind.config.js`.
- Extração de texto da página via `chrome.scripting.executeScript` roda sob demanda, nunca em background contínuo — preserva memória e bateria.
