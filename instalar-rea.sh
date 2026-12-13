#!/usr/bin/env bash
# instalar-rea.sh — instalação reproduzível do REA (Reverse Engineer Anything) neste workspace.
# Testado em 2026-12-13 com rea-agents 7.1.0 / Node v26.15.0.
# Requisitos de engines do rea-agents: node ^22.23.4 || ^24.22.1 || >=26.12.1
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NODE_PREFIX="$ROOT/.node-runtime/package"
NODE_TARBALL="$ROOT/.node-runtime/node.tgz"
NODE_VERSION="26.15.0"

echo "==> [1/4] Node.js portátil ${NODE_VERSION} (o node do sistema pode não atender aos engines)"
mkdir -p "$ROOT/.node-runtime"
if [ ! -x "$NODE_PREFIX/bin/node" ]; then
  curl -sSL -o "$NODE_TARBALL" \
    "https://registry.npmjs.org/node-linux-x64/-/node-linux-x64-${NODE_VERSION}.tgz"
  tar -xzf "$NODE_TARBALL" -C "$ROOT/.node-runtime"
fi
export PATH="$NODE_PREFIX/bin:$PATH"
node -v   # deve imprimir v26.15.0

echo "==> [2/4] Pacote rea-agents (CLI + servidor MCP)"
npm install -g rea-agents
rea --version   # deve imprimir 7.1.0

echo "==> [3/4] PATH persistente (symlinks + ~/.bashrc)"
mkdir -p "$HOME/.local/bin"
ln -sf "$NODE_PREFIX/bin/rea"         "$HOME/.local/bin/rea"
ln -sf "$NODE_PREFIX/bin/rea-agents"  "$HOME/.local/bin/rea-agents"
ln -sf "$NODE_PREFIX/bin/node"        "$HOME/.local/bin/node"
grep -q '.local/bin' "$HOME/.bashrc" 2>/dev/null ||
  echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$HOME/.bashrc"

echo "==> [4/4] Verificação de saúde"
rea doctor || true
echo
echo "Pronto. Use:  rea --help   |   rea guidance --query '<tema>'   |   npx rea-agents setup (para registrar no seu agente IA)"
echo "Documentação: https://rea.tools/get-started/  ·  Tutorial PT-BR: tutorial-rea.md"
