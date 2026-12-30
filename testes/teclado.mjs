// Preenche o cadastro com o teclado do celular abrindo, trocando (letras e números) e fechando sozinho, como no aparelho. Em cada campo: o campo e
// o botão que vem depois dele ficam à vista, e nada de texto cortado ao meio no alto da tela. O Android encolhe a janela; o iPhone cobre a página
// e deixa rolar mais. As alturas são as medidas em aparelhos virtuais (testes/aparelhos).
// Uso: node testes/teclado.mjs [webkit] [android-360x685]   (FOTOS=<pasta> guarda a foto de cada campo)
import * as t from './base.mjs';
import { FAMILIAS } from './familias.mjs';

const args = process.argv.slice(2), motor = args[0] === 'webkit' ? args.shift() : 'chromium', so = args[0];
// largura e altura da página, e o que sobra com o teclado de letras e com o de números
const TELAS = [['android', 360, 685, 417, 461], ['android', 360, 525, 270, 300], ['android', 412, 790, 471, 519], ['iphone', 390, 699, 389, 389], ['iphone', 375, 553, 293, 293]], ruins = new Map(); let campos = 0;

const mede = (alto) => {
  const ruim = [], caixa = (e) => e.getBoundingClientRect(), vista = (r) => r.top >= -1 && r.bottom <= alto + 1, a = document.activeElement, nome = a.dataset.k || a.tagName;
  if (!vista(caixa(a))) ruim.push(`o campo ${nome} fora da vista`);
  const todos = [...document.querySelectorAll('#pagina input:not([type=file]):not([tabindex="-1"]),#pagina textarea')].filter((e) => e.getClientRects().length), b = document.querySelector('#pagina .ambar');
  if (a === todos[todos.length - 1] && b && !b.hidden && !vista(caixa(b))) ruim.push(`o Continuar fora da vista em ${nome}`);
  for (const raiz of document.querySelectorAll('#ficha,#pagina .pq,#pagina .ap,#pagina .rot')) {
    const anda = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    while (anda.nextNode()) { const n = anda.currentNode; if (!n.data.trim() || !n.parentElement.getClientRects().length) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.height && r.bottom > r.height * 0.08 && r.top < r.height * -0.22) ruim.push(`o alto da tela corta "${n.data.trim().slice(0, 24)}" em ${nome}`); }
  }
  const anel = document.querySelector('#gente .anel'); if (anel && anel.getClientRects().length) { const r = caixa(anel); if (r.bottom > 1 && r.top < r.height * -0.22) ruim.push(`o alto da tela corta a bolinha de quem está no cadastro, em ${nome}`); } // o rabinho do "p" e a beira do anel também contam
  for (const e of document.querySelectorAll('.linha .ft,.linha .fn b,.linha .fn small')) if (e.getClientRects().length && !e.closest('.vazio') && e.scrollWidth > e.clientWidth + 1) ruim.push(`a capa põe reticências em "${e.textContent}" (${nome})`);
  return ruim;
};

const base = await t.preparar(motor);
for (const [aparelho, width, height, letras, numeros] of TELAS) for (const [quem, F] of Object.entries(FAMILIAS)) {
  if (so && so !== `${aparelho}-${width}x${height}`) continue;
  const p = await base.abrir({ tamanho: { width, height }, movimento: true, teclado: aparelho === 'iphone' }), titulo = p.titulo, toca = p.toca, vistos = new Set(); let h = height;
  await p.exposeBinding('__foco', async (_, modo) => {
    const quer = !modo ? height : /numeric|tel/.test(modo) ? numeros : letras; if (quer === h) return; h = quer;
    if (aparelho === 'iphone') await p.evaluate((x) => window.sobra(x), h); else await p.setViewportSize({ width, height: h });
    // o navegador também rola por conta própria, depois: o Chrome antigo, para um lugar que calculou antes; o Safari, com o campo no meio
    if (h < height) await p.evaluate(([x, ios]) => setTimeout(() => { const r = document.activeElement.getBoundingClientRect(); scrollTo(0, ios ? pageYOffset + r.top + r.height / 2 - x / 2 : Math.max(0, pageYOffset - 63)); }, 260), [h, aparelho === 'iphone']);
  });
  await p.evaluate(() => { let vez; const diz = () => { clearTimeout(vez); vez = setTimeout(() => { const a = document.activeElement; window.__foco(a.matches('#pagina input:not([type=file]),#pagina textarea') ? a.inputMode || 'text' : ''); }, 90); }; addEventListener('focusin', diz); addEventListener('focusout', diz); });
  const olha = async (q) => {
    const l = p.locator('#pagina input:not([type=file]):not([tabindex="-1"]):visible,#pagina textarea:visible'), n = await l.count();
    for (let i = 0; i < n; i++) {
      const c = l.nth(i), k = await c.getAttribute('data-k'); if (vistos.has(k)) continue; vistos.add(k); campos++;
      await c.focus(); if (h < height && aparelho === 'iphone') await p.evaluate((x) => setTimeout(() => { const r = document.activeElement.getBoundingClientRect(); scrollTo(0, pageYOffset + r.top + r.height / 2 - x / 2); }, 150), h); await p.waitForTimeout(motor === 'webkit' ? 2600 : 900);
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${width}x${height}-${quem}-${String(campos).padStart(3, '0')}-${k}.png`, clip: { x: 0, y: 0, width, height: h } });
      for (const r of await p.evaluate(mede, h)) ruins.set(r, [...(ruins.get(r) || []), `${aparelho} ${width}x${height}, ${q}`]);
    }
  };
  let visto = ''; p.titulo = async () => { const x = await titulo(); if (x !== visto) { visto = x; await p.waitForTimeout(60); await olha(x); } return x; };
  p.toca = async (s) => { if (s.includes('.ambar')) await olha(visto); return toca(s); };
  try { await t.noCelular(p, F); } catch (e) { ruins.set('PAROU: ' + e.message.split('\n')[0], [`${aparelho} ${width}x${height}, ${quem}`]); }
  if (p.erros.length) ruins.set('erro na página: ' + p.erros[0], [`${p.erros.length} vezes, ${aparelho} ${width}x${height}`]);
  await p.context().close();
}
await base.fechar(); console.log(`${campos} campos com o teclado aberto (${motor})`); for (const [k, v] of ruins) console.log(`${k} | ${v.length} | ${v.slice(0, 3).join(' ; ')}`); process.exit(ruins.size ? 1 : 0);
