// Só para conferir no ar: abre a página de verdade, toca no "1" e fotografa. Não escreve nem envia nada; o endereço do servidor fica barrado na máquina.
import fs from 'node:fs';
import { iphone, android, pausa } from './aparelhos.mjs';
const [, , qual, saida] = process.argv, ap = await (qual === 'iphone' ? iphone() : android()), fim = qual === 'iphone' ? 'jpg' : 'png', t = ap.tela;
const [x, y] = qual === 'iphone' ? [52, 580] : [104, 1281]; // o "1", medido nas fotos da mesma tela
await ap.abrir('https://cadastro.indigorei.com.br/'); await pausa(15000);
for (let i = 0; i < 3; i++) { const d = await ap.dispensa().catch(() => ''); if (!d) break; console.log('fechei:', d); await pausa(1200); }
await ap.foto(`${saida}/01-abriu.${fim}`); await ap.toca(x, y); await pausa(6000); await ap.foto(`${saida}/02-tocou-no-1.${fim}`);
fs.writeFileSync(`${saida}/resultado.json`, JSON.stringify({ familia: 'no ar', passos: [], defeitos: [], notas: [JSON.stringify(t)] })); await ap.fechar(); process.exit(0);
