// Só um experimento: por que, às vezes, a primeira pergunta fica rolada no iPhone 16 quando o teclado abre pela primeira vez.
import fs from 'node:fs';
import { iphone, imitado, pausa } from './aparelhos.mjs';
import { servir, estado } from './servidor.mjs';
const [, , qual, saida] = process.argv, s = await servir(8080), ap = await ({ iphone, imitado }[qual])(), R = [], placar = []; const diz = (x) => { console.log(x); R.push(x); };
const ordem = { a: ['v1', 'v4', 'v5', 'v1', 'v5'], b: ['v5', 'v1', 'v4', 'v5', 'v1'], c: ['v4', 'v5', 'v1', 'v4', 'v5'] }[(process.env.APARELHO || 'a').slice(-1)] || ['v1', 'v4', 'v5'];
for (let i = 0; i < ordem.length; i++) {
  const t = ordem[i]; try {
    if (i) { await s.js('localStorage.clear();0').catch(() => {}); }
    estado.v = String(i); await ap.abrir(`http://localhost:8080/v?t=${t}&n=${i}`); await pausa(process.env.ENSAIO ? 1500 : i ? 7000 : 15000);
    if (!i && ap.dispensa) for (let k = 0; k < 3; k++) { const d = await ap.dispensa().catch(() => ''); if (!d) break; await pausa(1200); }
    await ap.toca(52, 580); await pausa(6000); await ap.foto(`${saida}/${String(i + 1).padStart(2, '0')}-${t}.jpg`);
    const l = await s.js('window.__t', 30000), y = await s.js('Math.round(pageYOffset)+" de "+Math.round(visualViewport.height)+" "+((history.state||{}).pergunta||"")'); const j = l.map((x) => / toque /.test(x)).lastIndexOf(true);
    diz(`=== ${i + 1} ${t}: rolada ${y}`); l.slice(Math.max(0, j)).slice(0, 90).forEach((x) => diz('   ' + x)); placar.push(`${i + 1} ${t}: ${y}`);
  } catch (e) { diz('erro: ' + e.message); placar.push(`${i + 1} ${t}: erro ${e.message}`); }
}
diz('PLACAR'); placar.forEach(diz);
fs.writeFileSync(saida + '/resultado.json', JSON.stringify({ familia: 'experimento', passos: [], defeitos: [], notas: R }, null, 1)); await ap.fechar(); s.fechar(); process.exit(0);
