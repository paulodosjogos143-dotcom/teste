# ⚡ Arena Clone — DesignArena com seletor de modelo + chat individual

Clone do **designarena.ai** (engenharia reversa documentada em `../artifacts/relatorio-re-designarena.md`), com as duas mudanças pedidas:

1. 🎛️ **Você escolhe quais modelos entram** no torneio (checkboxes)
2. 💬 **Modo conversa com uma única IA** — escolhe o modelo e conversa com ele (streaming)

## Rodar

```bash
node server.js
# → http://localhost:3000
```

Sem dependências npm — só Node.js (>= 18).

- **Modo DEMO** (padrão, sem chave): respostas simuladas por modelo, funciona offline — perfeito pra testar a UI e o fluxo de votação.
- **Modo REAL**: copie `config.example.json` → `config.json`, ponha uma chave de qualquer API compatível com OpenAI (recomendo [OpenRouter](https://openrouter.ai) — uma chave, todos os modelos) e reinicie. Também vale env `OPENAI_API_KEY` / `OPENROUTER_API_KEY` (+ `OPENAI_BASE_URL`, ex.: `http://localhost:11434/v1` do Ollama).

> Os IDs de modelo do exemplo podem estar desatualizados — confira os IDs válidos em openrouter.ai/models e edite `config.json`.

## Funcionalidades

| Modo | Como é o fluxo |
|---|---|
| 🏆 **Arena** | prompt → N modelos geram **em paralelo** → votação cega em duplas (round-robin) → **reveal** (quem gerou o quê + tempo de geração) → leaderboard atualizado |
| 💬 **Conversa** | seletor de modelo → chat **com streaming** (SSE) com apenas essa IA |
| 📊 **Leaderboard** | Elo local (init 1000, K=32) alimentado pelos seus votos — igual ao HII do DesignArena; persiste em `data/state.json` |

Garantia fiel ao original: **a identidade do modelo só aparece após o `reveal`** — antes disso as colunas são anônimas (A, B, C…).

## API do clone (localhost:3000)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/models` | lista de modelos + flag `demo` |
| POST | `/api/chat` | `{model, messages:[{role,content}]}` → **SSE** (`data:{delta}`) |
| POST | `/api/arena` | `{prompt, modelIds:[…mín 2]}` → `{id}` |
| POST | `/api/arena/:id/generate` | dispara geração paralela |
| GET | `/api/arena/:id` | status + gerações (**sem modelo** antes do reveal) |
| POST | `/api/arena/:id/vote` | `{winnerId, loserId}` → atualiza Elo |
| GET | `/api/arena/:id/reveal` | revela modelo por geração |
| GET | `/api/leaderboard` | ranking Elo local |

## Estrutura

```
clone-designarena/
├── server.js            # servidor Node sem deps (HTTP + SSE + Elo)
├── public/index.html    # SPA (Arena / Conversa / Leaderboard)
├── config.example.json  # modelo de configuração
├── README.md
└── data/state.json      # criado em runtime (votos + elo) — gitignored
```

## Limitações

- Só geração de **texto** (o original também faz imagem/vídeo/áudio/slides — esses exigiriam chaves de fal.ai/Recraft/etc.).
- Sem login/multiusuário: é uma instância local sua.
- O original tem anti-bot, Firebase Auth, PostHog etc. — aqui é tudo local e transparente.
