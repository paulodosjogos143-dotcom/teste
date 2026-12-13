# Relatório de Reverse Engineering — designarena.ai (Intelligence)

**Data:** 2026-12-13 · **Ferramenta:** REA 7.1.0 (Reverse Engineer Anything, `morluto/rea`) instalado neste workspace (Node 26.15.0 portátil em `.node-runtime/`)
**Classificação:** análise defensiva/offline sobre artefatos públicos e capturas de terceiros. Nenhuma requisição ao vivo foi executada contra o alvo.

> **Reprodutibilidade:** todas as análises REA deste relatório foram (re)executadas em 2026-12-13 e seus bundles de evidência regenerados em `artifacts/evidence-*` (não versionados — ver `.gitignore`; regenere com os comandos da §10).

---

## 1. Sumário executivo

`www.designarena.ai` é o **DesignArena** — descrito como "o maior benchmark crowdsourced de design do mundo" — operado pela **Arcada Labs Incorporated dba DesignArena** (founders@intelligence.ai). Em **2026-11-22** o produto foi rebatizado de **DesignArena → Intelligence** (intelligence.ai), reposicionado como "router of intelligence for any human experience".

O produto core é um **torneio de comparação cega (A/B) entre modelos de IA gerativas**: o usuário envia um prompt, o backend dispara N modelos em paralelo, o usuário vota sem saber quem gerou o quê, e o `reveal` mapeia cada geração para o modelo real. Os votos alimentam um leaderboard Elo (Bradley-Terry).

**Stack:** Next.js (App Router + RSC) compilado com **Turbopack**, hospedado na **Vercel**, auth via **Firebase Auth (Google)**, geração de imagens roteada por **fal.ai / APIs diretas**, armazenamento em **Supabase Storage** (URLs assinadas), telemetria **PostHog + GA4 + Google Ads**, realtime via **Firestore**. Script anti-bot proprietário em `/a-4-a/c.js`.

---

## 2. Identidade e superfície pública

| Item | Valor |
|---|---|
| Entidade jurídica | Arcada Labs Incorporated dba DesignArena (privacy policy atualizada 2026-12-09) |
| Contato | founders@intelligence.ai |
| Domínios | designarena.ai (canonical) → intelligence.ai (rebrand); sitemap aponta para intelligence.ai |
| Twitter/X | @DesignArena |
| robots.txt | permite `/` e `/api/og`; **bloqueia** `/api`, `/agent`, `/analytics`, `/campaign-annotator`, `/connections`, `/dev`, `/feedback`, `/judge`, `/.well-known/workflow` |
| Rotas ocultas (privacy/JS) | `/agent-runner`, `/admin`, `/auth/` |
| Sitemap | /about /changelog /leaderboard /blog /careers /models/compare /contact /security /developers/apply /system-prompts /privacy-policy /terms-and-conditions; /methodology/{agentic-harness,audio-realism-benchmark,personal-assistant}; /leaderboard/{code,office,image,video,audio}/…; /models/&lt;slug&gt; |

**Cookies/localStorage observados:** `da-auth-chrome`, `da-announcement-dismissed-introducing-intelligence`, `da-home-banner-dismissed=spreadsheet-dataviz-2026`, localStorage `design-arena-theme`, `NEXT_LOCALE`, `NEXT_TIMEZONE`.

---

## 3. Autenticação (Firebase Auth)

Captura F12 (2026-03-28, via proxy local `127.0.0.1:10808`) mostra o fluxo completo:

1. Login **Google** via **Firebase Auth** → token emitido por `https://securetoken.google.com/designarena-a90c9` (**RS256**, `aud=designarena-a90c9`, `typ=JWT`).
2. Todas as chamadas `/api/*` levam `Authorization: Bearer <JWT>` (TTL de **1 hora**: `exp − iat = 3600`).
3. Payload do token: `firebase.identities` (google.com + email), `sign_in_provider=google.com`, `user_id` (UUID), `email_verified=true`. *(Tokens e e-mails reais da captura não são reproduzidos aqui — são credenciais de terceiro, já expiradas.)*

**Fluxo mais novo (inline JS da privacy policy, dez/2026)** — leitura antecipada de chat:
- Lê `firebase:authUser:<apiKey>:[DEFAULT]` do IndexedDB (`firebaseLocalStorageDb`)
- Busca `/api/chats/<uuid>` e `/api/chats/<uuid>/turns?matchup=<id>` com `Authorization: Bearer <accessToken>`
- Persiste em `__designArenaEarlyChatReads`; declara plano `da-chat-server-read-plan`; só usa token com vida > 60 s
- Firebase Web Config exposto no cliente: `apiKey=AIzaSyCRC71FEIjgKnAxxc4w-6i7LWAp8tlkS44`

---

## 4. Superfície de API

### 4.1 Observada na captura HAR (52 registros / 27 requisições ao próprio domínio)

| Método | Rota | Payload / Resposta |
|---|---|---|
| POST | `/api/chats` | `{"prompt":"a cat"}` → `{"chatId":"<uuid>"}` |
| GET | `/api/chats?limit=20` | lista de chats |
| GET | `/api/chats/<uuid>/messages?limit=30` | `{"messages":[{id, chat_id, role, message_type, content, tournament_id, metadata, created_at}]}` |
| POST | `/api/chats/<uuid>/messages` | `{role, content, message_type:"tournament_created", tournament_id, metadata:{category}}` → message |
| POST | `/api/chats/<uuid>/generate-title` | `{"prompt"}` → `{"title":"Whimsical Cat Illustration","isNew":true}` |
| GET | `/api/user/ready-tournaments` | `{"success":true,"tournaments":[]}` |
| POST | `/api/voteNew/tournament` | `{prompt, arena:"models", category:"image", premiumMode:false, chatId}` → `{"tournamentId":"<uuid>"}` |
| GET | `/api/voteNew/tournament/<id>` | polling: `{success, tournament:{id, promptText, arena, category, status, generations[], createdAt, metadata:{isFreeTier}}}` — status `initiated` → … → `ready` |
| POST | `/api/voteNew/tournament/<id>/generate` | dispara geração; retorna tournament com 5 `generations` |
| GET | `/api/voteNew/tournament/<id>/reveal` | `{"models":{"<genId>":{modelId, displayName, provider}}}` |
| POST | `/api/voteNew/vote` | `{tournamentId, winnerGenerationId, loserGenerationId, round, voteMethod:"click"}` → `{"voteId":"<uuid>"}` |

Headers relevantes: `x-matched-path` (rotas Vercel), `x-vercel-cache` (MISS/BYPASS), `server: Vercel`, `vary: rsc, next-router-state-tree, …`. **Zero cache** em tudo (`no-store, max-age=0`).

### 4.2 Estática nos bundles JS (não exercitada na captura)

`/api/agon/{api/sessions, api/sessions/<id>, image/<id>, sync-preview, upload-image, vote}` · `/api/appetize/upload` (emulador Android) · `/api/auto-route` · `/api/clarify-intent` · `/api/compress-image` · `/api/convert-video-upload` · `/api/generations/publish` · `/api/insights/unique-users` · `/api/leaderboard` · `/api/leaderboard/llm-scores` · `/api/page-views` · `/api/registry` · `/api/recordings` · `/api/storage/download-url` · `/api/translate` · `/api/user-settings` · `/api/user/preferences` · `/api/chats/<uuid>/turns?matchup=` (privacy policy) · `/api/og` (OG image gerada dinamicamente)

### 4.3 Terceiros na captura

`firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel` (realtime) · `us.i.posthog.com/{flags/, i/v0/e/, s/}` (feature flags + session recording) · `www.google-analytics.com/g/collect` (GA4 `G-8YBN2LD1WG`) · `www.google.com/ccm/collect` + `ccm/form-data/18016599475` + `pagead/form-data/18016599475` (Google Ads) · `us-assets.i.posthog.com` · `www.googletagmanager.com` · `csp.withgoogle.com`.

---

## 5. Fluxo do torneio (núcleo do produto) — passo a passo real

Captura de 2026-03-28, prompt `"a cat"`, categoria `Image`:

```
1.  POST /api/chats                        {"prompt":"a cat"}            → chatId
2.  GET  /chat/<chatId>?autosubmit=true&routed=true&category=Image   (RSC flight)
3.  POST /api/chats/<chatId>/generate-title {"prompt":"a cat"}        → título
4.  POST /api/voteNew/tournament           {prompt, arena:"models",
                                            category:"image",
                                            premiumMode:false, chatId} → tournamentId (status:initiated)
5.  POST /api/voteNew/tournament/<id>/generate                        → 5 generations
6.  GET  /api/voteNew/tournament/<id>  (polling ~36x)  status: initiated → ready
7.  POST /api/chats/<chatId>/messages     {role:"assistant",
                                            message_type:"tournament_created",
                                            tournament_id, metadata:{category}}
8.  POST /api/voteNew/vote ×N             {winnerGenerationId,
                                            loserGenerationId, round, voteMethod:"click"}
9.  GET  /api/voteNew/tournament/<id>/reveal  → modelo real por geração
```

**Schema de `generation`:**
```json
{
  "id": "<uuid>", "code": null, "previewUrl": null,
  "imageUrl": "https://dvxrhkgloakisnvqoxgl.supabase.co/storage/v1/object/sign/images/<file>?token=<JWT HS256>",
  "videoUrl": null, "slidesUrl": null, "audioUrl": null, "audioTranscription": null,
  "generationTimeMs": 7738,
  "metadata": {
    "providerId": "google",
    "requestPayload": {
      "prompt": "User request: a cat",
      "category": "image", "provider": "google",
      "systemPrompt": "", "generationMethod": "generateImage",
      "modelApiIdentifier": "imagen-4.0-generate-001"
    }
  }
}
```
Falhas aparecem em `metadata.error` + `metadata.status:"failed"` (ex.: `[Recraft] image generation failed: 400 - {"code":"not_enough_credits"}`).

---

## 6. Roteamento de modelos (arena de imagem, mar/2026)

Cada torneio dispara **5 modelos em paralelo** (tempos medidos):

| # | providerId | modelApiIdentifier | Rota | Tempo |
|---|---|---|---|---|
| 1 | `recraft` | `recraftv4_pro` | API direta Recraft | 324 ms — **falhou: not_enough_credits** |
| 2 | `google` | `imagen-4.0-generate-001` | API direta Google | 7 738 ms |
| 3 | `bytedance` | `fal-ai/bytedance/seedream/v4/text-to-image` | **via fal.ai** | 10 314 ms |
| 4 | `black_forest_labs` | `flux-2-flex` | BFL | 12 538 ms |
| 5 | `bytedance` | `fal-ai/bytedance/seedream/v5/lite/text-to-image` | **via fal.ai** | 20 976 ms |

- **Prompt wrapping:** `User request: <prompt>`; `systemPrompt` vazio nesta arena.
- **Armazenamento:** Supabase Storage `dvxrhkgloakisnvqoxgl` com URLs **assinadas** (`kid=storage-url-signing-key-…`, HS256, expira em 1 h).
- `reveal` expõe: `imagen-4.0-generate-001` (google), `recraftv4_pro` (recraft), `flux-2-flex` (black_forest_labs), `seedream-lite-5.0` / `seedream-4.0` (bytedance).

---

## 7. Leaderboard (ao vivo, consultado em 2026-12-13)

- **Métrica HII:** score = em 100 comparações, quantas vezes usuários escolhem o modelo em vez de **Claude Opus 5.5** (referência = 50).
- **Elo Bradley-Terry** com erro padrão (SE) sobre o mesmo pool de batalhas.
- Top: **GPT-6.3 Astra 60** (79,4 %) · Claude Fable 5.2 54 · Claude Opus 5.5 50 (22 160 batalhas) · GPT-6.2 Astra 47 · Qwen4-Max 47 · Gemini 4 Neon 47 · … · Grok 4.3 #61 (13).
- Categorias: `/leaderboard/{code,office,image,video,audio}` + `/models/<slug>` por modelo.

---

## 8. System prompts públicos

`intelligence.ai/system-prompts` publica prompts por categoria de arena: **Website, Game Development, 3D Design, Data Visualization, UI Component, Logo, Video, Graphic Design, SVG, ASCII Art, Builders, Android Native, Slides, Image to HTML, Video to Website, World Model**.

---

## 9. Anti-bot (`/a-4-a/c.js?i=0&v=3&h=www.designarena.ai`)

Script ofuscado (base64 custom + tabela de strings) recuperado via proxy:
- **crypto.subtle PBKDF2** (100 000 iterações) + **AES-GCM** (de/criptografia de comunicação com o servidor)
- Fingerprinting **WebGL/canvas** (+ strings de sensor/device)
- Detecção de automação: `playwright`, `selenium`, `webdriver`, `cdc_`, `callPhantom`
- Define `window.V_C` como canal de verificação

---

## 10. Análises REA executadas (evidência retida — reexecutadas em 2026-12-13)

| Comando | Alvo | Evidence ID / bundle |
|---|---|---|
| `rea inspect-artifact` | `page-56643837fd0498e8.js` (357 430 B) | sha256 `991292990f5f8132502a7f2845423d17aa1da56cbbcc32f55dd568f859f65095`, formato `javascript-bundle`, próximo passo sugerido: `analyze_javascript_application` |
| `rea inspect-web-network-capture … har` | `www.designarena.ai.har` (2 129 474 B, 52/52 registros) | parent `ev_21d9e31184a169463cce7a690d190254d795ae75ff1f58ba76c2bfe443c6ef62`, view `ev_eca93f3483912878f5118bff31059a880c7269bfe55d8d414d3603d3daf3f6aa`, decoder `har-schema/lossless-json`, sha256 `71736ee4bf6fd88c6ddafc0626ca1afb1ee615b0608eba3bf82159664e59dabe` → `artifacts/evidence-webcapture` (2 444 973 B) |
| `rea analyze-javascript-application` (diretório completo, 10 arquivos) | `…网站源代码…/` | parent `ev_33bb84bc0aaf740d32d2c531f113e18373d6dc4c3f967acb735353d5417d0ffe` → `artifacts/evidence-jsapp` (**88 604 695 B**); fábricas webpack/rspack recuperadas, relações de endpoint/request/timer/storage extraídas; 4 arquivos grandes excederam o teto do grafo semântico (20 000 nós) mas fatos estáticos foram retidos |
| `rea analyze-javascript-application` (page-a58 + 8358) | `artifacts/jsapp-small/` | parent `ev_92cf42e7ca8807255d2eb837411e403ad67f3a05fa3e9988e27a4d8bf0825354` → `artifacts/evidence-page-small` (28 050 563 B); view `javascript-routes`: rota **`/leaderboard`** (confiança *low*, mecanismo `navigation-target`, ocorrência em `page-a58…` linha 1, col 44707–44721) |
| `rea analyze-javascript-application` (só 8358) | `artifacts/jsapp-tiny/` | parent `ev_a567bec111bda7861206352d1fba840855a3a48b1a4fc87442abb7bd2daf592d` → `artifacts/evidence-jsapp-tiny` (4 643 754 B) |
| `rea compare-static-and-observed-endpoints` | app × HAR | **Falhou** por `resource_constraint`: a projeção de API-surface tem teto fixo de 100 MB (`output_bytes: 100663296`), incontornável nesta release. IDs resolvem corretamente via `--evidence-bundle` — a matriz da §4 foi montada manualmente a partir das duas fontes |

> Os IDs de evidência são **endereçados por conteúdo**: reexecuções sobre os mesmos artefatos reproduziram os mesmos IDs (HAR, jsapp-small e jsapp-tiny idênticos à execução original de 2026-12-13).

Limitações declaradas pelo próprio REA (preservadas): análise é **estática/inerte** (bootstrap nunca executado), rotas são candidatos sem verificação de alcance, cobertura de grafo incompleta, registros históricos não provam atribuição de runtime, valores de header conhecidos como credenciais foram excluídos das views.

---

## 11. Metadados do bundle principal (RSC flight, captura 2026-11-24)

- `title: Intelligence` · description: "DesignArena is the largest global crowdsourced benchmark for design. Challenge, Vote, Crown your Winner."
- canonical `https://designarena.ai` · og:image `/OpenGraphVideoPoster.jpg` (1200×630) · og:video `/OpenGraphVideo.mp4` · twitter `@DesignArena`
- ícones `/brand/intelligence-favicon.svg`, `/brand/intelligence-apple-touch-icon.png`
- 15 chunks `/_next/static/immutable/chunks/<hash>.js`; runtime **Turbopack** confirmado (`globalThis.TURBOPACK`); toast = sonner; boundaries `ViewportBoundary`/`MetadataBoundary`.

---

## 12. Artefatos no workspace

```
artifacts/relatorio-re-designarena.md     este relatório (versionado)
artifacts/buscar-corpus-designarena.sh    script que rebaixa o corpus de terceiros (versionado)
artifacts/designarena-2api/               clone lza6/designarena-2api-python (9,8 MB, NÃO versionado — PII de terceiros)
  ├─ …F12抓包记录…/www.designarena.ai.har    52 registros, 2,1 MB
  ├─ …F12抓包记录…/*.txt                     11 arquivos passo-a-passo (contém Bearer JWT real de terceiro)
  └─ …网站源代码…/*.js,*.ts                   10 bundles do site (1,6 MB)
artifacts/evidence-jsapp                  bundle REA 88,6 MB (análise completa, NÃO versionado)
artifacts/evidence-page-small             bundle REA 28 MB (NÃO versionado)
artifacts/evidence-jsapp-tiny             bundle REA 4,6 MB (NÃO versionado)
artifacts/evidence-webcapture             bundle REA 2,4 MB — HAR (NÃO versionado)
artifacts/jsapp-small/, jsapp-tiny/       subconjuntos de entrada das análises (NÃO versionados)
tutorial-rea.md                           tutorial de uso do REA em PT-BR (versionado)
instalar-rea.sh                           instalação reproduzível do REA (versionado)
docs/README_upstream_rea.md               README upstream do rea (referência, versionado)
```

**Por que certos itens não vão para o Git:** `.node-runtime/` (runtime Node ~200 MB), bundles de evidência (~123 MB), e o corpus de terceiros (contém **JWT/e-mail reais de um usuário** nos `.txt` de captura — PII não deve ser republicado; o script `buscar-corpus-designarena.sh` o recria sob demanda). O `.gitignore` garante isso.

---

## 13. Limitações do estudo

1. Captura de rede é de **2026-03-28** (9 meses atrás do site atual); endpoint e modelos podem ter mudado.
2. Sandbox sem egress TLS para o alvo → **nenhuma execução ao vivo** (Playwright/CDP indisponível); tudo é análise offline de artefatos.
3. A comparação estática×observada automatizada do REA esbarrou no teto fixo de 100 MB — a matriz da §4 foi montada manualmente a partir das duas fontes.
4. Existem 4 bundles grandes cujo grafo semântico completo não coube no orçamento do REA (fatos estáticos retidos, relações dinâmicas desconhecidas).
5. Não foi possível recuperar os system prompts internos das arenas de geração (campo `systemPrompt` vazio na captura de imagem; prompts de texto não aparecem no HAR).
