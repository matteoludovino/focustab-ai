# FocusTab AI

Extensão de nova aba para produtividade: pomodoro, tarefas, notas, modo foco e IA (resumo de página e geração de checklist), com Manifest V3, Plasmo, React, TypeScript e TailwindCSS.

## Stack
- Plasmo Framework (build/bundling MV3)
- React 18 + TypeScript
- TailwindCSS (dark mode via classe)
- chrome.storage.local para persistência
- chrome.alarms + chrome.notifications para o pomodoro em background
- chrome.declarativeNetRequest para o modo foco (bloqueio de domínios)
- chrome.scripting para extrair texto da página ativa (recursos de IA)
- API da Anthropic (Claude) para resumo e checklist

## Estrutura de pastas
\`\`\`
focustab-ai/
├── newtab.tsx          # nova aba (entry point Plasmo)
├── popup.tsx           # popup da extensão
├── options.tsx         # tela de configurações
├── background.ts       # service worker (pomodoro, foco, notificações)
├── style.css           # tailwind base
├── lib/
│   ├── types.ts        # tipos compartilhados
│   ├── constants.ts    # chaves de storage, limites do plano
│   ├── storage.ts      # wrapper de chrome.storage.local
│   ├── plan.ts         # leitura do plano (free/pro)
│   ├── ai.ts           # client da API Anthropic
│   └── messages.ts     # tipos de mensagens runtime
├── hooks/
│   ├── useTheme.ts
│   ├── useTasks.ts
│   ├── useNotes.ts
│   ├── usePomodoro.ts
│   └── useFocusMode.ts
├── components/
│   ├── layout/          # Sidebar, TopBar
│   ├── ui/              # Button, Card, Badge, Input
│   ├── pomodoro/
│   ├── tasks/
│   ├── notes/
│   ├── focus/
│   └── ai/
└── docs/                # estratégia de produto (monetização, roadmap, publicação...)
\`\`\`

## Como rodar
\`\`\`bash
npm install
npm run dev      # build de desenvolvimento com hot reload em build/chrome-mv3-dev
npm run build    # build de produção em build/chrome-mv3-prod
npm run package  # gera o .zip para envio à Chrome Web Store
\`\`\`

Depois do `dev` ou `build`, carregue a pasta `build/chrome-mv3-dev` (ou `-prod`) em `chrome://extensions` com o "Modo do desenvolvedor" ativado, usando "Carregar sem compactação".

## Sobre o manifest
No Plasmo o `manifest.json` final é **gerado automaticamente** a partir dos arquivos de entrada (convenção de nomes de arquivo: `newtab.tsx`, `popup.tsx`, `options.tsx`, `background.ts`) combinados com o bloco `"manifest"` do `package.json`, onde ficam permissões, host_permissions e outras chaves customizadas. Não é necessário escrever um `manifest.json` manualmente.

## Ícones
Foi incluído um ícone placeholder em `assets/icon.png` (512×512). Antes de publicar, troque por um ícone final de identidade visual — o Plasmo gera automaticamente os tamanhos 16/32/48/128 a partir dele.

## Chave de API
Os recursos de IA usam a API da Anthropic diretamente do navegador (`anthropic-dangerous-direct-browser-access`), com a chave inserida pelo próprio usuário na tela de opções e armazenada apenas localmente. Para uma versão comercial madura, o recomendado é migrar essa chamada para um backend próprio (ver `docs/PRODUTO.md`), evitando expor consumo de créditos e permitindo controle de limites por plano.

Documentação de produto completa em `docs/`:
- `docs/ARQUITETURA.md`
- `docs/PRODUTO.md` (monetização, freemium, roadmap, publicação, crescimento)
- `docs/EXECUCAO.md` (checklist, backlog do MVP, ordem de desenvolvimento, convenções de código)
