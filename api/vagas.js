// Guarda e devolve a meta de vagas da imersão (total, vendidas e prazo), igual para todo mundo que abre o painel.
// Usa o banco gratuito Upstash Redis criado pela aba Storage da Vercel (as variáveis entram sozinhas no projeto):
//   KV_REST_API_URL / KV_REST_API_TOKEN   ou   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
const CHAVE = 'marmorizou:imersao:vagas';
const PADRAO = { total: 100, vendidas: 0, prazo: '2026-12-15', atualizado_em: null };

function banco() {
  const env = process.env;
  // aceita qualquer prefixo que a Vercel colocar (ex.: STORAGE_KV_REST_API_URL)
  const acha = (fim) => { const k = Object.keys(env).filter((n) => n.endsWith(fim) && !/READ_ONLY/.test(n)).sort((a, b) => a.length - b.length)[0]; return k ? env[k] : ''; };
  const url = (env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || acha('KV_REST_API_URL') || acha('REDIS_REST_URL') || '').trim().replace(/\/$/, '');
  const token = (env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || acha('KV_REST_API_TOKEN') || acha('REDIS_REST_TOKEN') || '').trim();
  return url && token ? { url, token } : null;
}

async function comando(b, args) {
  const r = await (module.exports._fetch || fetch)(b.url, {
    method: 'POST', headers: { authorization: 'Bearer ' + b.token, 'content-type': 'application/json' }, body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'Banco respondeu ' + r.status);
  return j.result;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

const inteiro = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= min && n <= max ? n : null; };

async function lerCorpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  return new Promise((ok) => { let t = ''; req.on('data', (c) => { t += c; if (t.length > 5000) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(t || '{}')); } catch (e) { ok({}); } }); req.on('error', () => ok({})); });
}

module.exports = async function handler(req, res) {
  const b = banco();
  if (req.method === 'GET') {
    if (!b) return send(res, 200, { ...PADRAO, salvo: false, aviso: 'O banco das vagas ainda não foi ligado na Vercel. O número digitado não fica salvo para os outros.' });
    try {
      const v = await comando(b, ['GET', CHAVE]);
      return send(res, 200, { ...PADRAO, ...(v ? JSON.parse(v) : {}), salvo: true });
    } catch (e) { return send(res, 200, { ...PADRAO, salvo: false, aviso: 'Não foi possível ler as vagas salvas agora.' }); }
  }
  if (req.method === 'POST') {
    if (!b) return send(res, 503, { error: 'O banco das vagas ainda não foi ligado na Vercel (aba Storage → Upstash Redis).' });
    const corpo = await lerCorpo(req);
    let atual = PADRAO;
    try { const v = await comando(b, ['GET', CHAVE]); if (v) atual = { ...PADRAO, ...JSON.parse(v) }; } catch (e) { /* usa o padrão */ }
    const novo = { ...atual };
    if (corpo.total != null) { const t = inteiro(corpo.total, 1, 100000); if (t == null) return send(res, 400, { error: 'Total de vagas inválido.' }); novo.total = t; }
    if (corpo.vendidas != null) { const v = inteiro(corpo.vendidas, 0, 100000); if (v == null) return send(res, 400, { error: 'Número de vagas vendidas inválido.' }); novo.vendidas = v; }
    if (corpo.prazo != null) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(corpo.prazo))) return send(res, 400, { error: 'Data inválida.' }); novo.prazo = String(corpo.prazo); }
    novo.atualizado_em = new Date().toISOString();
    try { await comando(b, ['SET', CHAVE, JSON.stringify(novo)]); } catch (e) { return send(res, 502, { error: 'Não foi possível salvar agora. Tente de novo.' }); }
    return send(res, 200, { ...novo, salvo: true });
  }
  res.setHeader('Allow', 'GET, POST');
  return send(res, 405, { error: 'Método não permitido.' });
};
module.exports._fetch = null;
