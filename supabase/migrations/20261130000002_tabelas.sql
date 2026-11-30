-- 0002 · Tabelas dimensão, fato, GTM e acesso
-- Valores de texto chegam padronizados pela carga (TRIM + UPPER + COALESCE 'SEM ...').
-- As CHECKs abaixo garantem que nada fora do padrão entre.

-- ─── Análise de portfólio ──────────────────────────────────────────────

create table public.dim_curso (
  cod_curso_mestre   integer primary key,
  nome_padronizado   text not null,
  area_conhecimento  text not null,
  grau               text not null
);

create table public.map_curso_codigo (
  cod_curso_original integer primary key,
  cod_curso_mestre   integer not null references public.dim_curso,
  marca              text not null,
  forma_entrega      text not null
    check (forma_entrega in ('EAD', 'AO VIVO', 'PRESENCIAL', 'SEMIPRESENCIAL'))
);

create table public.dim_unidade (
  cod_unidade  integer primary key,
  nome         text not null,
  marca        text not null,
  municipio    text not null,
  uf           char(2) not null,
  regiao       text not null,
  cluster      text not null,
  lat          numeric(9, 6),
  lon          numeric(9, 6)
);

create table public.dim_polo (
  cod_polo       integer primary key,
  nome           text not null,
  cod_unidade    integer not null references public.dim_unidade,
  tipologia      text not null,
  tipo_operacao  text not null,
  municipio      text not null,
  uf             char(2) not null,
  regiao         text not null,
  lat            numeric(9, 6),
  lon            numeric(9, 6)
);

-- Pendência: SKU de EAD/semipresencial é do polo ou da unidade?
-- Por isso cod_polo é opcional e cod_unidade é sempre preenchido (unidade-mãe do polo).
create table public.fato_sku (
  cod_sku                   bigint primary key,
  cod_curso_original        integer not null references public.map_curso_codigo,
  cod_curso_mestre          integer not null references public.dim_curso,
  cod_unidade               integer not null references public.dim_unidade,
  cod_polo                  integer references public.dim_polo,
  forma_entrega             text not null
    check (forma_entrega in ('EAD', 'AO VIVO', 'PRESENCIAL', 'SEMIPRESENCIAL')),
  data_inicio               date not null,
  data_fim                  date,
  ativo                     boolean not null,
  classificacao_lancamento  text not null default 'SEM CLASSIFICAÇÃO',
  check (data_fim is null or data_fim >= data_inicio)
);

-- Vem pronto da base: não recalcular.
create table public.sku_snapshot_mensal (
  mes_ref  date not null check (extract(day from mes_ref) = 1),
  cod_sku  bigint not null references public.fato_sku,
  ativo    boolean not null,
  primary key (mes_ref, cod_sku)
);

-- Pares de nomes de curso parecidos, gerados na carga para revisão humana.
create table public.par_nome_semelhante (
  cod_curso_a    integer not null references public.dim_curso,
  cod_curso_b    integer not null references public.dim_curso,
  similaridade   real not null,
  revisado       boolean not null default false,
  primary key (cod_curso_a, cod_curso_b),
  check (cod_curso_a < cod_curso_b)
);

-- ─── Módulo GTM ────────────────────────────────────────────────────────

create table public.calendario_captacao (
  marca          text not null,
  forma_entrega  text not null
    check (forma_entrega in ('EAD', 'AO VIVO', 'PRESENCIAL', 'SEMIPRESENCIAL')),
  ciclo          text not null check (ciclo ~ '^\d{2}\.\d$'),
  tipo_marco     text not null,
  data           date not null,
  primary key (marca, forma_entrega, ciclo, tipo_marco, data)
);

-- id_portflow como text: o formato real do ID ainda não foi confirmado
-- e os sub-IDs podem ter sufixo.
create table public.solicitacao (
  id_portflow           text primary key,
  id_pai                text references public.solicitacao,
  cod_curso_mestre      integer not null references public.dim_curso,
  marca                 text not null,
  forma_entrega         text not null
    check (forma_entrega in ('EAD', 'AO VIVO', 'PRESENCIAL', 'SEMIPRESENCIAL')),
  tipo_demanda          text not null
    check (tipo_demanda in ('CURSO NOVO NA MARCA', 'INCLUSÃO DE FORMA DE ENTREGA')),
  mes_previsto          date not null check (extract(day from mes_previsto) = 1),
  data_prevista_subida  date,
  status                text not null,
  etapa_atual           text not null,
  check (id_pai is null or id_pai <> id_portflow)
);

create table public.solicitacao_etapa (
  id_portflow  text not null references public.solicitacao on delete cascade,
  etapa        text not null,
  status       text not null,
  data         date,
  primary key (id_portflow, etapa)
);

-- FDI: significado e origem ainda a confirmar (pendência).
create table public.curso_fdi (
  cod_curso_mestre  integer not null references public.dim_curso,
  marca             text not null,
  forma_entrega     text not null
    check (forma_entrega in ('EAD', 'AO VIVO', 'PRESENCIAL', 'SEMIPRESENCIAL')),
  forma_ingresso    text not null,
  ativo             boolean not null,
  primary key (cod_curso_mestre, marca, forma_entrega, forma_ingresso)
);

-- Mapeamento de solicitações (5.2): o que mais pedem ao time de Portfólio.
-- Não estava no modelo do brief; começa como tabela simples.
create table public.pedido_informacao (
  id                 integer generated always as identity primary key,
  data_pedido        date not null,
  area_solicitante   text not null,
  tema               text not null,
  descricao          text not null,
  canal              text not null,
  tempo_resposta_min integer,
  automatizavel      boolean
);

-- ─── Acesso ────────────────────────────────────────────────────────────

create table public.usuario_autorizado (
  email  text primary key check (email = lower(trim(email))),
  nome   text not null,
  area   text not null,
  ativo  boolean not null default true
);
