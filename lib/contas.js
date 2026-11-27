// Conta de anúncios consultada e quais campanhas entram neste painel.
// FILTRO_CAMPANHAS (variável na Vercel) muda o trecho do nome usado para achar as campanhas da imersão.
module.exports = [
  { slug: 'imersao', id: '753678056854111', nome: 'Imersão Marmorizou Camp 2027', filtro: (process.env.FILTRO_CAMPANHAS || 'CAMP 27').trim() },
];
