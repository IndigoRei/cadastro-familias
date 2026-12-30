// Mede as telas em vários tamanhos, com nomes compridos, vazias, com aviso de erro e preenchidas: nada encosta, nada passa da
// largura, todo toque tem 42 px ou mais (menos nos dias, em telas de 320 para baixo; 277 é um celular de 360 com a letra a 130%; o 1 no fim é um navegador de 2020) e, no computador, o Continuar fica à vista. Uso: node testes/medidas.mjs [webkit] [390x664]
import * as t from './base.mjs';
import { FAMILIAS } from './familias.mjs';

const args = process.argv.slice(2), motor = args[0] === 'webkit' ? args.shift() : 'chromium', so = args[0];
const DOIS = FAMILIAS['dois filhos, tudo "Sim", laudos e o segundo contato paga'], [a, b] = DOIS.filhos;
const QUATRO = { ...DOIS, filhos: [a, b, { ...b, nome: 'Isabella Vasconcelos Cavalcanti', cpf: '' }, { ...a, nome: 'Lis Furtado', arquivos: [] }] };
const TELAS = [['celular', 277, 492], ['celular', 320, 568], ['celular', 360, 640], ['celular', 390, 440], ['celular', 390, 664], ['celular', 390, 844], ['celular', 430, 932], ['celular', 820, 1180], ['celular', 320, 568, 1], ['celular', 360, 685, 1], ['celular', 390, 664, 1], ['computador', 1024, 768], ['computador', 1280, 720], ['computador', 1366, 650], ['computador', 1440, 900], ['computador', 1920, 1080]];
const ruins = new Map(); let telas = 0;

const mede = (pc) => {
  const ruim = [], texto = (e) => (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30), aparece = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  if (document.documentElement.scrollWidth > innerWidth) ruim.push('passou da largura');
  const s = document.querySelector('#selo'), q = s.getBoundingClientRect();
  if (!pc && getComputedStyle(s).opacity > 0.1 && q.width) {
    const x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2, raio = (q.width / 2) * (74 / 68);
    const cruza = (r, folga) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) < raio - folga;
    for (const i of document.querySelectorAll('.gente button i')) if (cruza(i.getBoundingClientRect(), 1)) ruim.push('selo em cima de um círculo');
    const anda = document.createTreeWalker(document.querySelector('#casa'), NodeFilter.SHOW_TEXT);
    while (anda.nextNode()) { const n = anda.currentNode; if (!n.data.trim() || n.parentElement.closest('.gente,#selo,svg')) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width && cruza(r, 3)) ruim.push(`selo em cima de "${n.data.trim().slice(0, 28)}"`); }
  }
  for (const e of document.querySelectorAll('#casa button,#casa a,#casa .manso,#casa select')) { const r = e.getBoundingClientRect(); if (aparece(e) && r.height < (innerWidth < 340 && e.matches('.sete .bola') ? 30 : 41.5) && !e.closest('.links') && !(pc && e.closest('.dica'))) ruim.push(`toque baixo: ${texto(e)} ${Math.round(r.height)}`); }
  // texto cortado ou para fora do lugar dele
  for (const e of document.querySelectorAll('#casa .pil,#casa .bola,#casa .metas button,#casa .rot,#casa .txt,#casa .manso,#casa .ambar,#casa .gente span,#casa .pq,#casa .ap,#casa .msg,#casa .ft,#casa .ff,#casa .lugar,#casa .quem button,#casa .aceite')) if (aparece(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') ruim.push(`texto cortado: ${e.className.trim()} "${texto(e)}" ${e.scrollWidth} em ${e.clientWidth}`);
  const caixa = document.querySelector(pc ? '.cartao' : '#folha').getBoundingClientRect(); for (const e of document.querySelectorAll('#pagina button,#pagina input:not([type=file]),#pagina textarea,#pagina select')) { const r = e.getBoundingClientRect(); if (aparece(e) && !e.matches('.txt') && (r.left < caixa.left - 1 || r.right > caixa.right + 1)) ruim.push(`fora da folha: ${texto(e) || e.dataset.k}`); }
  if (pc) { const b = document.querySelector('.rodape .ambar'); if (b) { const r = b.getBoundingClientRect(); if (r.bottom > innerHeight + 1 || r.top < 0) ruim.push('Continuar fora da tela'); } const f = document.querySelector('#ficha').lastElementChild.getBoundingClientRect(); if (f.bottom > innerHeight + 1) ruim.push('a ficha passou da altura'); }
  return [...new Set(ruim)];
};

const base = await t.preparar(motor);
for (const [tela, width, height, antigo] of TELAS) for (const F of [FAMILIAS['um filho, tudo "Não"'], DOIS, QUATRO]) {
  if (so && so !== `${width}x${height}${antigo ? 'a' : ''}`) continue;
  const p = await base.abrir({ tela, tamanho: { width, height }, antigo }), titulo = p.titulo; let visto = '';
  const olha = async (quando) => { telas++; for (const r of await p.evaluate(mede, tela === 'computador')) ruins.set(r, [...(ruins.get(r) || []), `${width}x${height}${antigo ? ' antigo' : ''}, ${F.filhos.length} filho(s), ${quando}`]); };
  p.titulo = async () => {
    const h = await titulo(); if (h === visto) return h;
    visto = h; await p.waitForTimeout(antigo ? 500 : 60); await olha(h); // no navegador antigo, as margens entram depois: mede a tela já parada
    if (!/laudos|Quantos/.test(h) && (await p.locator('#pagina .ambar:visible').count())) { await t.seguir(p); await olha(h + ' (com aviso)'); }
    return h;
  };
  const seguir = p.toca; p.toca = async (s) => { if (s.includes('.ambar') && visto) await olha(visto + ' (cheia)'); return seguir(s); };
  try { await olha('começo'); await (p.cel ? t.noCelular : t.noComputador)(p, F); await t.envia(p); await t.fim(p); telas++; const fim = await p.evaluate(() => { const r = [...document.querySelector('.fim').children].map((e) => e.getBoundingClientRect()); return { alto: r[0].top, baixo: r[r.length - 1].bottom, h: innerHeight, l: Math.max(...r.map((x) => x.right)), w: innerWidth }; }); if (height > 500 && width > 330 && (fim.baixo > fim.h + 1 || fim.l > fim.w)) ruins.set('o fim passou da tela', [...(ruins.get('o fim passou da tela') || []), `${width}x${height}, ${F.filhos.length} ${Math.round(fim.baixo - fim.h)} px`]); }
  catch (e) { ruins.set('PAROU: ' + e.message.split('\n')[0], [`${width}x${height}, ${F.filhos.length} filho(s)`]); await p.screenshot({ path: `/tmp/parou-${width}x${height}.png` }); }
  await p.context().close();
}
await base.fechar(); console.log(`${telas} telas medidas (${motor})`); for (const [k, v] of ruins) console.log(`${k} | ${v.length} | ${v.slice(0, 3).join(' ; ')}`); process.exit(ruins.size ? 1 : 0);
