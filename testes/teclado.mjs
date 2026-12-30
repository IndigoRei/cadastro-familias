// Com o teclado do celular aberto em cada campo, do começo ao fim: o campo e o botão que vem depois dele ficam à vista, e a capa não corta
// o nome ao meio. Aqui o teclado encolhe a janela, como no Android; as alturas são as medidas em aparelhos virtuais (testes/aparelhos).
// Uso: node testes/teclado.mjs [webkit] [360x685]   (FOTOS=<pasta> guarda a foto de cada campo)
import * as t from './base.mjs';
import { FAMILIAS } from './familias.mjs';

const args = process.argv.slice(2), motor = args[0] === 'webkit' ? args.shift() : 'chromium', so = args[0];
// largura e altura da página, e o que sobra com o teclado de letras e com o de números
const TELAS = [[360, 685, 417, 461], [360, 525, 270, 300], [412, 790, 500, 540], [390, 664, 376, 416]], ruins = new Map(); let campos = 0;

const mede = () => {
  const ruim = [], caixa = (e) => e.getBoundingClientRect(), vista = (r) => r.top >= -1 && r.bottom <= innerHeight + 1, a = document.activeElement, nome = a.dataset.k || a.tagName;
  if (!vista(caixa(a))) ruim.push(`o campo ${nome} fora da vista`);
  const todos = [...document.querySelectorAll('#pagina input:not([type=file]):not([tabindex="-1"]),#pagina textarea')].filter((e) => e.getClientRects().length), b = document.querySelector('#pagina .ambar');
  if (a === todos[todos.length - 1] && b && !b.hidden && !vista(caixa(b))) ruim.push(`o Continuar fora da vista em ${nome}`);
  const capa = caixa(document.querySelector('#capa')), anda = document.createTreeWalker(document.querySelector('#ficha'), NodeFilter.SHOW_TEXT);
  while (anda.nextNode()) { const n = anda.currentNode; if (!n.data.trim() || !n.parentElement.getClientRects().length) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) { const topo = Math.max(0, capa.top); if (r.height && r.bottom > topo + 3 && r.top < topo - 3) ruim.push(`a capa corta "${n.data.trim().slice(0, 20)}" em ${nome}`); } }
  for (const e of document.querySelectorAll('.linha .ft,.linha .fn b,.linha .fn small')) if (e.getClientRects().length && !e.closest('.vazio') && e.scrollWidth > e.clientWidth + 1) ruim.push(`a capa põe reticências em "${e.textContent}" (${nome})`);
  return ruim;
};

const base = await t.preparar(motor);
for (const [width, height, letras, numeros] of TELAS) for (const [quem, F] of Object.entries(FAMILIAS)) {
  if (so && so !== `${width}x${height}`) continue;
  const p = await base.abrir({ tamanho: { width, height } }), titulo = p.titulo, toca = p.toca, vistos = new Set();
  const olha = async (q) => {
    const l = p.locator('#pagina input:not([type=file]):not([tabindex="-1"]):visible,#pagina textarea:visible'), n = await l.count();
    for (let i = 0; i < n; i++) {
      const c = l.nth(i), k = await c.getAttribute('data-k'); if (vistos.has(k)) continue; vistos.add(k); campos++;
      const modo = await c.getAttribute('inputmode'); await c.focus(); await p.setViewportSize({ width, height: /numeric|tel/.test(modo) ? numeros : letras }); await p.waitForTimeout(420);
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${width}x${height}-${quem}-${String(campos).padStart(3, '0')}-${k}.png` });
      for (const r of await p.evaluate(mede)) ruins.set(r, [...(ruins.get(r) || []), `${width}x${height}, ${q}`]);
      await p.setViewportSize({ width, height }); await p.waitForTimeout(40);
    }
  };
  let visto = ''; p.titulo = async () => { const h = await titulo(); if (h !== visto) { visto = h; await p.waitForTimeout(60); await olha(h); } return h; };
  p.toca = async (s) => { if (s.includes('.ambar')) await olha(visto); return toca(s); };
  try { await t.noCelular(p, F); } catch (e) { ruins.set('PAROU: ' + e.message.split('\n')[0], [`${width}x${height}, ${quem}`]); }
  await p.context().close();
}
await base.fechar(); console.log(`${campos} campos com o teclado aberto (${motor})`); for (const [k, v] of ruins) console.log(`${k} | ${v.length} | ${v.slice(0, 3).join(' ; ')}`); process.exit(ruins.size ? 1 : 0);
