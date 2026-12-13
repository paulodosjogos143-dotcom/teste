#!/usr/bin/env bash
# buscar-corpus-designarena.sh — rebaixa o corpus de terceiros usado no relatório de RE.
# Fonte: github.com/lza6/designarena-2api-python (Apache-2.0, 16★)
#   - HAR de captura F12 do www.designarena.ai (52 registros, 2,1 MB)
#   - 11 arquivos .txt passo-a-passo do fluxo de torneio/voto
#   - 10 bundles JS/TS extraídos do site
#
# ATENÇÃO: os .txt de captura contêm um Bearer JWT + e-mail reais de um usuário
# da captura (expirados, mas são PII de terceiro). Por isso esta pasta NÃO é
# versionada no Git (.gitignore) — regenere sob demanda e não publique.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="$ROOT/designarena-2api"

if [ -d "$DEST/.git" ]; then
  echo "Corpus já existe em: $DEST (git pull para atualizar)"
else
  git clone --depth 1 https://github.com/lza6/designarena-2api-python.git "$DEST"
fi

echo
echo "Conteúdo:"
du -sh "$DEST"
ls "$DEST"
echo
echo "Corpus pronto para as análises do relatório (artifacts/relatorio-re-designarena.md §10):"
echo "  rea inspect-web-network-capture \"\$DEST/DesignArena-2ApiF12抓包记录（…）/www.designarena.ai.har\" har \\"
echo "      --detail summary --evidence_output artifacts/evidence-webcapture --format json"
echo "  rea analyze-javascript-application \"\$DEST/DesignArena-2Api网站源代码（…）\" \\"
echo "      --detail summary --evidence_output artifacts/evidence-jsapp --format json"
