// Testes sem rede: Meta simulado e banco das vagas simulado. Rode com: npm test
const assert = require('assert');
const { montar } = require('./mockmeta.js');
process.env.META_ACCESS_TOKEN = 'TOKEN_DE_TESTE';

const W = '[QH4] [LEADS - WPP] [IMERSAO MARMORIZOU CAMP 27]', L = '[QH4] [LEADS - LP] [IMERSAO MARMORIZOU CAMP 27]', P = '[QH4] [LEADS] [MENTORIA]';
const row = (campaign, adset_name, ad_name, spend, conv, lead) => ({ campaign, adset_name, ad_name, spend, impressions: spend * 40, reach: spend * 25, link_clicks: Math.round(spend / 3),
  actions_onsite_conversion_messaging_conversation_started_7d: conv, actions_offsite_conversion_fb_pixel_lead: lead });
const RAW = {
  criativos: [row(W, '[PUB QUENTE]', 'AD VID - 1', 100, 5, 0), row(W, '[LOOKLIKE]', 'AD VID - 2', 60, 1, 0), row(L, '[PUB QUENTE]', 'AD VID - 3', 80, 0, 8), row(L, '[LOOKLIKE]', 'AD IMG - 1', 40, 0, 0), row(P, '[ABERTO]', 'AD MENTORIA', 500, 0, 30)],
  diario: [{ date: '2026-11-25', campaign: W, spend: 80, impressions: 3000, link_clicks: 40, actions_onsite_conversion_messaging_conversation_started_7d: 3 }, { date: '2026-11-26', campaign: L, spend: 50, impressions: 2000, link_clicks: 20, actions_offsite_conversion_fb_pixel_lead: 4 }, { date: '2026-11-26', campaign: P, spend: 300, impressions: 9000, link_clicks: 90, actions_offsite_conversion_fb_pixel_lead: 9 }],
};

function chama(handler, req) {
  return new Promise((ok) => {
    const res = { headers: {}, statusCode: 200, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); ok(this); } };
    handler(req, res);
  });
}

(async () => {
  const dados = require('../api/dados.js');
  global.fetch = montar(RAW);
  let r = await chama(dados, { query: { start: '2026-11-01', end: '2026-11-26' } });
  assert.strictEqual(r.statusCode, 200, JSON.stringify(r.body));
  const b = r.body;
  assert.ok(b.anuncios.every((a) => a.campanha.includes('CAMP 27')), 'só campanhas da imersão');
  assert.strictEqual(b.campanhas.length, 2);
  const cw = b.campanhas.find((c) => c.nome.includes('WPP')), cl = b.campanhas.find((c) => c.nome.includes('LP'));
  assert.strictEqual(cw.chave, 'conversa'); assert.strictEqual(cl.chave, 'lead_site');
  assert.strictEqual(cw.conv.conversa, 6); assert.strictEqual(cl.conv.lead_site, 8);
  assert.strictEqual(b.dias.length, 2, 'dia a dia sem a mentoria');
  assert.ok(global.fetch.pedidos.filter((p) => p.endsWith('/insights')).length === 2);

  // vagas: sem banco → padrão e aviso
  const vagas = require('../api/vagas.js');
  r = await chama(vagas, { method: 'GET' });
  assert.strictEqual(r.body.total, 100); assert.strictEqual(r.body.salvo, false);
  r = await chama(vagas, { method: 'POST', body: { vendidas: 40 } });
  assert.strictEqual(r.statusCode, 503);

  // vagas: com banco simulado
  process.env.STORAGE_KV_REST_API_URL = 'https://kv.exemplo'; process.env.STORAGE_KV_REST_API_TOKEN = 'x'; process.env.STORAGE_KV_REST_API_READ_ONLY_TOKEN = 'ro';
  const store = {};
  vagas._fetch = async (u, init) => { const [cmd, k, v] = JSON.parse(init.body); if (cmd === 'SET') store[k] = v; return { ok: true, status: 200, json: async () => ({ result: cmd === 'GET' ? (store[k] || null) : 'OK' }) }; };
  r = await chama(vagas, { method: 'POST', body: { vendidas: 41 } });
  assert.strictEqual(r.body.vendidas, 41); assert.strictEqual(r.body.total, 100); assert.ok(r.body.atualizado_em);
  r = await chama(vagas, { method: 'GET' });
  assert.strictEqual(r.body.vendidas, 41); assert.strictEqual(r.body.salvo, true);
  r = await chama(vagas, { method: 'POST', body: { vendidas: -3 } });
  assert.strictEqual(r.statusCode, 400);
  r = await chama(vagas, { method: 'POST', body: { total: 120, prazo: '2026-12-20' } });
  assert.strictEqual(r.body.total, 120); assert.strictEqual(r.body.vendidas, 41); assert.strictEqual(r.body.prazo, '2026-12-20');

  // limite do Meta sem dados guardados → erro claro
  const dados2 = (delete require.cache[require.resolve('../api/dados.js')], require('../api/dados.js'));
  global.fetch = montar(RAW, { limite: true });
  r = await chama(dados2, { query: { start: '2026-11-01', end: '2026-11-26' } });
  assert.ok(r.statusCode >= 400 && /pausa|limite/i.test(r.body.error), JSON.stringify(r.body));
  console.log('OK: todos os testes passaram');
})().catch((e) => { console.error(e); process.exit(1); });
