# Painel · Imersão Marmorizou Camp 2027

Painel ao vivo das campanhas de captação da imersão (Meta Ads), para a equipe da Marmorizou.

## O que mostra
- **Meta de vagas:** vendidas (a equipe atualiza clicando no número), total, prazo, quanto falta e o ritmo necessário por semana e por dia. Fica salvo para todo mundo.
- **Dois caminhos:** WhatsApp (conversas) e Site/landing page (cadastros), com investimento, leads e custo por lead.
- **Criativos:** capa (clica e assiste), leads, custo por lead, investimento, cliques, CTR e sinal de Escalar/Manter/Otimizar/Pausar. Filtros por caminho e público.
- **Públicos** (conjuntos de anúncios) e **dia a dia**.

Entram as campanhas da conta PORTAL MARMORIZOU | CA 02 | CARTÃO (753678056854111) com **"CAMP 27"** no nome. Campanhas novas com esse trecho entram sozinhas.

## Variáveis na Vercel
| Variável | Valor |
|---|---|
| `META_ACCESS_TOKEN` | token do usuário do sistema com acesso à conta (Sensitive) |
| `FILTRO_CAMPANHAS` | opcional: trecho do nome das campanhas (padrão `CAMP 27`) |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | criadas sozinhas ao ligar o Upstash Redis na aba Storage |

## Limites do Meta
Uma abertura do painel faz 2 a 3 consultas. Cache de 5 minutos na Vercel e na memória; "Atualizar" no máximo 1 vez por minuto; se o Meta pedir pausa, mostra os últimos dados com aviso.

## Testes
`npm test` (Meta e banco simulados, sem rede).
