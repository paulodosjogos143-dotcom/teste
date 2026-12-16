# teste

Workspace de engenharia reversa — **REA (Reverse Engineer Anything) 7.1.0** instalado + estudo de caso do **designarena.ai (Intelligence)**.

## O que há aqui

| Arquivo | Descrição |
|---|---|
| ⚡ [`clone-designarena/`](clone-designarena/) | **Clone do DesignArena** com **seletor de modelo** + **modo conversa com uma única IA** (streaming) + arena cega com reveal e leaderboard Elo. `node clone-designarena/server.js` → localhost:3000. Modo demo offline incluído |
| 📖 [`tutorial-rea.md`](tutorial-rea.md) | **Tutorial completo do REA em PT-BR** — instalação, uso com agente IA e via CLI, flags, exemplos reais, links oficiais |
| 🔍 [`artifacts/relatorio-re-designarena.md`](artifacts/relatorio-re-designarena.md) | **Relatório de reverse engineering** do designarena.ai: stack, autenticação Firebase, superfície de API, fluxo do torneio cego, roteamento de 5 modelos, leaderboard, anti-bot + evidências REA |
| 🔌 [`artifacts/api-designarena.md`](artifacts/api-designarena.md) | **Referência completa da API do DesignArena** — 37 endpoints (método, rota, payload, resposta, fonte) + auth, terceiros e fluxo curl |
| ⚙️ [`instalar-rea.sh`](instalar-rea.sh) | Instalação reproduzível do REA neste workspace (Node 26.15.0 portátil + `rea-agents` 7.1.0 + PATH) |
| 📥 [`artifacts/buscar-corpus-designarena.sh`](artifacts/buscar-corpus-designarena.sh) | Rebaixa o corpus de capturas/bundles usado no relatório (não versionado por conter PII de terceiros) |
| 📄 [`docs/README_upstream_rea.md`](docs/README_upstream_rea.md) | README upstream do projeto REA (referência) |

## Rápido

```bash
./instalar-rea.sh              # instala/repara o REA (Node portátil + rea-agents)
rea --help                     # ~230 comandos de análise
rea doctor                     # saúde do ambiente

node clone-designarena/server.js   # roda o CLONE do DesignArena → localhost:3000
```

Guias oficiais: **[rea.tools](https://rea.tools/get-started/)** · GitHub: [morluto/rea](https://github.com/morluto/rea) · npm: `rea-agents`

## O que NÃO está no Git (e como regenerar)

| Item | Tamanho | Regenerar com |
|---|---|---|
| `.node-runtime/` (Node + rea-agents) | ~200 MB | `./instalar-rea.sh` |
| `artifacts/designarena-2api/` (corpus de terceiros **com PII**) | 9,8 MB | `./artifacts/buscar-corpus-designarena.sh` |
| `artifacts/evidence-*` (bundles de evidência REA) | ~123 MB | comandos da §10 do relatório |
| `artifacts/jsapp-small/`, `jsapp-tiny/` | ~190 KB | cp dos bundles do corpus |

> **Por quê:** o corpus contém um Bearer JWT + e-mail reais de um usuário capturado (PII de terceiro, expirado) — não deve ser republicado; e os binários/evidências são grandes demais para o Git. Tudo o que **produzimos** (relatório, tutorial, scripts, docs) está versionado.

## Estudo de caso — resumo

O DesignArena (Arcada Labs → "Intelligence" desde 22/11/2026) é um benchmark crowdsourced onde usuários votam em gerações cegas de modelos de IA. Análise REA offline (HAR de 52 registros + 10 bundles JS + página ao vivo) revelou: Next.js/Turbopack/Vercel, Firebase Auth (Google, JWT RS256 de 1 h), Supabase Storage com URLs assinadas, geração via fal.ai/direta (Imagen 4, Seedream v4/v5, FLUX.2, Recraft), leaderboard Elo Bradley-Terry e anti-bot próprio (PBKDF2+AES-GCM). Detalhes completos no relatório.
