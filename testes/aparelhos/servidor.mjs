// A página do cadastro para um aparelho virtual abrir, com o servidor e o CEP de mentira: nenhum endereço de verdade fica na página servida.
// Uma ponte deixa o roteiro perguntar à página onde cada coisa está; tocar e escrever é sempre pelo aparelho.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TIPOS = { html: 'text/html; charset=utf-8', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2' };
const CEPS = {
  70358010: { logradouro: 'SQS 102 Bloco A', bairro: 'Asa Sul', localidade: 'Brasília', uf: 'DF' },
  71900100: { logradouro: 'Rua 12 Sul', bairro: 'Sul (Águas Claras)', localidade: 'Brasília', uf: 'DF' },
};

// Roda na página, em celular antigo também: nada de sintaxe nova.
function ponte() {
  var ultimo = null, erros = [];
  addEventListener('error', function (e) { erros.push(e.message + ' (linha ' + e.lineno + ')'); });
  addEventListener('unhandledrejection', function (e) { erros.push('promessa: ' + e.reason); });
  addEventListener('touchstart', function (e) {
    var t = e.touches[0], a = e.target;
    var certo = !!(window.__sel && a.closest && a.closest(window.__sel)) || !!window.__torta; // com a tela torta, o iPhone erra o alvo do toque e acerta o do clique
    if (window.__sel && !certo) { e.preventDefault(); e.stopImmediatePropagation(); } // o roteiro errou a mira: o toque não pode responder nada
    ultimo = { n: (ultimo ? ultimo.n : 0) + 1, x: t.clientX, y: t.clientY, certo: certo, alvo: (a.outerHTML || '').slice(0, 140) };
  }, { capture: true, passive: false });
  window.__ap = { ultimo: function () { return ultimo; }, erros: erros, quadros: 0 };
  // o que aconteceu por último, para entender um toque que deu em outra coisa
  var diario = window.__ap.diario = []; function anota(o, x) { diario.push(Math.round(performance.now()) + ' ' + o + ' ' + x + ' | rolada ' + Math.round(window.pageYOffset) + ' | ' + ((history.state || {}).pergunta || '')); if (diario.length > 60) diario.shift(); }
  function nome(a) { return a && a.closest ? (a.closest('button,input,textarea,a') || a).outerHTML.slice(0, 70) : ''; }
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === 'Tab') anota('tecla', e.key + ' ' + nome(e.target)); }, true);
  ['touchstart', 'touchend', 'touchcancel', 'click', 'submit', 'focusin', 'focusout'].forEach(function (t) { document.addEventListener(t, function (e) { var c = (e.changedTouches || [e])[0]; anota(t, (c && c.clientY ? Math.round(c.clientY) + ' ' : '') + nome(e.target)); }, true); });
  addEventListener('popstate', function () { anota('popstate', ''); }); addEventListener('resize', function () { anota('janela', innerHeight); }); if (window.visualViewport) visualViewport.addEventListener('resize', function () { anota('teclado', Math.round(visualViewport.height)); });
  // o clique que respondeu ao último toque: às vezes o aparelho gasta o toque em outra coisa (parar a rolagem, abrir a barra) e não clica
  window.__ap.cliques = 0; document.addEventListener('click', function (e) { if (!window.__sel || (e.target.closest && e.target.closest(window.__sel))) window.__ap.cliques++; else anota('CLIQUE FORA', nome(e.target)); }, true);
  var rolava; addEventListener('scroll', function () { clearTimeout(rolava); rolava = setTimeout(function () { anota('rolou', ''); }, 80); });
  (function conta() { window.__ap.quadros++; requestAnimationFrame(conta); })();
  function liga() {
    fetch('/ordem?v=' + (window.__v || '')).then(function (r) { return r.json(); }).then(function (o) {
      if (!o.id) { liga(); return; }
      var p; try { p = Promise.resolve((0, eval)(o.js)); } catch (e) { p = Promise.reject(e); }
      p.then(function (v) { return { id: o.id, v: v === undefined ? null : v }; }, function (e) { return { id: o.id, erro: String((e && e.message) || e) }; })
        .then(function (r) { return fetch('/resposta', { method: 'POST', body: JSON.stringify(r) }); }).then(liga, liga);
    }, function () { setTimeout(liga, 300); });
  }
  liga();
}

export function pagina() {
  let h = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const troca = (de, para) => { if (!de.test(h)) throw new Error('não achei ' + de); h = h.replace(de, para); };
  troca(/https:\/\/script\.google\.com\/macros\/s\/[^']+/g, '/servidor');
  troca(/https:\/\/viacep\.com\.br\/ws\//g, '/cep/');
  if (/script\.google|viacep/.test(h.replace(/<!--[\s\S]*?-->/g, ''))) throw new Error('sobrou endereço de verdade na página de teste');
  return h.replace('</body>', () => `<script>(${ponte})()</script></body>`);
}

export function servir(porta = 8080) {
  const envios = [], avisos = [], ordens = [], esperando = new Map();
  let aberta = null, n = 0;
  const entrega = () => { while (aberta && ordens.length) { const r = aberta; aberta = null; r.end(JSON.stringify(ordens.shift())); } };
  const corpo = (q) => new Promise((ok) => { const l = []; q.on('data', (d) => l.push(d)); q.on('end', () => ok(Buffer.concat(l).toString())); });
  const servidor = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), json = (o) => { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
    if (u.pathname === '/ordem' && (u.searchParams.get('v') || '') !== estado.v) { setTimeout(() => json({}), 15000); return; }
    if (u.pathname === '/ordem') {
      r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      if (aberta) aberta.end('{}');
      aberta = r; q.on('close', () => { if (aberta === r) aberta = null; });
      setTimeout(() => { if (aberta === r) { aberta = null; r.end('{}'); } }, 20000);
      return entrega();
    }
    if (u.pathname === '/resposta') { const x = JSON.parse(await corpo(q)); if (esperando.has(x.id)) { esperando.get(x.id)(x); esperando.delete(x.id); } return json({}); }
    if (u.pathname === '/servidor') {
      if (q.method !== 'POST') { if (u.search) avisos.push(decodeURIComponent(u.search)); return json({ ok: true }); }
      const x = JSON.parse(await corpo(q)); envios.push(x);
      return setTimeout(() => json({ ok: true, envio: 'TESTE', primeiroNome: String(x.respNome || '').split(' ')[0] }), 900);
    }
    if (u.pathname.startsWith('/cep/')) return json(CEPS[u.pathname.match(/\d+/)] || { erro: 'true' });
    if (u.pathname === '/') { r.writeHead(200, { 'content-type': TIPOS.html, 'cache-control': 'no-store' }); return r.end(pagina()); }
    if (u.pathname === '/v') { r.writeHead(200, { 'content-type': TIPOS.html, 'cache-control': 'no-store' }); return r.end(variante(u.searchParams.get('t')).replace('<script>', `<script>window.__v='${u.searchParams.get('n')}';</script><script>`)); }
    const f = path.join(RAIZ, path.normalize(decodeURIComponent(u.pathname)));
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); });
  });
  // js(código): a página responde com o valor. Não toca em nada: serve para medir.
  const js = (codigo, ms = 20000) => new Promise((ok, falha) => {
    const id = ++n, t = setTimeout(() => { esperando.delete(id); const i = ordens.findIndex((o) => o.id === id); if (i >= 0) ordens.splice(i, 1); falha(new Error('a página não respondeu: ' + codigo.slice(0, 90))); }, ms);
    esperando.set(id, (x) => { clearTimeout(t); if (x.erro) falha(new Error(x.erro)); else ok(x.v); });
    ordens.push({ id, js: codigo }); entrega();
  });
  return new Promise((ok) => servidor.listen(porta, '0.0.0.0', () => ok({ js, envios, avisos, fechar: () => { servidor.closeAllConnections(); servidor.close(); } })));
}

function olho() {
  window.__t = []; var u = '';
  window.__conta = function (quer, f, c, sobra, calma, esta, serve) { var q = function (x) { return document.querySelector(x); }, y = function (e) { var n = 0; for (; e; e = e.offsetParent) n += e.offsetTop; return n; }, tam = function (x) { return q(x) ? getComputedStyle(q(x)).fontSize : '-'; }, b = q('#pagina .ambar');
    window.__t.push(Math.round(performance.now()) + ' CONTA quer ' + Math.round(quer) + ' f ' + Math.round(f) + ' c ' + Math.round(c) + ' sobra ' + sobra.toFixed(1) + (calma ? ' calma' : '') + ' esta ' + Math.round(esta) + (serve ? ' serve' : '') + ' | capa ' + q('#capa').offsetHeight + ' [' + q('#capa').className + '] ficha ' + q('#ficha').offsetHeight + ' em ' + y(q('#ficha')) + ' gente ' + y(q('#gente')) + ' folha ' + q('#folha').offsetHeight + ' em ' + y(q('#folha')) + ' pagina ' + q('#pagina').offsetHeight + ' em ' + y(q('#pagina')) + ' ambar ' + (b ? y(b) + '+' + b.offsetHeight : '-') + ' casa ' + q('#casa').offsetHeight + ' min ' + getComputedStyle(q('#casa')).minHeight + ' [' + q('#casa').className + '] ft ' + tam('.ft') + ' fn ' + tam('.fn')); };
  function f(k) { var v = window.visualViewport, c = document.querySelector('#casa'), x = 'sy ' + Math.round(window.pageYOffset) + ' vv ' + Math.round(v.height) + ' em ' + Math.round(v.offsetTop) + ' jan ' + innerHeight + ' doc ' + document.documentElement.scrollHeight + (c && c.classList.contains('teclado') ? ' T' : ''); if (k || x !== u) { u = x; window.__t.push(Math.round(performance.now()) + ' ' + (k || '.') + ' | ' + x); } }
  setInterval(function () { f(); }, 16); addEventListener('scroll', function () { f('scroll'); }, { passive: true }); addEventListener('resize', function () { f('janela'); });
  visualViewport.addEventListener('resize', function () { f('vv-resize'); }); visualViewport.addEventListener('scroll', function () { f('vv-scroll'); });
  document.addEventListener('focusin', function (e) { f('foco ' + (e.target.id || e.target.tagName)); }, true); document.addEventListener('touchstart', function () { f('toque'); }, true);
  var s = window.scrollTo; window.scrollTo = function (a, b) { f('scrollTo ' + a + ',' + b); s.apply(window, arguments); f('depois do scrollTo'); };
}
export function variante(t) {
  let h = pagina(); const troca = (de, para) => { if (h.split(de).length !== 2) throw new Error('não achei uma vez: ' + de); h = h.replace(de, () => para); };
  // a conta de cada chamada, com as medidas da hora
  troca("rolada = serve ? Math.round(esta)", "__conta(quer, f, c, sobra, calma, esta, serve); rolada = serve ? Math.round(esta)");
  if (t === 'v4') troca('.linha .ft,.linha .fn,.linha .fn small{transition:none}', '.teclado .ft,.teclado .fs,.teclado .fn,.teclado .fn small,.teclado .ff{transition:none}');
  if (t === 'v5') troca('  cabe(); mostraCampo();\n}', '  cabe(); requestAnimationFrame(() => { cabe(); mostraCampo(); });\n}');
  return h.replace('<script>', () => `<script>(${olho})()</script><script>`);
}
export const estado = { v: '' };
