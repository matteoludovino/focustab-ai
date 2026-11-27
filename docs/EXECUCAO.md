# Execução — FocusTab AI

## Checklist completo de implementação

**Base do projeto**

- [x] Estrutura de pastas e configuração (Plasmo, TS, Tailwind)
- [x] Wrapper de storage tipado
- [x] Sistema de temas (claro/escuro/sistema)

**Features core**

- [x] Pomodoro com persistência resiliente ao service worker
- [x] Tarefas (CRUD + limite do plano gratuito)
- [x] Notas (CRUD + limite do plano gratuito)
- [x] Modo foco com bloqueio de domínios via declarativeNetRequest
- [x] Resumo de página com IA
- [x] Geração de checklist com IA + conversão em tarefa

**Antes de ir para produção**

- [ ] Substituir ícone placeholder por identidade visual final
- [ ] Testar build de produção (`npm run build`) carregando a pasta gerada em `chrome://extensions`
- [ ] Revisar todas as strings de UI (copy final, sem placeholders tipo "Nova nota")
- [ ] Testar em conta limpa do Chrome (sem dados prévios) o fluxo completo: primeira tarefa, primeira nota, primeiro pomodoro, ativar modo foco, tentar IA sem chave (deve orientar para options)
- [ ] Escrever política de privacidade e publicar (link exigido na submissão)
- [ ] Preparar screenshots e ícone da loja
- [ ] Decidir entre "chave própria do usuário" (MVP atual) ou "proxy de backend" antes do lançamento comercial

## Backlog do MVP (ordem de prioridade)

1. Pomodoro funcional end-to-end (start/pause/reset + notificação)
2. Tarefas com persistência
3. Notas com persistência
4. Sistema de temas
5. Modo foco (bloqueio de domínios)
6. Tela de opções (chave de API + plano)
7. Resumo de página com IA
8. Geração de checklist com IA
9. Limites de plano gratuito com banners de upgrade
10. Popup compacto (pomodoro + add tarefa rápida)

## Ordem ideal de desenvolvimento (para quem for evoluir o projeto)

1. **Fundação:** storage wrapper → types → constants (tudo depende disso)
2. **Tema:** mais simples, valida o pipeline de build/Tailwind rapidamente
3. **Tarefas e Notas:** CRUD simples, sem dependência de Chrome APIs além de storage — valida a UI e componentização
4. **Pomodoro:** primeira feature que exige `background.ts` e `chrome.alarms`
5. **Modo foco:** primeira feature que exige `declarativeNetRequest` — mais sensível a erros de manifest/permissões, fazer depois de já ter o pipeline validado
6. **Options + plano:** necessário antes de IA, pois IA depende da chave configurada
7. **IA (resumo/checklist):** última por depender de `scripting` + rede + todas as features anteriores (grava em tarefas, por exemplo)
8. **Popup:** depende de pomodoro e tarefas já existirem

## Convenções de código

- **Idioma:** UI e nomes de domínio em português (o produto é para usuário final PT-BR); nomes técnicos (variáveis, funções, arquivos) em inglês, padrão da comunidade JS/TS.
- **Comentários:** apenas quando o "porquê" não é óbvio pelo código; em português; evitar comentar o óbvio.
- **Componentes:** um componente por arquivo, nome do arquivo = nome do componente, `PascalCase.tsx`.
- **Hooks:** um hook por arquivo em `hooks/`, prefixo `use`, sempre retornando um objeto nomeado (nunca array posicional, exceto casos claramente idiomáticos como `useState`).
- **Estado:** toda escrita de estado compartilhado passa pelo `lib/storage.ts` — nenhum componente acessa `chrome.storage` diretamente.
- **Mensagens entre contextos:** tipadas via `lib/messages.ts`, nunca strings soltas.
- **Estilo:** Tailwind utilitário direto no JSX; extrair para componente (não para classe custom) quando o padrão se repete 3+ vezes.
- **Imports:** sempre via alias `~` (raiz do projeto), nunca caminho relativo profundo (`../../..`).
- **Tipagem:** `strict: true` no tsconfig é inegociável; evitar `any` fora de fronteiras externas (ex.: parsing de resposta da API).
