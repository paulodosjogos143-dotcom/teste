#!/usr/bin/env node
/**
 * arena-clone — clone do DesignArena/Intelligence com:
 *   • Modo ARENA  : N modelos geram em paralelo, você vota cegamente, depois o reveal
 *   • Modo CONVERSA: escolhe UM modelo e conversa com ele (streaming SSE)
 *   • Leaderboard local (Elo) alimentado pelos seus votos
 *
 * Backend: qualquer API compatível com OpenAI (OpenRouter, OpenAI, LM Studio, Ollama…)
 * Sem chave → MODO DEMO (respostas simuladas por modelo, funciona offline).
 *
 * Uso:  node server.js   →  http://localhost:3000
 * Config: config.json (veja config.example.json) ou env OPENAI_API_KEY / OPENROUTER_API_KEY
 */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const CONFIG_FILE = path.join(ROOT, 'config.json');
const STATE_FILE = path.join(DATA, 'state.json');

/* ---------------- config ---------------- */
const DEFAULT_MODELS = [
  { id: 'openai/gpt-4o-mini',            name: 'GPT-4o mini',      provider: 'OpenAI',    color: '#10a37f' },
  { id: 'anthropic/claude-3.5-haiku',    name: 'Claude 3.5 Haiku', provider: 'Anthropic', color: '#d97757' },
  { id: 'google/gemini-2.0-flash-001',   name: 'Gemini 2.0 Flash', provider: 'Google',    color: '#4285f4' },
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Llama 3.3 70B', provider: 'Meta',    color: '#7c3aed' },
  { id: 'qwen/qwen-2.5-72b-instruct',    name: 'Qwen 2.5 72B',     provider: 'Qwen',      color: '#611f69' },
  { id: 'deepseek/deepseek-chat-v3-0324', name: 'DeepSeek V3',     provider: 'DeepSeek',  color: '#4d6bfe' },
  { id: 'mistralai/mistral-large',       name: 'Mistral Large',    provider: 'Mistral',   color: '#fa520f' },
  { id: 'x-ai/grok-2-1212',              name: 'Grok 2',           provider: 'xAI',       color: '#1d9bf0' },
];

function loadConfig() {
  let file = {};
  try { file = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch (_) {}
  const envKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || '';
  const baseUrl = file.baseUrl || process.env.OPENAI_BASE_URL ||
    (process.env.OPENROUTER_API_KEY ? 'https://openrouter.ai/api/v1' : 'https://api.openai.com/v1');
  const apiKey = file.apiKey || envKey;
  const models = Array.isArray(file.models) && file.models.length ? file.models : DEFAULT_MODELS;
  return { baseUrl, apiKey, models, demo: !apiKey };
}

let cfg = loadConfig();

/* ---------------- state (votos/leaderboard) ---------------- */
let state = { arenas: {}, leaderboard: {} };
try { if (fs.existsSync(STATE_FILE)) state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (_) {}
function saveState() {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}
function modelMeta(id) {
  return cfg.models.find(m => m.id === id) || { id, name: id.split('/').pop(), provider: '?', color: '#888' };
}

/* ---------------- geração ---------------- */
const DEMO_STYLES = [
  (p) => `🧠 **Análise rápida**\n\nSobre "${p}":\n1. Contexto — entendo o que você pediu; aqui vai uma resposta estruturada.\n2. Desenvolvimento — pontos principais, prós e contras, e um exemplo concreto.\n3. Conclusão — recomendação prática e próximo passo.\n\n(era de demonstração: configure uma chave em config.json para respostas reais)`,
  (p) => `🎨 **Modo criativo**\n\n"${p}" me inspirou! Imagina assim: uma história curta com metáforas, humor leve e uma virada no final. Posso detalhar personagens, cenário e tom se você quiser.\n\n(era de demonstração — respostas reais exigem uma chave de API)`,
  (p) => `⚙️ **Resposta técnica**\n\nPara "${p}":\n- Requisitos: …\n- Passos: 1) … 2) … 3) …\n- Riscos: …\n- Teste: valide com um caso simples primeiro.\n\n(era de demonstração)`,
  (p) => `💬 **Conversa descontraída**\n\nBoa pergunta! "${p}" dá pra responder de um monte de jeito. Me conta mais detalhes que eu aprofundo — ou se preferir, já vai uma resposta completa mesmo assim. 😄\n\n(era de demonstração)`,
  (p) => `📋 **Resposta objetiva**\n\n"${p}" → resumo em 3 linhas: (a) o essencial, (b) o cuidado principal, (c) a ação sugerida. Quer a versão longa?\n\n(era de demonstração)`,
];

function demoGenerate(modelId, prompt) {
  // estilo determinístico por modelo → cada coluna tem um jeito próprio,
  // MAS o nome do modelo nunca aparece antes do reveal (votação cega!)
  let h = 0; for (const c of modelId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const style = DEMO_STYLES[h % DEMO_STYLES.length];
  return new Promise(resolve => setTimeout(() =>
    resolve(style(prompt)), 400 + (h % 900)));
}

async function realGenerate(modelId, messages) {
  const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'authorization': `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({ model: modelId, messages, temperature: 0.8 }),
  });
  if (!res.ok) throw new Error(`provider ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '(resposta vazia)';
}

async function generateText(modelId, prompt, history = []) {
  const messages = [...history, { role: 'user', content: prompt }];
  if (cfg.demo) return demoGenerate(modelId, prompt);
  return realGenerate(modelId, messages);
}

/* ---------------- Elo (leaderboard local) ---------------- */
function eloUpdate(winnerId, loserId, K = 32) {
  const lb = state.leaderboard;
  for (const id of [winnerId, loserId]) {
    if (!lb[id]) lb[id] = { elo: 1000, wins: 0, losses: 0, games: 0 };
  }
  const w = lb[winnerId], l = lb[loserId];
  const expW = 1 / (1 + 10 ** ((l.elo - w.elo) / 400));
  w.elo = Math.round(w.elo + K * (1 - expW));
  l.elo = Math.round(l.elo + K * (0 - (1 - expW)));
  w.wins++; w.games++; l.losses++; l.games++;
  saveState();
}

/* ---------------- HTTP helpers ---------------- */
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 2e6) { reject(new Error('body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

/* ---------------- rotas ---------------- */
async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;

  // GET /api/models
  if (method === 'GET' && p === '/api/models')
    return json(res, 200, { demo: cfg.demo, baseUrl: cfg.demo ? null : cfg.baseUrl, models: cfg.models });

  // POST /api/chat  {model, messages:[{role,content}]} → SSE
  if (method === 'POST' && p === '/api/chat') {
    const { model, messages } = await readBody(req);
    if (!model || !Array.isArray(messages)) return json(res, 400, { error: 'model e messages obrigatórios' });
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache', connection: 'keep-alive', 'x-accel-buffering': 'no',
    });
    const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
    try {
      if (cfg.demo) {
        const full = await demoGenerate(model, messages[messages.length - 1]?.content || '');
        for (const line of full.split('\n')) { send({ delta: line + '\n' }); await new Promise(r => setTimeout(r, 40)); }
      } else {
        const r = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'authorization': `Bearer ${cfg.apiKey}` },
          body: JSON.stringify({ model, messages, stream: true, temperature: 0.8 }),
        });
        if (!r.ok) throw new Error(`provider ${r.status}: ${(await r.text()).slice(0, 300)}`);
        const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split('\n'); buf = lines.pop();
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const d = line.slice(5).trim();
            if (d === '[DONE]') continue;
            try { const j = JSON.parse(d); const delta = j.choices?.[0]?.delta?.content; if (delta) send({ delta }); } catch (_) {}
          }
        }
      }
      send({ done: true });
    } catch (e) { send({ error: String(e.message || e) }); }
    return res.end();
  }

  // POST /api/arena  {prompt, modelIds:[]}
  if (method === 'POST' && p === '/api/arena') {
    const { prompt, modelIds } = await readBody(req);
    if (!prompt || !Array.isArray(modelIds) || modelIds.length < 2)
      return json(res, 400, { error: 'prompt e modelIds (mínimo 2) obrigatórios' });
    const id = crypto.randomUUID();
    state.arenas[id] = {
      id, prompt, modelIds, status: 'initiated', revealed: false,
      generations: modelIds.map(m => ({ id: crypto.randomUUID(), modelId: m, status: 'pending', content: null, timeMs: null })),
      votes: [], createdAt: new Date().toISOString(),
    };
    saveState();
    return json(res, 200, { id });
  }

  // POST /api/arena/:id/generate
  if (method === 'POST' && /^\/api\/arena\/[^/]+\/generate$/.test(p)) {
    const id = p.split('/')[3];
    const a = state.arenas[id];
    if (!a) return json(res, 404, { error: 'arena não encontrada' });
    if (a.status !== 'initiated') return json(res, 409, { error: `status atual: ${a.status}` });
    a.status = 'generating'; saveState();
    for (const g of a.generations) {
      const t0 = Date.now();
      generateText(g.modelId, a.prompt)
        .then(content => { g.content = content; g.status = 'ready'; })
        .catch(e => { g.content = `⚠️ erro: ${e.message}`; g.status = 'failed'; })
        .finally(() => { g.timeMs = Date.now() - t0;
          if (a.generations.every(x => x.status !== 'pending')) { a.status = 'ready'; saveState(); } else saveState(); });
    }
    return json(res, 200, { ok: true, status: 'generating' });
  }

  // GET /api/arena/:id  (sem identidade dos modelos antes do reveal!)
  if (method === 'GET' && /^\/api\/arena\/[^/]+$/.test(p)) {
    const a = state.arenas[p.split('/')[3]];
    if (!a) return json(res, 404, { error: 'arena não encontrada' });
    return json(res, 200, {
      id: a.id, prompt: a.prompt, status: a.status, revealed: a.revealed, votes: a.votes.length,
      totalPairs: (a.modelIds.length * (a.modelIds.length - 1)) / 2,
      generations: a.generations.map(g => ({
        id: g.id, status: g.status, content: g.content, timeMs: g.timeMs,
        ...(a.revealed ? { model: modelMeta(g.modelId) } : {}),
      })),
    });
  }

  // POST /api/arena/:id/vote  {winnerId, loserId}
  if (method === 'POST' && /^\/api\/arena\/[^/]+\/vote$/.test(p)) {
    const a = state.arenas[p.split('/')[3]];
    if (!a) return json(res, 404, { error: 'arena não encontrada' });
    if (a.revealed) return json(res, 409, { error: 'arena já revelada' });
    const { winnerId, loserId } = await readBody(req);
    const w = a.generations.find(g => g.id === winnerId), l = a.generations.find(g => g.id === loserId);
    if (!w || !l || w === l) return json(res, 400, { error: 'gerações inválidas' });
    a.votes.push({ winnerId, loserId, at: new Date().toISOString() });
    eloUpdate(w.modelId, l.modelId);
    return json(res, 200, { ok: true, votes: a.votes.length });
  }

  // GET /api/arena/:id/reveal
  if (method === 'GET' && /^\/api\/arena\/[^/]+\/reveal$/.test(p)) {
    const a = state.arenas[p.split('/')[3]];
    if (!a) return json(res, 404, { error: 'arena não encontrada' });
    a.revealed = true; saveState();
    return json(res, 200, {
      id: a.id,
      models: Object.fromEntries(a.generations.map(g => [g.id, modelMeta(g.modelId)])),
      results: a.generations.map(g => ({ id: g.id, model: modelMeta(g.modelId), timeMs: g.timeMs })),
    });
  }

  // GET /api/leaderboard
  if (method === 'GET' && p === '/api/leaderboard') {
    const rows = Object.entries(state.leaderboard).map(([id, s]) => ({ model: modelMeta(id), ...s }))
      .sort((x, y) => y.elo - x.elo);
    return json(res, 200, { demo: cfg.demo, rows });
  }

  json(res, 404, { error: 'rota desconhecida' });
}

/* ---------------- servidor ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);

    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const full = path.normalize(path.join(PUBLIC, file));
    if (!full.startsWith(PUBLIC)) return json(res, 403, { error: 'fora do diretório público' });
    if (!fs.existsSync(full)) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(full)] || 'application/octet-stream' });
    return fs.createReadStream(full).pipe(res);
  } catch (e) {
    if (!res.headersSent) json(res, 500, { error: String(e.message || e) });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`arena-clone em http://localhost:${PORT}  (bind ${HOST})`);
  console.log(cfg.demo
    ? 'MODO DEMO ativo — sem chave de API. Coloque uma chave em config.json (veja config.example.json) para respostas reais.'
    : `MODO REAL — ${cfg.baseUrl} · ${cfg.models.length} modelos · ${cfg.models.map(m => m.name).join(', ')}`);
});
