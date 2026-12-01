"""Percorre o site local no navegador (Playwright) e tira screenshots.

Pré-requisito: servidor local rodando (cd tests && npm run dev).
Uso:  python tests/verificar_site.py [pasta_saida]

Faz o login pelo link mágico simulado, visita todas as páginas em desktop
(1440px) e celular (320px), e falha se houver erro de console, aviso de
erro na tela ou rolagem horizontal da página.
"""

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

BASE = "http://localhost:5173"
SAIDA = Path(sys.argv[1] if len(sys.argv) > 1 else "tests/screenshots")
SAIDA.mkdir(parents=True, exist_ok=True)

PAGINAS = [
    "composicao", "dinamica", "cobertura", "polos", "comparacao", "sobreposicao", "consulta",
    "radar", "consulta-gtm", "calendario", "tipo-demanda", "fdi", "mapeamento",
]
problemas: list[str] = []


def entrar(pagina, email="pessoa.portfolio@exemplo.com.br"):
    pagina.goto(BASE + "/")
    pagina.fill("#email", email)
    pagina.click("#form-entrada button")
    # ambiente local: o site abre o link mágico simulado sozinho
    pagina.wait_for_selector(".topo", timeout=15000)


def esperar_pagina(pagina):
    pagina.wait_for_function(
        "document.body.getAttribute('aria-busy') === 'false' && !document.querySelector('.carregando')",
        timeout=20000,
    )
    pagina.wait_for_timeout(800)  # animações de gráfico e números


def rolar_ate_o_fim(pagina):
    """Os blocos surgem ao entrar na tela: rola a página toda antes do screenshot."""
    altura = pagina.evaluate("document.documentElement.scrollHeight")
    y = 0
    while y < altura:
        y += 600
        pagina.evaluate(f"window.scrollTo(0, {y})")
        pagina.wait_for_timeout(120)
        altura = pagina.evaluate("document.documentElement.scrollHeight")
    pagina.wait_for_timeout(1400)
    pagina.evaluate("window.scrollTo(0, 0)")
    pagina.wait_for_timeout(300)


def checar(pagina, nome):
    erro = pagina.query_selector("#erro-pagina .aviso--erro")
    if erro:
        problemas.append(f"{nome}: aviso de erro na tela → {erro.inner_text()[:200]}")
    estouro = pagina.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    if estouro > 0:
        culpado = pagina.evaluate("""() => {
            const w = window.innerWidth; const r = [];
            document.querySelectorAll('body *').forEach(el => {
              const b = el.getBoundingClientRect();
              if (b.right > w + 1 && !el.closest('.tabela-rolagem, .filtros__linha, .abas')) r.push(el.tagName + '.' + el.className);
            });
            return r.slice(0, 5);
        }""")
        problemas.append(f"{nome}: rolagem horizontal de {estouro}px → {culpado}")


# bypass_csp: a CSP do site (sem unsafe-eval) bloqueia o wait_for_function do Playwright.
with sync_playwright() as p:
    navegador = p.chromium.launch()
    for rotulo, viewport in (("desktop", {"width": 1440, "height": 900}), ("celular", {"width": 320, "height": 720})):
        ctx = navegador.new_context(viewport=viewport, device_scale_factor=1, locale="pt-BR", bypass_csp=True)
        pagina = ctx.new_page()
        pagina.on("console", lambda m, r=rotulo: m.type == "error" and problemas.append(f"[{r}] console: {m.text}"))
        pagina.on("pageerror", lambda e, r=rotulo: problemas.append(f"[{r}] exceção: {e}"))

        if rotulo == "desktop":
            pagina.goto(BASE + "/")
            pagina.wait_for_selector("#form-entrada")
            pagina.screenshot(path=str(SAIDA / "00-entrada-desktop.png"))
        entrar(pagina)
        for i, id_ in enumerate(PAGINAS, start=1):
            pagina.goto(f"{BASE}/#/{id_}")
            pagina.reload()
            pagina.wait_for_selector(".topo")
            esperar_pagina(pagina)
            if rotulo == "desktop":
                rolar_ate_o_fim(pagina)
            checar(pagina, f"[{rotulo}] {id_}")
            pagina.screenshot(path=str(SAIDA / f"{i:02d}-{id_}-{rotulo}.png"), full_page=rotulo == "desktop")
        ctx.close()

    # Filtros: cascata, URL e combinação sem resultado
    ctx = navegador.new_context(viewport={"width": 1440, "height": 900}, locale="pt-BR", bypass_csp=True)
    pagina = ctx.new_page()
    pagina.on("pageerror", lambda e: problemas.append(f"[filtros] exceção: {e}"))
    entrar(pagina)
    pagina.goto(BASE + "/#/composicao")
    esperar_pagina(pagina)
    pagina.click('[data-filtro="marca"] .filtro__botao')
    pagina.check('[data-filtro="marca"] input[value="WYDEN"]')
    pagina.keyboard.press("Escape")
    pagina.wait_for_timeout(400)
    esperar_pagina(pagina)
    if "marca=WYDEN" not in pagina.url:
        problemas.append(f"[filtros] estado não foi para a URL: {pagina.url}")
    pagina.click('[data-filtro="forma_entrega"] .filtro__botao')
    formas = pagina.eval_on_selector_all('[data-filtro="forma_entrega"] input', "els => els.map(e => e.value)")
    if "AO VIVO" in formas:
        problemas.append("[filtros] cascata falhou: WYDEN não deveria ter AO VIVO")
    pagina.screenshot(path=str(SAIDA / "90-filtro-aberto.png"))
    pagina.keyboard.press("Escape")
    pagina.goto(BASE + "/#/composicao?marca=WYDEN&forma_entrega=AO%20VIVO")
    pagina.reload()
    esperar_pagina(pagina)
    if not pagina.query_selector("#c-vazio .vazio"):
        problemas.append("[filtros] combinação sem resultado não mostrou o estado vazio")
    pagina.screenshot(path=str(SAIDA / "91-sem-resultado.png"))
    ctx.close()

    # Exportar, ampliar gráfico e tema claro
    ctx = navegador.new_context(viewport={"width": 1440, "height": 900}, locale="pt-BR", bypass_csp=True, accept_downloads=True)
    pagina = ctx.new_page()
    pagina.on("pageerror", lambda e: problemas.append(f"[ferramentas] exceção: {e}"))
    entrar(pagina)
    pagina.goto(BASE + "/#/composicao?marca=WYDEN")
    pagina.reload()
    esperar_pagina(pagina)

    pagina.click("[data-exportar]")
    pagina.wait_for_selector("#form-exportar")
    pagina.screenshot(path=str(SAIDA / "93-exportar.png"))
    # base de SKUs (primeira opção), só 3 colunas, em Excel
    pagina.click('[data-colunas="nenhuma"]')
    for valor in ("cod_sku", "curso", "marca"):
        pagina.check(f'#exportar-colunas input[value="{valor}"]')
    pagina.check('input[name=formato][value="xlsx"]')
    with pagina.expect_download() as dl:
        pagina.click('#form-exportar button[type=submit]')
    caminho = SAIDA / dl.value.suggested_filename
    dl.value.save_as(str(caminho))
    print(f"baixado: {caminho.name}")
    # uma tabela da página, em CSV
    pagina.check('input[name=fonte][value^="tabela:"]')
    pagina.check('input[name=formato][value="csv"]')
    with pagina.expect_download() as dl:
        pagina.click('#form-exportar button[type=submit]')
    caminho = SAIDA / dl.value.suggested_filename
    dl.value.save_as(str(caminho))
    print(f"baixado: {caminho.name}")
    pagina.keyboard.press("Escape")

    pagina.click('[data-ampliar="g-c-top"]')
    pagina.wait_for_selector("#g-ampliado")
    pagina.wait_for_timeout(1300)
    pagina.screenshot(path=str(SAIDA / "94-grafico-ampliado.png"))
    pagina.keyboard.press("Escape")

    pagina.click("[data-tema-botao]")
    pagina.wait_for_timeout(1500)
    if pagina.evaluate("document.documentElement.dataset.tema") != "claro":
        problemas.append("[tema] botão não ativou o tema claro")
    rolar_ate_o_fim(pagina)
    pagina.screenshot(path=str(SAIDA / "95-tema-claro.png"), full_page=True)
    pagina.reload()
    pagina.wait_for_selector(".topo")
    if pagina.evaluate("document.documentElement.dataset.tema") != "claro":
        problemas.append("[tema] escolha não ficou salva depois de recarregar")
    ctx.close()

    # Pessoa sem acesso
    ctx = navegador.new_context(viewport={"width": 1440, "height": 900}, locale="pt-BR", bypass_csp=True)
    pagina = ctx.new_page()
    pagina.goto(BASE + "/")
    pagina.fill("#email", "intruso@exemplo.com")
    pagina.click("#form-entrada button")
    pagina.wait_for_selector("text=não liberado", timeout=15000)
    pagina.screenshot(path=str(SAIDA / "92-sem-acesso.png"))
    ctx.close()
    navegador.close()

print("\n".join(problemas) if problemas else "Nenhum problema encontrado.")
print(f"Screenshots em {SAIDA.resolve()}")
sys.exit(1 if problemas else 0)
