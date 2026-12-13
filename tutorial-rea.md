# Tutorial REA — como usar (PT-BR)

**REA (Reverse Engineer Anything)** — v7.1.0 · MIT · github.com/morluto/rea
Reescrito para este workspace em 2026-12-13.

---

## 1. Tem site, .exe ou .apk?

| Formato | Existe? | Onde |
|---|---|---|
| **Site oficial** | ✅ Sim | **https://rea.tools** — guia de instalação em [rea.tools/get-started](https://rea.tools/get-started/), tutoriais em [rea.tools/guides](https://rea.tools/guides/), FAQ em [rea.tools/faq](https://rea.tools/faq/), exemplos práticos em [rea.tools/showcase](https://rea.tools/showcase/) |
| **.exe (Windows)** | ❌ Não | Não há instalador/executável para baixar. As "releases" no GitHub são apenas **tags do pacote npm** (`rea-agents-7.1.0`, sem assets). A distribuição é **via npm** — e o npm funciona em Windows, macOS e Linux |
| **.apk (Android)** | ❌ Não | O REA **não é um app**. Ele é uma **ferramenta de linha de comando + servidor MCP** que roda no seu computador. (O tópico "android" do repositório é porque ele **analis**a APKs de outros apps, não porque ele tenha um APK próprio) |
| **Outros oficiais** | ✅ | **GitHub:** github.com/morluto/rea · **npm:** npmjs.com/package/rea-agents · **README em português:** [docs/readme/README_pt-BR.md](https://github.com/morluto/rea/blob/main/docs/readme/README_pt-BR.md) · **Discord:** discord.gg/GkcryMnJDM · **X:** @reatools |

> **Regra de ouro do projeto:** baixe REA **apenas** deste repositório, de rea.tools ou do pacote npm `rea-agents`. Qualquer .exe/.apk "por fora" é golpe.

---

## 2. Requisitos

- **Node.js** `^22.23.4 || ^24.22.1 || >=26.12.1` (obrigatório)
- Um **agente de IA** compatível (Claude Code, etc.) para o uso via MCP — ou uso puro via CLI sem agente
- Opcional, conforme o tipo de análise:
  - **Binários nativos** (exe/elf/lib): um provider de descompilação — **Ghidra** (grátis, o setup pode instalar), **Hopper**, **IDA** ou **JEB** (com licença própria)
  - **APKs:** `jadx`/`apktool` (o doctor detecta)
  - **Sites ao vivo:** Playwright/navegador (para capturas; offline basta um **HAR**)
  - **.NET / Electron / firmware:** incluídos no próprio CLI

---

## 3. Instalação (no seu PC)

Abra o terminal numa pasta de trabalho (**fora** do projeto que você vai analisar) e rode:

```bash
npx rea-agents setup
```

O assistente:
1. Detecta seus agentes de IA e **faz backup** da configuração antes de mexer;
2. Mostra um **plano de setup** — você aprova;
3. Registra o servidor **MCP** no seu agente;
4. Pergunta se quer instalar engines (ex.: Hopper/Ghidra);
5. Você **reinicia o agente** e está pronto.

Verifique a saúde do sistema:

```bash
npx rea-agents doctor      # ou: rea doctor, se o PATH já incluir o binário
rea --version              # deve imprimir 7.1.0
```

`doctor` lista providers configurados (ghidra, ida, jadx…) e o que falta — ele verdes/vermelhos com a correção exata para cada item.

**Atualizar depois:**

```bash
npx rea-agents@latest setup
```

**Desinstalar:** `npm uninstall -g rea-agents` (e remover o registro MCP que o setup criou).

---

## 4. Modo de uso A — com agente de IA (recomendado)

Depois do setup, é só **conversar** com seu agente. O agente chama as ferramentas do REA sozinho, lê a evidência e te explica. Exemplos de perguntas:

- *"Analise este app e me explique como funciona a feature X"*
- *"Por que este site faz essa requisição? Rastreie o fluxo completo"*
- *"Descompile a função em 0x100000368 e me diga o que ela faz"*
- *"Compare as duas versões do APK e diga o que mudou"*
- *"Reconstrua a regra do jogo dinossauro e adicione um slider de velocidade"*

Fluxo oficial (do README): **você pergunta** → **REA olha por dentro** (Hopper/Ghidra/IDA/capturas) → **agente lê a evidência** (código, onde é usado, o que é desconhecido) → **agente explica ou reconstrói** uma versão para o seu projeto.

Guias para colar como prompt:
- Primeira investigação: https://rea.tools/first-investigation/
- Nunca usou agente de IA: https://rea.tools/guides/new-to-ai-agents/

---

## 5. Modo de uso B — direto pela linha de comando (CLI)

O CLI faz as mesmas análises **sem agente**. São ~230 comandos; veja todos com:

```bash
rea --help
```

### Comandos do dia a dia

```bash
# Saúde e configuração
rea doctor
rea config                          # mostra/salva settings de providers

# Visão geral de um artefato (o comando "porta de entrada")
rea analyze  /caminho/do/app        # overview de um app
rea inspect  /caminho/do/artefato   # observações + próximos passos sugeridos
rea inspect-artifact arquivo.js     # inspeciona1 arquivo e recomanda a próxima análise

# Sítios/JS — reconstrução estática (sem executar o código)
rea analyze-javascript-application /pasta/do/bundle --json
rea inspect-web-network-capture captura.har har          # analisa um HAR
rea export-web-scripts ...            # exporta scripts retidos p/ análise

# Consulta interna de "como fazer" (guidance embutido no pacote)
rea guidance --query "har endpoints" --limit 5
rea guidance --action read --locator "<locator>"

# Perguntas em linguagem natural sobre workflows
rea help "como analisar um APK"
```

### Flags úteis (valem para quase tudo)

| Flag | Função |
|---|---|
| `--format json\|md\|csv\|tsv\|toon\|yaml` | formato da saída |
| `--filter-output chave,chave.baz` | filtra campos do JSON de saída |
| `--detail summary\|complete` | resumo vs. evidência completa |
| `--evidence_output <dir>` | salva o pacote de **Evidence** completo em disco |
| `--evidence-bundle <arquivo>` | reutiliza evidência já salva (sem reanalisar) |
| `--token-limit N` / `--token-offset N` | paginação de saída longa |
| `--schema` | mostra o JSON Schema dos argumentos de qualquer comando |
| `--timings` | mede o tempo de cada chamada |

### Exemplo real (o que fizemos no designarena.ai)

```bash
# 1) Inspecionar um bundle JS → ele mesmo sugere o próximo passo
rea inspect-artifact page-56643837fd0498e8.js --format json

# 2) Analisar a captura de rede (HAR) sem tocar na rede
rea inspect-web-network-capture www.designarena.ai.har har \
    --detail summary --evidence_output ./evidencia-web

# 3) Reconstruir estaticamente o app JavaScript inteiro
rea analyze-javascript-application ./site-source \
    --detail summary --evidence_output ./evidencia-js

# 4) Consultar a visão de rotas de uma evidência salva
rea inspect-analysis-view \
  '{"source":{"kind":"retained-evidence","evidence_id":"ev_..."},
    "view":{"kind":"javascript-routes","collection":"routes","limit":50}}' \
  --evidence-bundle ./evidencia-js --format json
```

---

## 6. O que dá para analisar

- **Sites e web apps** (bundles JS, HAR, RSC, capturas de navegador)
- **Apps Electron/JS** (grafo de aplicação estático, endpoints, rotas)
- **Binários nativos** .exe/.elf/.so/.dylib (descompilação via Ghidra/IDA/Hopper)
- **APKs Android** (manifest, classes, métodos, JNI, assinaturas)
- **.NET / assemblies**, **WASM**, **firmware** (UEFI, FIT, uImage), **crash reports .ips**
- **Atividade registrada**: processos, cenários de navegador/desktop, capturas de rede
- **Linguagens**: assembly → C reconstruído (Rust/C/Go/Swift/Kotlin/Java/Python…)

Cada resultado vem com **evidência + limitações + grau de confiança** — o REA nunca deixa parecer que observou algo que só deduziu estaticamente.

---

## 7. Boas práticas

1. **Rode de uma pasta fora do alvo** (o setup avisa) e guarde os `--evidence_output` junto ao projeto.
2. **Preserve os `ev_...`** (IDs de evidência): eles permitem consultar vistas depois sem reanalisar (`inspect-analysis-view`).
3. **Consulte o guidance antes de improvisar:** `rea guidance --query "<tema>"`.
4. **`--schema` é seu amigo:** todo comando mostra o contrato exato dos argumentos.
5. **Capturas valem mais que execução ao vivo** para sites: grave um HAR no seu navegador (DevTools → Network → Export HAR) e analise offline.
6. **Uso lícito:** o DISCLAIMER do projeto restringe a pesquisa, educação e análise de software que você possui ou está autorizado a examinar.

---

## 8. Instalação neste sandbox (já feita)

- Node **v26.15.0** portátil em `/home/user/teste/.node-runtime/package` (o Node do sistema era incompatível)
- `rea-agents` **7.1.0** instalado globalmente nesse prefixo
- PATH persistido: symlinks em `~/.local/bin/{rea,node,rea-agents}` + export no `~/.bashrc`
- Teste: `bash -lc 'rea --version'` → `7.1.0` · `rea doctor` roda (sem providers de descompilação configurados — ok para uso offline de JS/HAR)
- ⚠️ Observação deste ambiente: o sandbox **não tem egress TLS** para sites arbitrários (só github/npm/pypi) — então capturas ao vivo de sites são impossíveis aqui; trabalhe com **artefatos locais** (HAR, bundles exportados).

---

## 9. Referências rápidas

| Recurso | Link |
|---|---|
| Site + setup guiado | https://rea.tools/get-started/ |
| Primeira investigação | https://rea.tools/first-investigation/ |
| Guias (incl. Ghidra/IDA+IA, RL environments) | https://rea.tools/guides/ |
| FAQ | https://rea.tools/faq/ |
| Case studies (Dino, Notion, Aegis, DX-Ball, CTF…) | https://rea.tools/showcase/ |
| README PT-BR | https://github.com/morluto/rea/blob/main/docs/readme/README_pt-BR.md |
| Instalação detalhada / troubleshooting | github.com/morluto/rea/blob/main/docs/getting-started/installation.md |
| CLI e Evidence (referência) | github.com/morluto/rea/blob/main/docs/getting-started/cli.md |
| Discord | https://discord.gg/GkcryMnJDM |
