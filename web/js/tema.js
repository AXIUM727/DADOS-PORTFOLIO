// Aplica o tema salvo ANTES de a página desenhar (evita piscar o tema errado).
// Script comum e síncrono no <head>: a CSP não permite script embutido.
(function () {
  var tema = null;
  try { tema = localStorage.getItem('portfolio-tema'); } catch (e) { /* modo privado */ }
  if (tema === 'claro' || tema === 'escuro') document.documentElement.setAttribute('data-tema', tema);
  if (tema === 'claro') {
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', '#f3f6fb');
  }
}());
