# DesignArena / Intelligence — Referência Completa da API

**Compilado em 2026-12-13** por engenharia reversa (REA 7.1.0) a partir de:
- **HAR ao vivo** (52 registros, captura 2026-03-28) — fonte `observado`
- **10 bundles JS/TS** do site (webpack/Turbopack) — fonte `estático`
- **JS inline da privacy policy** (dez/2026) — fonte `privacy`
- **robots.txt** — fonte `robots`

Base: `https://www.designarena.ai` (produção, Vercel). Alias atual: `intelligence.ai`.

---

## 0. Autenticação

```
Authorization: Bearer <Firebase ID token>
```

- Login Google via **Firebase Auth** → JWT **RS256** de `https://securetoken.google.com/designarena-a90c9` (`aud=designarena-a90c9`), **TTL 1 h**
- Tokens novos (dez/2026): leitura antecipada lê `firebase:authUser:<apiKey>:[DEFAULT]` do IndexedDB e usa `accessToken` com vida > 60 s
- Web Config do Firebase exposto no cliente: `apiKey=AIzaSyCRC71FEIjgKnAxxc4w-6i7LWAp8tlkS44`
- Algumas rotas respondem sem auth (captura mar/2026 não levava `Authorization` em todos os GETs — auth obrigatória provável só em escrita/leitura de dados do usuário)

Headers comuns: `Content-Type: application/json`, `Origin: https://www.designarena.ai`, `next-router-state-tree`/`rsc`/`next-url` em navegações RSC.

---

## 1. Chats (conversas / criação)

| # | Método | Rota | Fonte | Payload → Resposta |
|---|---|---|---|---|
| 1 | POST | `/api/chats` | HAR | `{"prompt":"a cat"}` → `{"chatId":"<uuid>"}` |
| 2 | GET | `/api/chats?limit=20` | HAR | → lista de chats do usuário |
| 3 | GET | `/api/chats/<chatId>/messages?limit=30` | HAR | → `{"messages":[{id, chat_id, role, message_type, content, tournament_id, metadata, created_at}]}` |
| 4 | POST | `/api/chats/<chatId>/messages` | HAR | `{role, content, message_type, tournament_id?, metadata?}` → `{"message":{…}}` · `message_type` observado: `text`, `tournament_created` |
| 5 | POST | `/api/chats/<chatId>/generate-title` | HAR | `{"prompt":"a cat"}` → `{"title":"Whimsical Cat Illustration","isNew":true}` |
| 6 | GET | `/api/chats/<chatId>/turns?matchup=<id>` | privacy | turns da partida (leitura antecipada com Bearer) |

## 2. Torneios & Votação (core do produto)

| # | Método | Rota | Fonte | Payload → Resposta |
|---|---|---|---|---|
| 7 | POST | `/api/voteNew/tournament` | HAR | `{prompt, arena:"models", category:"image", premiumMode:false, chatId}` → `{"success":true,"tournamentId":"<uuid>"}` |
| 8 | GET | `/api/voteNew/tournament/<id>` | HAR | → `{success, tournament:{id, promptText, arena, category, status, generations[], createdAt, metadata:{isFreeTier}}}` · polling (~36×) · status `initiated`→`ready` |
| 9 | POST | `/api/voteNew/tournament/<id>/generate` | HAR | → dispara N gerações; retorna tournament com `generations[]` |
| 10 | GET | `/api/voteNew/tournament/<id>/reveal` | HAR | → `{"models":{"<generationId>":{modelId, displayName, provider}}}` |
| 11 | POST | `/api/voteNew/vote` | HAR | `{tournamentId, winnerGenerationId, loserGenerationId, round, voteMethod:"click"}` → `{"voteId":"<uuid>"}` (×5 na captura — round-robin) |
| 12 | GET | `/api/user/ready-tournaments` | HAR | → `{"success":true,"tournaments":[]}` |

**Schema `generation`** (retornado nos itens 8/9):
```json
{
  "id": "<uuid>",
  "code": null, "previewUrl": null, "imageUrl": "https://…supabase.co/storage/v1/object/sign/images/…?token=<JWT>",
  "videoUrl": null, "slidesUrl": null, "audioUrl": null, "audioTranscription": null,
  "generationTimeMs": 7738,
  "metadata": {
    "providerId": "google",
    "requestPayload": { "prompt": "User request: a cat", "category": "image", "provider": "google",
                        "systemPrompt": "", "generationMethod": "generateImage",
                        "modelApiIdentifier": "imagen-4.0-generate-001" },
    "error": "[Recraft] image generation failed: 400 - {\"code\":\"not_enough_credits\"}",  // quando falha
    "status": "failed"
  }
}
```

## 3. Usuário & Preferências

| # | Método | Rota | Fonte | Observação |
|---|---|---|---|---|
| 13 | GET/POST | `/api/user-settings` | estático | query `?firebase_uid=<uid>` |
| 14 | GET/POST | `/api/user/preferences` | estático | preferências do usuário |

## 4. Leaderboard & Insights

| # | Método | Rota | Fonte | Observação |
|---|---|---|---|---|
| 15 | GET | `/api/leaderboard` | estático | rankings gerais |
| 16 | GET | `/api/leaderboard/llm-scores` | estático | scores Elo/HII dos LLMs |
| 17 | GET | `/api/insights/unique-users` | estático | métricas internas |
| 18 | POST | `/api/page-views` | estático | contagem de views |

## 5. Criação de conteúdo (categorias além de imagem)

| # | Método | Rota | Fonte | Observação |
|---|---|---|---|---|
| 19 | POST | `/api/auto-route` | estático | roteia o prompt p/ categoria certa (website/code/game/…) |
| 20 | POST | `/api/clarify-intent` | estático | esclarece intenção ambígua do usuário |
| 21 | POST | `/api/registry` | estático | registro de gerações publicadas |
| 22 | GET | `/api/published?limit=` | estático | galeria pública de gerações |
| 23 | POST | `/api/generations/publish?tournamentId=` | estático | publica geração vencedora |
| 24 | POST | `/api/compress-image` | estático | compressão de imagem |
| 25 | POST | `/api/convert-video-upload` | estático | conversão de vídeo enviado |
| 26 | POST | `/api/translate` | estático | tradução |
| 27 | POST | `/api/recordings` | estático | gravações (session recording) |
| 28 | GET | `/api/storage/download-url` | estático | URL de download do Storage |

## 6. Arena "Agon" (arena paralela, provavelmente competições/specs)

| # | Método | Rota | Fonte | Observação |
|---|---|---|---|---|
| 29 | POST | `/api/agon/api/sessions` | estático | cria sessão |
| 30 | GET/POST | `/api/agon/api/sessions/<id>` | estático | estado da sessão |
| 31 | POST | `/api/agon/sync-preview` | estático | sincroniza preview |
| 32 | POST | `/api/agon/upload-image` | estático | upload de imagem |
| 33 | POST | `/api/agon/image/<id>` | estático | imagem da sessão |
| 34 | POST | `/api/agon/vote` · `/api/agon/vote?sessionId=` | estático | votação da arena Agon |

## 7. Infra / misc

| # | Método | Rota | Fonte | Observação |
|---|---|---|---|---|
| 35 | GET | `/api/appetize/upload` | estático | emulador Android (Appetize) p/ apps mobile |
| 36 | GET | `/api/og` | robots | OG image dinâmica (única rota /api permitida no robots) |
| 37 | — | WebSocket / Firestore `Listen/channel` | HAR | realtime de estado (Firestore) |

**Bloqueados no robots.txt:** `/api` (crawl), `/agent`, `/analytics`, `/campaign-annotator`, `/connections`, `/dev`, `/feedback`, `/judge`, `/.well-known/workflow`. Rotas internas de app (não-API): `/agent-runner`, `/admin`, `/auth/`.

---

## 8. Terceiros chamados pelo front

| Serviço | Endpoint | Uso |
|---|---|---|
| PostHog | `us.i.posthog.com/{flags/,i/v0/e/,s/}` + `us-assets.i.posthog.com` | feature flags, session recording (`lazy-loaded-session-recorder.ts`, `network-plugin.ts`) |
| Google Analytics 4 | `www.google-analytics.com/g/collect` (`G-8YBN2LD1WG`) | analytics |
| Google Ads | `www.google.com/ccm/collect`, `ccm/form-data/18016599475`, `pagead/form-data/18016599475` | conversões |
| GTM | `www.googletagmanager.com` | tags |
| Firestore | `firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel` | realtime |
| Supabase Storage | `dvxrhkgloakisnvqoxgl.supabase.co/storage/v1/object/sign/...` | imagens geradas (URL assinada HS256, 1 h) |
| CSP report | `csp.withgoogle.com` | relatórios de segurança |

## 9. Backends de geração (revelados no `metadata.requestPayload`)

| providerId | modelApiIdentifier | Rota |
|---|---|---|
| `google` | `imagen-4.0-generate-001` | API direta Google |
| `bytedance` | `fal-ai/bytedance/seedream/v4/text-to-image` | **fal.ai** |
| `bytedance` | `fal-ai/bytedance/seedream/v5/lite/text-to-image` | **fal.ai** |
| `black_forest_labs` | `flux-2-flex` | BFL |
| `recraft` | `recraftv4_pro` | API direta Recraft (erros: `not_enough_credits`) |

Wrapper de prompt: `User request: <prompt>` · campos `generationMethod` (`generateImage`…), `systemPrompt`.

---

## 10. Fluxo completo (curl-style, simplificado)

```bash
# 1) criar chat
curl -X POST https://www.designarena.ai/api/chats -H 'authorization: Bearer <JWT>' \
     -H 'content-type: application/json' -d '{"prompt":"a cat"}'
# → {"chatId":"..."}

# 2) título
curl -X POST .../api/chats/$CHAT/generate-title -d '{"prompt":"a cat"}'
# → {"title":"..."}

# 3) criar torneio
curl -X POST .../api/voteNew/tournament \
     -d '{"prompt":"a cat","arena":"models","category":"image","premiumMode":false,"chatId":"'$CHAT'"}'
# → {"tournamentId":"..."}

# 4) gerar (5 modelos em paralelo)
curl -X POST .../api/voteNew/tournament/$TID/generate

# 5) polling até status=ready
curl .../api/voteNew/tournament/$TID

# 6) votar (round-robin, N votos)
curl -X POST .../api/voteNew/vote \
     -d '{"tournamentId":"'$TID'","winnerGenerationId":"...","loserGenerationId":"...","round":0,"voteMethod":"click"}'

# 7) revelar modelos
curl .../api/voteNew/tournament/$TID/reveal
```

---

**Limitações deste documento:** payloads de escrita reconstruídos da captura de 2026-03-28 (9 meses antes da data deste estudo); endpoints estáticos não foram exercitados ao vivo (sandbox sem egress TLS); rotas podem ter mudado no rebrand para intelligence.ai. Nenhuma requisição foi enviada ao alvo durante a elaboração deste documento.
