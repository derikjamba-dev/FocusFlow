# Relatório de Melhorias — FocusFlow

**Data:** 8 de dezembro de 2026
**Âmbito:** apps `web`, `api` e `mobile`, mais infraestrutura e repositório
**Base:** análise por leitura de código (não foi executada a aplicação)

---

## Resumo executivo

A base é boa — monorepo organizado, API modular, UI consistente e o bloqueio de apps no Android é um diferenciador forte — mas há **bugs que fazem funcionalidades centrais parecerem vazias** e algumas lacunas de arquitetura.

Prioridade recomendada:

1. Corrigir os bugs funcionais que quebram o fluxo principal.
2. Tornar as estatísticas fiáveis e o caminho crítico independente de Redis/filas.
3. Limpar CI, testes e repositório.
4. Investir em produto/UX: timer global, notificações, tarefas mais ricas e acessibilidade.

---

## 1. Bugs que quebram o produto hoje (corrigir primeiro)

### 1.1 A lista de tarefas da web nunca aparece

A API responde `{ data, meta }`, mas `useTasks` (`apps/web/src/lib/hooks/use-tasks.ts`) devolve esse objeto e as páginas leem `data.tasks`, `data.total` e `data.hasMore` (`apps/web/src/app/dashboard/page.tsx` e `apps/web/src/app/dashboard/tasks/page.tsx`).

**Impacto:**
- O dashboard mostra sempre “No active tasks”.
- A página de tarefas fica vazia.
- A paginação e o contador de total não funcionam.

O mobile já está correto (`data.data` / `data.meta`).

**Correção:** normalizar o retorno do hook (`data.data` → `tasks`, `data.meta` → `total`/`hasMore`) ou atualizar as páginas para o contrato real da API. Idealmente, partilhar um tipo/contrato único.

---

### 1.2 Analytics zerado/incompleto

`apps/web/src/app/dashboard/analytics/page.tsx` lê:

- `weekly.days`
- `monthly.days`
- `monthly.priorityBreakdown`
- `monthly.totalSessions`

Mas `apps/api/src/modules/stats/stats.service.ts` devolve `dailyBreakdown` e não devolve `priorityBreakdown` nem `totalSessions`.

**Impacto:**
- Gráficos semanais e mensais vazios.
- “Avg Daily Focus”, “Completion Rate” e “Tasks Done” errados.
- Página de sessões mostra 0 em “Sessions This Month”.
- O dashboard funciona porque já usa `dailyBreakdown`.

**Correção:** alinhar o contrato da API com o frontend (ou o inverso) e cobrir com testes de contrato.

---

### 1.3 `GET /tasks/next` rebenta (500)

O SQL cru em `apps/api/src/modules/tasks/task.repository.ts` usa `due_date` e `created_at`, mas a migration criou as colunas como `"dueDate"` e `"createdAt"`.

**Correção:** alinhar os nomes das colunas e usar identificadores quoted no SQL cru.

---

### 1.4 Uma sessão “órfã” bloqueia a app para sempre

`startSession` (`apps/api/src/modules/sessions/session.service.ts`) recusa se existir *qualquer* sessão com `endedAt: null`. Não existe:

- endpoint de sessão ativa;
- timeout/expiração de sessões antigas;
- persistência do `activeSession` no Zustand (`apps/web/src/store/app-store.ts`).

Se o utilizador fechar o browser ou matar a app, fica uma sessão aberta no servidor e **nunca mais consegue iniciar outra** sem editar a base de dados.

**Correção:**
- `GET /sessions/active`.
- Expiração automática de sessões abertas há demasiado tempo.
- Restauro do estado no arranque.
- Unicidade de sessão ativa por utilizador.

---

### 1.5 Pausa do timer não pausa nada

No web (`FocusTimer.tsx`) e no mobile (`TimerScreen.tsx`), “pausar” apenas pára o `setInterval`; a sessão no servidor continua a contar.

**Impacto:**
- A duração gravada é tempo de parede, incluindo pausas e idle.
- O timer web sofre drift quando o separador fica em background (decrementa 1s por tick em vez de usar timestamp final).
- `startSession.mutate()` não é aguardado: se falhar, o timer corre sem sessão e sem aviso.

**Correção:**
- Guardar `endsAt` absoluto (como o mobile já faz) e calcular o restante a partir do relógio.
- Registar tempo efetivamente focado (acumulado) ou adicionar pause/resume no servidor.
- Aguardar a criação da sessão e mostrar erro em caso de falha.

---

### 1.6 Invalidação de cache errada

`startSession`/`completeSession` apagam a chave `'sessions'`, mas as chaves reais são `sessions:<json>`. As sessões ficam stale até 60s.

Além disso, `stats:weekly`, `stats:streak` e `stats:monthly:*` raramente são invalidados, pelo que os analytics ficam desatualizados até 10 min/1 h.

**Correção:** versionar chaves, usar prefixos por entidade ou um mecanismo central de invalidação.

---

### 1.7 Soft delete aparece na lista

O filtro “All” não exclui `DELETED` (`where` sem status em `task.repository.ts`), pelo que tarefas apagadas continuam visíveis.

Além disso, `PATCH` com `status: COMPLETED` não define `completedAt` nem atualiza estatísticas, ao contrário de `POST /tasks/:id/complete`.

**Correção:**
- Excluir `DELETED` por omissão.
- Centralizar a conclusão de tarefas num único serviço/transação.

---

### 1.8 Fuso horário

Vários sítios usam `new Date().toISOString().split('T')[0]` para o “dia”, o que é UTC. Perto da meia-noite em Portugal/Brasil a sessão conta no dia errado e parte a streak.

**Correção:** centralizar num `localDateKey()` e usar a mesma convenção em API, web e mobile.

---

### 1.9 Validação frágil

- `page`, `limit` e `sortBy` não são validados (ex.: `limit=abc` → `NaN` → 500).
- `sortBy` arbitrário chega ao Prisma e provoca erro.
- Falta validação de schema para queries.

**Correção:** validar queries com Zod e usar whitelist de campos de ordenação.

---

## 2. Arquitetura de dados e fiabilidade

### 2.1 Estatísticas incrementais e não idempotentes

`completeTask` enfileira jobs BullMQ que fazem `increment`. Se o job for repetido (retries), conta duas vezes. E se o Redis/BullMQ estiver em baixo, **concluir tarefas falha**, apesar de a base de dados estar bem.

**Recomendação:**
- Calcular estatísticas a partir dos eventos (`tasks` + `focus_sessions`) com `groupBy` indexado.
- Ou usar um “ledger” idempotente.
- `DailyStat` passa a cache/materialização noturna, não fonte de verdade.
- O caminho crítico não deve depender da fila.

### 2.2 Contagem duplicada/inconsistente

- `completeSession` incrementa `DailyStat` diretamente.
- O worker tem um caminho `session-completed` que não é usado.
- `updateDailyStats` usa meia-noite local e o service usa UTC.

**Recomendação:** uma transação única (sessão + contador da tarefa + estatísticas).

### 2.3 Sem utilizadores nem autenticação

Todos os dados são globais, e `docs/API.md` documenta `/auth/*` e `/users/me` que não existem.

**Recomendação:**
- Adicionar `User` e ownership em `Task`/`FocusSession`/`DailyStat`.
- Middleware de autenticação e isolamento por utilizador.
- Caso contrário, assumir explicitamente “single-user/local”.

### 2.4 Segurança

- CORS com `origin: true` + credentials reflete qualquer origem.
- `/metrics` é público.
- Rate limit só nas rotas de tarefas.
- `trust proxy` não está configurado (atrás do Render, o rate limit fica por IP do proxy).
- CSP desligado.

**Recomendação:** allowlist de origens, proteger métricas e limitar sessões/stats.

### 2.5 Cache

`invalidatePattern` usa `KEYS` (bloqueante). Trocar por `SCAN` + `UNLINK`.

### 2.6 Índices e streak

- Adicionar índice parcial em `focus_sessions(endedAt)` para “sessão ativa”.
- Remover o ciclo de até 365 queries em `getStreak`.

---

## 3. Qualidade, CI e repositório

### 3.1 Não há testes

Root e API têm scripts Jest, mas não há:

- ficheiros de teste;
- `jest.config`;
- Jest nas dependências da API.

O CI (`.github/workflows/ci-cd.yml`) corre `npm test`, `lint`, `type-check` e `build` — muito provavelmente falha ou não testa nada.

### 3.2 ESLint quebrado

`eslint.config.js` é flat config, usa pacotes que não estão no `package.json` e o script raiz usa `--ext` (ESLint 8). Na prática, `npm run lint` não funciona.

### 3.3 Repositório poluído

Estão versionados:

- ~104 ficheiros de `apps/api/dist`;
- ~1.411 ficheiros de build Android;
- `.gradle/`;
- `tsbuildinfo`;
- `apps/web/.env.local`.

O `docker-compose.yml` está no `.gitignore` e **não está no repositório**.

**Correção:** expandir `.gitignore` e remover os artefactos do índice com `git rm --cached`.

### 3.4 Restos do scaffold Vite

`src/App.jsx`, `index.html`, `public/vite.svg` e dependências `next`/`express-xss-sanitizer` na raiz não são usados. Remover para evitar confusão.

### 3.5 Contrato de API débil

`any` por todo o lado; `packages/types` e `packages/utils` existem mas não são usados (há duplicação).

**Recomendação:** partilhar schemas Zod + tipos inferidos e um cliente tipado. Isto resolve a classe de bugs do ponto 1.

### 3.6 Documentação desatualizada

O README liga para `docs/architecture.md`, `CONTRIBUTING.md` e `LICENSE` que não existem. `docs/API.md` descreve auth/users inexistentes.

---

## 4. Produto / UX (maior impacto)

### 4.1 Timer global e persistente

- Estado no store com `endsAt` absoluto.
- “Mini player” na sidebar.
- Retomar sessão após reload/navegação.
- Notificações no fim (Notification API/PWA no web, notificações locais no mobile).
- Pausas e Pomodoro com pausa longa.

### 4.2 Sessões reais

- Ligar sessão a tarefa.
- Permitir notas.
- Distinguir “concluída” de “interrompida”.
- Registar apenas tempo efetivamente focado.

### 4.3 Tarefas mais ricas

- Descrição, subtarefas, tags/projetos.
- Recorrência.
- Calendário/agenda.
- Drag & drop e ações em massa.
- Undo de delete.
- Pesquisa server-side (hoje só filtra a página atual).

### 4.4 Analytics úteis

- Best streak separada da streak atual.
- Foco por tarefa/projeto.
- Horários mais produtivos.
- Comparação com a semana anterior.
- Export CSV.

### 4.5 Definições, i18n e acessibilidade

- A web está em inglês e o mobile em português.
- Falta página de definições (durações, notificações, tema, idioma).
- Botões de ícone (`▶`, `↺`, `■`) sem `aria-label`, sem `focus-visible` e sem respeitar `prefers-reduced-motion`.

### 4.6 Mobile

- Explicar e pedir consentimento para o serviço de acessibilidade (política da Play Store).
- Mostrar ícones das apps bloqueadas.
- Agendamento de foco.
- Decidir explicitamente Android-only ou planear iOS (Screen Time/Shortcuts).

### 4.7 Onboarding e continuidade

- Onboarding + dados demo.
- PWA/offline com sync.
- Export/backup.

---

## 5. Ordem sugerida

### Semana 1 — “voltar a funcionar de ponta a ponta”

- Contrato tasks/analytics.
- `/tasks/next`.
- Sessão ativa + expiração.
- Timer com `endsAt`/persistência.
- Datas locais.
- Validação de queries.

São correções pequenas e de alto impacto.

### Semana 2 — fiabilidade

- Estatísticas derivadas da fonte de verdade.
- Transações.
- Cache/SCAN.
- CORS/rate limit/trust proxy.
- Testes + CI + limpeza do repositório.

### Semana 3+ — produto

- Autenticação multiusuário.
- Timer global + notificações.
- Tarefas ricas.
- Analytics e i18n/acessibilidade.

---

## Próximo passo

Começar pelo bloco 1 e deixar a app a funcionar de ponta a ponta:

- lista de tarefas a aparecer;
- analytics correto;
- sessões que não ficam presas.

Alternativa: começar pelo refactor de estatísticas/autenticação, se o objetivo for preparar a app para vários utilizadores.
