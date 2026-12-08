// Graph API simulada a partir de um conjunto de linhas {campaign, adset_name, ad_name, spend, ...}
const a = (type, value) => ({ action_type: type, value: String(value) });
function montar(raw, opts = {}) {
  const camps = {}, adsets = {}, ads = {};
  const cid = (n) => 'C' + (Object.keys(camps).indexOf(n) + 1);
  raw.criativos.forEach((r) => {
    if (!camps[r.campaign]) camps[r.campaign] = { id: 'C' + (Object.keys(camps).length + 1), name: r.campaign, objective: r.campaign.includes('WPP') ? 'OUTCOME_ENGAGEMENT' : 'OUTCOME_LEADS', effective_status: 'ACTIVE', start_time: r.campaign.includes('MENTORIA') ? '2026-09-15T10:00:00-0300' : '2026-10-09T08:00:00-0300' };
    const sk = r.campaign + '|' + r.adset_name;
    if (!adsets[sk]) adsets[sk] = { id: 'S' + (Object.keys(adsets).length + 1), name: r.adset_name,
      optimization_goal: r.campaign.includes('WPP') ? 'CONVERSATIONS' : 'OFFSITE_CONVERSIONS',
      promoted_object: r.campaign.includes('WPP') ? { page_id: '1' } : { pixel_id: '1', custom_event_type: 'LEAD' } };
    const id = String(9000 + Object.keys(ads).length);
    const n = parseInt((r.ad_name.match(/\d+/) || ['1'])[0], 10);
    ads[id] = { id, name: r.ad_name, effective_status: (opts.pausados || []).includes(r.ad_name) ? 'PAUSED' : 'ACTIVE', campaign_id: camps[r.campaign].id, adset_id: adsets[sk].id,
      adset: adsets[sk], campaign: camps[r.campaign], preview_shareable_link: 'https://fb.me/' + id,
      creative: { thumbnail_url: 'https://picsum.photos/seed/marm' + n + '/480/600', object_type: r.ad_name.includes('VID') ? 'VIDEO' : 'SHARE', video_id: r.ad_name.includes('VID') ? '1' : undefined },
      _row: r };
  });
  const linhaAd = (ad) => { const r = ad._row; const acts = [];
    if (r.actions_onsite_conversion_messaging_conversation_started_7d) acts.push(a('onsite_conversion.messaging_conversation_started_7d', r.actions_onsite_conversion_messaging_conversation_started_7d));
    if (r.actions_offsite_conversion_fb_pixel_lead) acts.push(a('offsite_conversion.fb_pixel_lead', r.actions_offsite_conversion_fb_pixel_lead), a('lead', r.actions_offsite_conversion_fb_pixel_lead));
    return { ad_id: ad.id, adset_id: ad.adset_id, campaign_id: ad.campaign_id, campaign_name: ad.campaign.name, spend: String(r.spend), impressions: String(r.impressions), reach: String(r.reach || 0), clicks: String(Math.round(r.link_clicks * 1.4)), inline_link_clicks: String(r.link_clicks), actions: acts }; };
  // dias: desloca as datas para terminar em "fimDias"
  const datas = [...new Set(raw.diario.map((d) => d.date))].sort();
  const desloc = opts.fimDias ? Math.round((Date.parse(opts.fimDias) - Date.parse(datas[datas.length - 1])) / 864e5) : 0;
  const shift = (d) => new Date(Date.parse(d) + desloc * 864e5).toISOString().slice(0, 10);
  const diasCamp = {};
  raw.diario.forEach((d) => { const k = shift(d.date) + '|' + d.campaign; const x = diasCamp[k] || (diasCamp[k] = { date_start: shift(d.date), date_stop: shift(d.date), campaign_id: camps[d.campaign].id, campaign_name: d.campaign, spend: 0, impressions: 0, inline_link_clicks: 0, conv: 0, lead: 0 });
    x.spend += d.spend; x.impressions += d.impressions; x.inline_link_clicks += d.link_clicks; x.conv += d.actions_onsite_conversion_messaging_conversation_started_7d || 0; x.lead += d.actions_offsite_conversion_fb_pixel_lead || 0; });
  const linhasDia = Object.values(diasCamp).map((x) => ({ date_start: x.date_start, date_stop: x.date_stop, campaign_id: x.campaign_id, campaign_name: x.campaign_name, spend: x.spend.toFixed(2), impressions: String(x.impressions), inline_link_clicks: String(x.inline_link_clicks),
    actions: [...(x.conv ? [a('onsite_conversion.messaging_conversation_started_7d', x.conv)] : []), ...(x.lead ? [a('offsite_conversion.fb_pixel_lead', x.lead)] : [])] }));
  const pedidos = [];
  const fetchFn = async (u) => {
    const url = new URL(u); const p = url.pathname.replace(/^\/v[\d.]+/, ''); pedidos.push(p);
    const json = (body) => ({ ok: !body.error, status: body.error ? 400 : 200, json: async () => body });
    if (opts.limite) return json({ error: { message: 'User request limit reached', code: 17 } });
    if (p.endsWith('/insights') && url.searchParams.get('time_increment')) {
      const s = url.searchParams.get('time_range') ? JSON.parse(url.searchParams.get('time_range')) : null;
      return json({ data: linhasDia.filter((x) => !s || (x.date_start >= s.since && x.date_start <= s.until)) });
    }
    if (p.endsWith('/insights')) return json({ data: Object.values(ads).map(linhaAd) });
    if (p.endsWith('/ads')) {
      const porId = JSON.parse(url.searchParams.get('filtering') || '[]').find((x) => x.field === 'id');
      if (porId) return json({ data: porId.value.filter((id) => ads[id]).map((id) => { const { _row, ...r } = ads[id]; return r; }) });
      return json({ data: Object.values(ads).filter((x) => x.effective_status === 'ACTIVE').map(({ _row, ...r }) => r) });
    }
    if (p === '/' && url.searchParams.get('ids')) { const out = {}; url.searchParams.get('ids').split(',').forEach((id) => { if (ads[id]) { const { _row, ...r } = ads[id]; out[id] = r; } }); return json(out); }
    return json({ data: [] });
  };
  fetchFn.pedidos = pedidos;
  return fetchFn;
}
module.exports = { montar };
