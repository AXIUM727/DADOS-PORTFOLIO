"""Gera supabase/seed/seed.sql com dados FICTÍCIOS coerentes com o modelo.

Uso:  python supabase/seed/gerar_seed.py
Determinístico (semente fixa): rodar de novo gera o mesmo arquivo.

Nada aqui é dado real da empresa. Nomes de unidade, polos, tipologias,
classificações, marcos de captação e formas de ingresso são ilustrativos
e devem ser substituídos pela carga real (carga/carregar.py).
"""

from __future__ import annotations

import random
from datetime import date, timedelta
from pathlib import Path

random.seed(2026)

HOJE = date(2026, 11, 30)
INICIO_JANELA = date(2025, 11, 1)  # 13 meses de snapshot: permite comparar com o ano anterior
SAIDA = Path(__file__).with_name("seed.sql")

# ─── Cursos mestres ────────────────────────────────────────────────────
B, L, T = "BACHARELADO", "LICENCIATURA", "TECNÓLOGO"
CURSOS: list[tuple[str, str, str]] = []


def area(nome_area: str, grau: str, nomes: str) -> None:
    for n in nomes.split(";"):
        CURSOS.append((n.strip(), nome_area, grau))


area("SAÚDE", B, "ENFERMAGEM;FISIOTERAPIA;NUTRIÇÃO;FARMÁCIA;BIOMEDICINA;ODONTOLOGIA;"
     "MEDICINA VETERINÁRIA;PSICOLOGIA;EDUCAÇÃO FÍSICA;FONOAUDIOLOGIA;MEDICINA;"
     "TERAPIA OCUPACIONAL;QUIROPRAXIA;SAÚDE COLETIVA")
area("SAÚDE", T, "RADIOLOGIA;ESTÉTICA E COSMÉTICA;GESTÃO HOSPITALAR;PRÓTESES DENTÁRIAS;"
     "OPTOMETRIA;PODOLOGIA;GESTÃO EM SAÚDE PÚBLICA;PRÁTICAS INTEGRATIVAS E COMPLEMENTARES;"
     "TERAPIAS INTEGRATIVAS E COMPLEMENTARES;CUIDADOS DE IDOSOS;GESTÃO EM SAÚDE")
area("ENGENHARIAS E ARQUITETURA", B, "ENGENHARIA CIVIL;ENGENHARIA DE PRODUÇÃO;ENGENHARIA ELÉTRICA;"
     "ENGENHARIA MECÂNICA;ENGENHARIA DE COMPUTAÇÃO;ENGENHARIA AMBIENTAL E SANITÁRIA;"
     "ENGENHARIA QUÍMICA;ENGENHARIA DE CONTROLE E AUTOMAÇÃO;ENGENHARIA DE PETRÓLEO;"
     "ENGENHARIA BIOMÉDICA;ARQUITETURA E URBANISMO;AGRONOMIA;ENGENHARIA AGRONÔMICA;ENGENHARIA DE MINAS")
area("ENGENHARIAS E ARQUITETURA", T, "SEGURANÇA NO TRABALHO;CONSTRUÇÃO DE EDIFÍCIOS;AUTOMAÇÃO INDUSTRIAL;"
     "GESTÃO DA PRODUÇÃO INDUSTRIAL;ENERGIAS RENOVÁVEIS;MANUTENÇÃO INDUSTRIAL;GESTÃO AMBIENTAL;"
     "MECATRÔNICA INDUSTRIAL;SISTEMAS ELÉTRICOS;GEOPROCESSAMENTO")
area("TECNOLOGIA DA INFORMAÇÃO", B, "CIÊNCIA DA COMPUTAÇÃO;SISTEMAS DE INFORMAÇÃO;ENGENHARIA DE SOFTWARE;"
     "CIÊNCIA DE DADOS")
area("TECNOLOGIA DA INFORMAÇÃO", T, "ANÁLISE E DESENVOLVIMENTO DE SISTEMAS;ANALISE E DESENVOLVIMENTO DE SISTEMAS;"
     "REDES DE COMPUTADORES;SEGURANÇA DA INFORMAÇÃO;JOGOS DIGITAIS;BANCO DE DADOS;"
     "INTELIGÊNCIA ARTIFICIAL;GESTÃO DA TECNOLOGIA DA INFORMAÇÃO;DESENVOLVIMENTO MOBILE;"
     "COMPUTAÇÃO EM NUVEM;DEFESA CIBERNÉTICA;INTERNET DAS COISAS;SISTEMAS PARA INTERNET;"
     "BIG DATA E INTELIGÊNCIA ANALÍTICA;CIÊNCIA DE DADOS")
area("NEGÓCIOS E GESTÃO", B, "ADMINISTRAÇÃO;CIÊNCIAS CONTÁBEIS;CIÊNCIAS CONTABEIS;CIÊNCIAS ECONÔMICAS;"
     "RELAÇÕES INTERNACIONAIS;SECRETARIADO EXECUTIVO")
area("NEGÓCIOS E GESTÃO", T, "GESTÃO DE RECURSOS HUMANOS;RECURSOS HUMANOS;LOGÍSTICA;MARKETING;"
     "GESTÃO COMERCIAL;GESTÃO FINANCEIRA;PROCESSOS GERENCIAIS;GESTÃO PÚBLICA;GESTÃO DA QUALIDADE;"
     "EMPREENDEDORISMO;GESTÃO DE COOPERATIVAS;AGRONEGÓCIO;NEGÓCIOS IMOBILIÁRIOS;COMÉRCIO EXTERIOR;"
     "GESTÃO DE TURISMO;GASTRONOMIA;GESTÃO HOTELEIRA;EVENTOS;MARKETING DIGITAL;GESTÃO DE SEGUROS;"
     "GESTÃO DE STARTUPS;GESTÃO DO VAREJO;GESTÃO DE PROJETOS;GESTÃO DE PEQUENAS E MÉDIAS EMPRESAS")
area("DIREITO E SEGURANÇA", B, "DIREITO")
area("DIREITO E SEGURANÇA", T, "SERVIÇOS JURÍDICOS;SERVIÇOS NOTARIAIS E REGISTRAIS;SEGURANÇA PÚBLICA;"
     "INVESTIGAÇÃO E PERÍCIA CRIMINAL;GESTÃO DE SEGURANÇA PRIVADA")
area("EDUCAÇÃO", L, "PEDAGOGIA;LETRAS - PORTUGUÊS;LETRAS - INGLÊS;LETRAS - PORTUGUÊS E INGLÊS;"
     "LETRAS - ESPANHOL;LETRAS - LIBRAS;MATEMÁTICA;HISTÓRIA;GEOGRAFIA;CIÊNCIAS BIOLÓGICAS;FÍSICA;"
     "QUÍMICA;FILOSOFIA;SOCIOLOGIA;EDUCAÇÃO FÍSICA;ARTES VISUAIS;MÚSICA;EDUCAÇÃO ESPECIAL;"
     "CIÊNCIAS DA RELIGIÃO;LETRAS - PORTUGUÊS E ESPANHOL")
area("COMUNICAÇÃO E ARTES", B, "JORNALISMO;PUBLICIDADE E PROPAGANDA;RELAÇÕES PÚBLICAS;CINEMA E AUDIOVISUAL;"
     "DESIGN;MODA;TEATRO")
area("COMUNICAÇÃO E ARTES", T, "DESIGN GRÁFICO;DESIGN DE INTERIORES;DESIGN DE MODA;FOTOGRAFIA;"
     "PRODUÇÃO AUDIOVISUAL;PRODUÇÃO MULTIMÍDIA;DESIGN DE ANIMAÇÃO;PRODUÇÃO CULTURAL;"
     "COMUNICAÇÃO INSTITUCIONAL;DESIGN DE PRODUTO")
area("CIÊNCIAS SOCIAIS E HUMANAS", B, "SERVIÇO SOCIAL;CIÊNCIAS SOCIAIS;CIÊNCIA POLÍTICA;TEOLOGIA;"
     "ARQUIVOLOGIA;BIBLIOTECONOMIA;ARQUEOLOGIA;GEOGRAFIA;HISTÓRIA")

# ─── Unidades e polos ──────────────────────────────────────────────────
# (marca, nome, município, UF, região, lat, lon)
UNIDADES = [
    ("ESTÁCIO", "ESTÁCIO RIO DE JANEIRO - CENTRO", "RIO DE JANEIRO", "RJ", "SUDESTE", -22.9068, -43.1729),
    ("ESTÁCIO", "ESTÁCIO RIO DE JANEIRO - BARRA", "RIO DE JANEIRO", "RJ", "SUDESTE", -23.0004, -43.3659),
    ("ESTÁCIO", "ESTÁCIO NITERÓI", "NITERÓI", "RJ", "SUDESTE", -22.8832, -43.1034),
    ("ESTÁCIO", "ESTÁCIO SÃO PAULO", "SÃO PAULO", "SP", "SUDESTE", -23.5505, -46.6333),
    ("ESTÁCIO", "ESTÁCIO BELO HORIZONTE", "BELO HORIZONTE", "MG", "SUDESTE", -19.9167, -43.9345),
    ("ESTÁCIO", "ESTÁCIO SALVADOR", "SALVADOR", "BA", "NORDESTE", -12.9777, -38.5016),
    ("ESTÁCIO", "ESTÁCIO RECIFE", "RECIFE", "PE", "NORDESTE", -8.0476, -34.8770),
    ("ESTÁCIO", "ESTÁCIO FORTALEZA", "FORTALEZA", "CE", "NORDESTE", -3.7319, -38.5267),
    ("ESTÁCIO", "ESTÁCIO BELÉM", "BELÉM", "PA", "NORTE", -1.4558, -48.4902),
    ("ESTÁCIO", "ESTÁCIO MANAUS", "MANAUS", "AM", "NORTE", -3.1190, -60.0217),
    ("ESTÁCIO", "ESTÁCIO GOIÂNIA", "GOIÂNIA", "GO", "CENTRO-OESTE", -16.6869, -49.2648),
    ("ESTÁCIO", "ESTÁCIO FLORIANÓPOLIS", "FLORIANÓPOLIS", "SC", "SUL", -27.5954, -48.5480),
    ("WYDEN", "WYDEN FORTALEZA", "FORTALEZA", "CE", "NORDESTE", -3.7436, -38.5135),
    ("WYDEN", "WYDEN TERESINA", "TERESINA", "PI", "NORDESTE", -5.0920, -42.8038),
    ("WYDEN", "WYDEN JOÃO PESSOA", "JOÃO PESSOA", "PB", "NORDESTE", -7.1195, -34.8450),
    ("WYDEN", "WYDEN MACEIÓ", "MACEIÓ", "AL", "NORDESTE", -9.6498, -35.7089),
    ("WYDEN", "WYDEN CURITIBA", "CURITIBA", "PR", "SUL", -25.4284, -49.2733),
    ("WYDEN", "WYDEN PORTO ALEGRE", "PORTO ALEGRE", "RS", "SUL", -30.0346, -51.2177),
    ("WYDEN", "WYDEN CAMPINAS", "CAMPINAS", "SP", "SUDESTE", -22.9099, -47.0626),
    ("WYDEN", "WYDEN BRASÍLIA", "BRASÍLIA", "DF", "CENTRO-OESTE", -15.7939, -47.8828),
]

# Municípios do interior para polos, por UF (lat/lon aproximados).
MUNICIPIOS_POLO = {
    "RJ": [("NOVA IGUAÇU", -22.759, -43.451), ("DUQUE DE CAXIAS", -22.785, -43.311), ("PETRÓPOLIS", -22.505, -43.178),
           ("CAMPOS DOS GOYTACAZES", -21.752, -41.330), ("VOLTA REDONDA", -22.523, -44.104), ("MACAÉ", -22.371, -41.787),
           ("SÃO GONÇALO", -22.827, -43.063), ("RIO DE JANEIRO", -22.876, -43.336)],
    "SP": [("GUARULHOS", -23.454, -46.533), ("SANTOS", -23.961, -46.333), ("SOROCABA", -23.502, -47.458),
           ("RIBEIRÃO PRETO", -21.177, -47.810), ("JUNDIAÍ", -23.186, -46.884), ("PIRACICABA", -22.725, -47.649)],
    "MG": [("CONTAGEM", -19.932, -44.054), ("UBERLÂNDIA", -18.919, -48.277), ("JUIZ DE FORA", -21.764, -43.350)],
    "BA": [("FEIRA DE SANTANA", -12.267, -38.967), ("VITÓRIA DA CONQUISTA", -14.866, -40.839)],
    "PE": [("CARUARU", -8.284, -35.970), ("PETROLINA", -9.389, -40.503)],
    "CE": [("CAUCAIA", -3.736, -38.653), ("JUAZEIRO DO NORTE", -7.213, -39.315), ("SOBRAL", -3.689, -40.349)],
    "PA": [("ANANINDEUA", -1.366, -48.372), ("SANTARÉM", -2.443, -54.708)],
    "AM": [("PARINTINS", -2.628, -56.736)],
    "GO": [("ANÁPOLIS", -16.328, -48.953), ("APARECIDA DE GOIÂNIA", -16.823, -49.244)],
    "SC": [("JOINVILLE", -26.304, -48.846), ("BLUMENAU", -26.919, -49.066)],
    "PI": [("PARNAÍBA", -2.905, -41.776)],
    "PB": [("CAMPINA GRANDE", -7.230, -35.881)],
    "AL": [("ARAPIRACA", -9.752, -36.661)],
    "PR": [("LONDRINA", -23.310, -51.163), ("MARINGÁ", -23.420, -51.933)],
    "RS": [("CAXIAS DO SUL", -29.168, -51.179), ("CANOAS", -29.917, -51.183)],
    "DF": [("TAGUATINGA", -15.833, -48.056)],
}
TIPOLOGIAS = ["PADRÃO", "AVANÇADO", "COMPACTO"]          # ilustrativo
TIPOS_OPERACAO = ["PRÓPRIO", "PARCEIRO"]                 # ilustrativo

FORMAS = ["PRESENCIAL", "AO VIVO", "EAD", "SEMIPRESENCIAL"]

# Faixas de cluster por porte — mesmos valores de public.config
# (cluster_faixa_media_skus / cluster_faixa_grande_skus).
CLUSTER_MEDIA, CLUSTER_GRANDE = 100, 180


def q(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, date):
        return f"'{v.isoformat()}'"
    return "'" + str(v).replace("'", "''") + "'"


def inserts(tabela: str, colunas: list[str], linhas: list[tuple], lote: int = 500) -> str:
    partes = []
    for i in range(0, len(linhas), lote):
        valores = ",\n".join("(" + ", ".join(q(v) for v in l) + ")" for l in linhas[i:i + lote])
        partes.append(f"insert into public.{tabela} ({', '.join(colunas)}) values\n{valores};\n")
    return "\n".join(partes)


def data_aleatoria(ini: date, fim: date) -> date:
    return ini + timedelta(days=random.randint(0, (fim - ini).days))


def primeiro_dia(d: date) -> date:
    return d.replace(day=1)


def soma_meses(d: date, n: int) -> date:
    m = d.month - 1 + n
    return date(d.year + m // 12, m % 12 + 1, 1)


# ─── Geração ───────────────────────────────────────────────────────────

def main() -> None:
    # Cursos
    dim_curso = [(100 + i, nome, ar, gr) for i, (nome, ar, gr) in enumerate(CURSOS)]
    cod_cursos = [c[0] for c in dim_curso]
    grau_de = {c[0]: c[3] for c in dim_curso}
    # Popularidade: poucos cursos "base" muito presentes, cauda longa de nichados.
    pop = {c: random.betavariate(1.2, 2.2) for c in cod_cursos}

    # Unidades
    dim_unidade = []
    for i, (marca, nome, mun, uf, reg, lat, lon) in enumerate(UNIDADES):
        dim_unidade.append([1000 + i, nome, marca, mun, uf, reg, None, lat, lon])
    unid_por_marca = {m: [u for u in dim_unidade if u[2] == m] for m in ("ESTÁCIO", "WYDEN")}

    # Polos: 28 Estácio, 12 Wyden
    dim_polo = []
    cod_polo = 5000
    for marca, qtd in (("ESTÁCIO", 28), ("WYDEN", 12)):
        unids = unid_por_marca[marca]
        for k in range(qtd):
            u = unids[k % len(unids)]
            mun, lat, lon = random.choice(MUNICIPIOS_POLO[u[4]])
            tip = random.choices(TIPOLOGIAS, weights=[5, 2, 3])[0]
            op = random.choices(TIPOS_OPERACAO, weights=[3, 7])[0]
            nome = f"POLO {mun} {k + 1:02d}" if marca == "ESTÁCIO" else f"POLO WYDEN {mun} {k + 1:02d}"
            dim_polo.append((cod_polo, nome, u[0], tip, op, mun, u[4], u[5],
                             round(lat + random.uniform(-.03, .03), 6), round(lon + random.uniform(-.03, .03), 6)))
            cod_polo += 1
    polos_por_marca = {m: [p for p in dim_polo if any(p[2] == u[0] for u in unid_por_marca[m])]
                       for m in unid_por_marca}

    # Portfólio por marca: Estácio amplo, Wyden menor
    portfolio = {
        "ESTÁCIO": set(random.sample(cod_cursos, 130)),
        "WYDEN": set(random.sample(cod_cursos, 75)),
    }
    # Cursos novos na marca: todos os SKUs nascem dentro da janela de 13 meses
    novos_na_marca = {m: set(random.sample(sorted(portfolio[m]), 6)) for m in portfolio}

    formas_marca = {"ESTÁCIO": FORMAS, "WYDEN": ["PRESENCIAL", "EAD", "SEMIPRESENCIAL"]}

    # map_curso_codigo: um código original por (curso mestre, marca, forma)
    map_codigo = {}
    cod_orig = 20000
    for marca in ("ESTÁCIO", "WYDEN"):
        for c in sorted(portfolio[marca]):
            for f in formas_marca[marca]:
                map_codigo[(c, marca, f)] = cod_orig
                cod_orig += 1

    # SKUs
    skus = []  # dicts
    cod_sku = 1_000_001

    def novo_sku(c, marca, f, unid, polo):
        nonlocal cod_sku
        if c in novos_na_marca[marca]:
            ini = data_aleatoria(INICIO_JANELA, HOJE - timedelta(days=5))
        elif random.random() < 0.10:
            ini = data_aleatoria(INICIO_JANELA, HOJE - timedelta(days=5))
        else:
            ini = data_aleatoria(date(2012, 1, 1), INICIO_JANELA - timedelta(days=1))
        fim = None
        r = random.random()
        if ini < INICIO_JANELA and r < 0.06:
            fim = data_aleatoria(INICIO_JANELA, HOJE)          # saída dentro da janela
        elif ini < date(2024, 1, 1) and r < 0.09:
            fim = data_aleatoria(max(ini, date(2023, 1, 1)), INICIO_JANELA - timedelta(days=1))
        skus.append({
            "cod_sku": cod_sku, "orig": map_codigo[(c, marca, f)], "mestre": c,
            "unid": unid, "polo": polo, "forma": f, "ini": ini, "fim": fim, "marca": marca,
        })
        cod_sku += 1

    for marca in ("ESTÁCIO", "WYDEN"):
        porte = {u[0]: random.uniform(0.6, 1.4) for u in unid_por_marca[marca]}
        for c in sorted(portfolio[marca]):
            p = pop[c]
            for u in unid_por_marca[marca]:
                if random.random() < min(0.95, p * porte[u[0]] * 0.9):
                    novo_sku(c, marca, "PRESENCIAL", u[0], None)
                # licenciaturas não têm oferta "ao vivo" no seed
                if "AO VIVO" in formas_marca[marca] and grau_de[c] != L and random.random() < p * 0.25:
                    novo_sku(c, marca, "AO VIVO", u[0], None)
            for po in polos_por_marca[marca]:
                if random.random() < min(0.9, 0.15 + p * 0.6):
                    novo_sku(c, marca, "EAD", po[2], po[0])
                if random.random() < p * 0.18:
                    novo_sku(c, marca, "SEMIPRESENCIAL", po[2], po[0])

    # Classificação do lançamento (na base real vem pronta; aqui é coerente com as datas)
    primeiro_marca_curso, primeiro_marca_curso_forma = {}, {}
    for s in sorted(skus, key=lambda s: s["ini"]):
        primeiro_marca_curso.setdefault((s["marca"], s["mestre"]), s["ini"])
        primeiro_marca_curso_forma.setdefault((s["marca"], s["mestre"], s["forma"]), s["ini"])
    for s in skus:
        if s["ini"] < INICIO_JANELA:
            s["classif"] = "SEM CLASSIFICAÇÃO"
        elif primeiro_marca_curso[(s["marca"], s["mestre"])] >= INICIO_JANELA:
            s["classif"] = "CURSO NOVO NA MARCA"
        elif primeiro_marca_curso_forma[(s["marca"], s["mestre"], s["forma"])] >= INICIO_JANELA:
            s["classif"] = "NOVA FORMA DE ENTREGA"
        else:
            s["classif"] = "EXPANSÃO DE UNIDADE"
        s["ativo"] = s["fim"] is None or s["fim"] > HOJE

    # Cluster por porte (proposta da pendência): faixa pelo nº de SKUs ativos
    ativos_unid = {}
    for s in skus:
        if s["ativo"]:
            ativos_unid[s["unid"]] = ativos_unid.get(s["unid"], 0) + 1
    for u in dim_unidade:
        n = ativos_unid.get(u[0], 0)
        u[6] = "GRANDE" if n >= CLUSTER_GRANDE else "MÉDIA" if n >= CLUSTER_MEDIA else "PEQUENA"

    # Só entram no map os códigos que têm SKU
    usados = {s["orig"] for s in skus}
    map_rows = [(cod, c, m, f) for (c, m, f), cod in map_codigo.items() if cod in usados]

    # ─── GTM ───────────────────────────────────────────────────────────
    marcos = []
    for marca in ("ESTÁCIO", "WYDEN"):
        for f in formas_marca[marca]:
            desloc = {"PRESENCIAL": 0, "AO VIVO": 7, "EAD": 14, "SEMIPRESENCIAL": 10}[f]
            for ano in (26, 27):
                for sem in (1, 2):
                    ciclo = f"{ano}.{sem}"
                    a = 2000 + ano
                    if sem == 1:
                        base = [("INÍCIO DA CAPTAÇÃO", date(a - 1, 9, 1)), ("VIRADA DE CAPTAÇÃO", date(a, 1, 5)),
                                ("FIM DA CAPTAÇÃO", date(a, 3, 20)), ("INÍCIO DAS AULAS", date(a, 2, 9))]
                    else:
                        base = [("INÍCIO DA CAPTAÇÃO", date(a, 4, 1)), ("VIRADA DE CAPTAÇÃO", date(a, 7, 1)),
                                ("FIM DA CAPTAÇÃO", date(a, 9, 15)), ("INÍCIO DAS AULAS", date(a, 8, 3))]
                    for marco, d in base:
                        marcos.append((marca, f, ciclo, marco, d + timedelta(days=desloc)))

    STATUS_ETAPA = [
        ("EM ANÁLISE", "PORTFÓLIO"), ("APROVADA", "PORTFÓLIO"), ("EM IMPLANTAÇÃO", "SITES"),
        ("EM IMPLANTAÇÃO", "MÍDIA"), ("PUBLICADA", "CONCLUÍDA"), ("CANCELADA", "PORTFÓLIO"),
    ]
    ETAPAS = ["PORTFÓLIO", "SITES", "MÍDIA"]
    solicitacoes, etapas_rows = [], []
    oferta = {(s["marca"], s["mestre"], s["forma"]) for s in skus if s["ativo"]}
    n_pf = 1201
    for k in range(48):
        marca = random.choices(["ESTÁCIO", "WYDEN"], weights=[3, 2])[0]
        mes = soma_meses(date(2026, 9, 1), random.randint(0, 9))  # set/2026 a jun/2027
        if random.random() < 0.45:
            tipo = "CURSO NOVO NA MARCA"
            c = random.choice(sorted(set(cod_cursos) - portfolio[marca]))
            formas_pedido = random.sample(formas_marca[marca], random.choice([1, 1, 2, 3]))
        else:
            tipo = "INCLUSÃO DE FORMA DE ENTREGA"
            c = random.choice(sorted(portfolio[marca]))
            faltam = [f for f in formas_marca[marca] if (marca, c, f) not in oferta]
            if not faltam:
                continue
            formas_pedido = random.sample(faltam, min(len(faltam), random.choice([1, 1, 2])))
        if mes < date(2026, 12, 1):
            st, et = random.choice([STATUS_ETAPA[4], STATUS_ETAPA[4], STATUS_ETAPA[3]])
        else:
            st, et = random.choices(STATUS_ETAPA, weights=[4, 3, 2, 1, 0, 1])[0]
        subida = data_aleatoria(mes, soma_meses(mes, 1) - timedelta(days=1))
        id_pai = f"PF-{n_pf:06d}"
        n_pf += random.randint(1, 4)
        ids = [(id_pai, None, formas_pedido[0])]
        if len(formas_pedido) > 1:  # um ID principal + sub-IDs, um por forma de entrega
            ids = [(id_pai, None, formas_pedido[0])] + [
                (f"{id_pai}-{j}", id_pai, f) for j, f in enumerate(formas_pedido[1:], start=1)]
        for idp, pai, f in ids:
            solicitacoes.append((idp, pai, c, marca, f, tipo, mes, subida, st, et))
            for i, e in enumerate(ETAPAS):
                idx_atual = ETAPAS.index(et) if et in ETAPAS else len(ETAPAS)
                if st == "CANCELADA" and i > 0:
                    break
                if i < idx_atual:
                    etapas_rows.append((idp, e, "CONCLUÍDA", subida - timedelta(days=30 - 10 * i)))
                elif i == idx_atual:
                    etapas_rows.append((idp, e, "CANCELADA" if st == "CANCELADA" else "EM ANDAMENTO", None))

    FORMAS_INGRESSO = ["VESTIBULAR", "ENEM", "TRANSFERÊNCIA", "SEGUNDA GRADUAÇÃO", "REINGRESSO"]  # ilustrativo
    fdi = []
    for (marca, c, f) in sorted(oferta):
        for fi in FORMAS_INGRESSO:
            if fi in ("VESTIBULAR", "ENEM") or random.random() < 0.6:
                fdi.append((c, marca, f, fi, random.random() > 0.05))

    TEMAS = [
        ("LISTA DE CURSOS ATIVOS POR UNIDADE", True), ("CÓDIGO DO CURSO NO SISTEMA", True),
        ("PREVISÃO DE LANÇAMENTO", True), ("FORMAS DE INGRESSO DO CURSO", True),
        ("CURSOS DISPONÍVEIS NO POLO", True), ("STATUS DE SOLICITAÇÃO NO PORTFLOW", True),
        ("CARGA HORÁRIA E DURAÇÃO", False), ("MATRIZ CURRICULAR", False),
        ("COMPARAÇÃO ENTRE MARCAS", True), ("CURSOS DESCONTINUADOS", True),
    ]
    AREAS = ["GTM", "SITES", "BU PRESENCIAL", "BU DIGITAL", "MÍDIA", "COMERCIAL", "REGULATÓRIO"]
    pedidos = []
    for _ in range(36):
        tema, auto = random.choice(TEMAS)
        pedidos.append((data_aleatoria(date(2026, 6, 1), HOJE), random.choice(AREAS), tema,
                        f"Pedido sobre {tema.lower()}", random.choice(["E-MAIL", "TEAMS", "PORTFLOW", "REUNIÃO"]),
                        random.choice([10, 15, 30, 45, 60, 120]), auto))

    usuarios = [
        ("pessoa.portfolio@exemplo.com.br", "Pessoa de teste (Portfólio)", "PORTFÓLIO", True),
        ("pessoa.gtm@exemplo.com.br", "Pessoa de teste (GTM)", "GTM", True),
        ("pessoa.inativa@exemplo.com.br", "Pessoa de teste (inativa)", "SITES", False),
    ]

    # ─── Escrita ───────────────────────────────────────────────────────
    sql = [
        "-- GERADO por supabase/seed/gerar_seed.py — NÃO editar à mão. Dados FICTÍCIOS.\n",
        "begin;\n",
        inserts("dim_curso", ["cod_curso_mestre", "nome_padronizado", "area_conhecimento", "grau"], dim_curso),
        inserts("map_curso_codigo", ["cod_curso_original", "cod_curso_mestre", "marca", "forma_entrega"], map_rows),
        inserts("dim_unidade", ["cod_unidade", "nome", "marca", "municipio", "uf", "regiao", "cluster", "lat", "lon"],
                [tuple(u) for u in dim_unidade]),
        inserts("dim_polo", ["cod_polo", "nome", "cod_unidade", "tipologia", "tipo_operacao", "municipio", "uf",
                             "regiao", "lat", "lon"], dim_polo),
        inserts("fato_sku", ["cod_sku", "cod_curso_original", "cod_curso_mestre", "cod_unidade", "cod_polo",
                             "forma_entrega", "data_inicio", "data_fim", "ativo", "classificacao_lancamento"],
                [(s["cod_sku"], s["orig"], s["mestre"], s["unid"], s["polo"], s["forma"], s["ini"], s["fim"],
                  s["ativo"], s["classif"]) for s in skus]),
        # Snapshot de 13 meses derivado das datas (na base real ele vem pronto).
        f"""insert into public.sku_snapshot_mensal (mes_ref, cod_sku, ativo)
select m.mes_ref::date, s.cod_sku,
       s.data_fim is null or s.data_fim > (m.mes_ref + interval '1 month - 1 day')::date
from generate_series(date '{INICIO_JANELA}', date '{primeiro_dia(HOJE)}', interval '1 month') as m(mes_ref)
join public.fato_sku s on s.data_inicio <= (m.mes_ref + interval '1 month - 1 day')::date
where s.data_fim is null or s.data_fim >= (m.mes_ref - interval '1 month')::date;
""",
        inserts("calendario_captacao", ["marca", "forma_entrega", "ciclo", "tipo_marco", "data"], marcos),
        # pais antes dos filhos (FK id_pai)
        inserts("solicitacao", ["id_portflow", "id_pai", "cod_curso_mestre", "marca", "forma_entrega",
                                "tipo_demanda", "mes_previsto", "data_prevista_subida", "status", "etapa_atual"],
                sorted(solicitacoes, key=lambda r: r[1] is not None)),
        inserts("solicitacao_etapa", ["id_portflow", "etapa", "status", "data"], etapas_rows),
        inserts("curso_fdi", ["cod_curso_mestre", "marca", "forma_entrega", "forma_ingresso", "ativo"], fdi),
        inserts("pedido_informacao", ["data_pedido", "area_solicitante", "tema", "descricao", "canal",
                                      "tempo_resposta_min", "automatizavel"], pedidos),
        inserts("usuario_autorizado", ["email", "nome", "area", "ativo"], usuarios),
        "commit;\n",
        "-- Pares de nomes semelhantes + refresh das materialized views\n",
        "select resumo.atualizar();\n",
    ]
    SAIDA.write_text("\n".join(sql), encoding="utf-8", newline="\n")  # LF em qualquer sistema

    n_ativos = sum(s["ativo"] for s in skus)
    print(f"cursos={len(dim_curso)} unidades={len(dim_unidade)} polos={len(dim_polo)} "
          f"codigos={len(map_rows)} skus={len(skus)} (ativos={n_ativos}) "
          f"solicitacoes={len(solicitacoes)} etapas={len(etapas_rows)} fdi={len(fdi)} marcos={len(marcos)}")
    print("clusters:", {u[1]: (u[6], ativos_unid.get(u[0], 0)) for u in dim_unidade})


if __name__ == "__main__":
    main()
