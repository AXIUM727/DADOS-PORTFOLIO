// Registro das páginas, na ordem em que aparecem na navegação.
//
// Contrato de cada página:
//   id, modulo ('portfolio' | 'gtm'), titulo, descricao
//   filtros?   lista de chaves de filtro (padrão: as do módulo)
//   extras?    { chave: valorPadrao } — estado próprio da página, salvo na URL
//   montar(estado)                  → HTML da estrutura (uma vez por visita)
//   carregar(parametros, estado)    → Promise com os dados (via dados.js)
//   atualizar(dados, estado, ctx)   → preenche KPIs, tabelas e gráficos
//   opcoes?(dados)                  → opções de filtros próprios da página

import composicao from './composicao.js';
import dinamica from './dinamica.js';
import cobertura from './cobertura.js';
import polos from './polos.js';
import comparacao from './comparacao.js';
import sobreposicao from './sobreposicao.js';
import consulta from './consulta.js';
import radar from './gtm_radar.js';
import consultaGtm from './gtm_consulta.js';
import calendario from './gtm_calendario.js';
import tipoDemanda from './gtm_tipo_demanda.js';
import fdi from './gtm_fdi.js';
import mapeamento from './gtm_mapeamento.js';

export const PAGINAS = [
  composicao, dinamica, cobertura, polos, comparacao, sobreposicao, consulta,
  radar, consultaGtm, calendario, tipoDemanda, fdi, mapeamento,
];

const porId = new Map(PAGINAS.map((p) => [p.id, p]));
export const paginaPorId = (id) => porId.get(id);
export const PAGINA_INICIAL = PAGINAS[0].id;
