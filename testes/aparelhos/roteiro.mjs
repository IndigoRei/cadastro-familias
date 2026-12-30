// Uma família inventada preenche o cadastro num aparelho virtual, por toque e com o teclado do aparelho, do começo ao "Cadastro recebido!".
// Uso: node testes/aparelhos/roteiro.mjs <iphone|android|imitado> <pasta> [começo do nome da família]
import fs from 'node:fs';
import path from 'node:path';
import * as aparelhos from './aparelhos.mjs';
import { servir, RAIZ } from './servidor.mjs';
import { FAMILIAS } from '../familias.mjs';

const { pausa } = aparelhos, [qual, saida, familia = 'um filho'] = process.argv.slice(2);
const [titulo, F] = Object.entries(FAMILIAS).find(([n]) => n.startsWith(familia)), TOCA_TECLAS = process.env.TECLAS === '1';
fs.mkdirSync(saida, { recursive: true });
const casa = await servir(8080), { js } = casa, passos = [], defeitos = [], notas = [];
const diz = (t) => console.log(new Date().toISOString().slice(11, 19), t), defeito = (t) => { defeitos.push(`${onde}: ${t}`); diz('DEFEITO ' + onde + ': ' + t); }, nota = (t) => { notas.push(`${onde}: ${t}`); diz('nota ' + onde + ': ' + t); };
let onde = 'abrir', nf = 0;

diz('ligando o aparelho'); const ap = await aparelhos[qual]();
const grava = () => fs.writeFileSync(path.join(saida, 'resultado.json'), JSON.stringify({ aparelho: process.env.APARELHO || qual, familia: titulo, defeitos, notas, passos }, null, 1));
const foto = async (n) => { const f = `${String(++nf).padStart(2, '0')}-${n.replace(/[^\w.-]/g, '')}.${qual === 'android' ? 'png' : 'jpg'}`; await ap.foto(path.join(saida, f)); return f; };

/* ---------- medir: onde cada coisa está na tela ----------
   No iPhone, a página pode voltar ao alto e a tela continuar rolada (visualViewport.pageTop diferente de pageYOffset). O dedo toca no que está na tela. */
const MEDE = (sel) => `(function(){var v=window.visualViewport||{offsetTop:0,offsetLeft:0,height:innerHeight,width:innerWidth,scale:1};var torta=Math.round((v.pageTop===undefined?window.pageYOffset:v.pageTop)-window.pageYOffset);function c(s){var l=[].slice.call(document.querySelectorAll(s)).filter(function(e){var r=e.getBoundingClientRect();return r.width>0&&r.height>0});if(!l[0])return null;var r=l[0].getBoundingClientRect();return{x:r.left,y:r.top-torta,w:r.width,h:r.height}}
  var a=document.activeElement;return{e:${sel ? `c(${JSON.stringify(sel)})` : 'null'},foco:a&&document.getElementById('pagina').contains(a)&&a.matches('input,textarea')?(a.dataset.k||a.id||a.tagName):'',campo:c('#pagina :focus'),ambar:c('#pagina .ambar'),capa:c('#capa'),pq:c('#pagina .pq'),alto:v.height,larg:v.width,topo:v.offsetTop,zoom:v.scale,ih:innerHeight,iw:innerWidth,sw:document.scrollingElement.scrollWidth,sy:Math.round(window.pageYOffset),torta:torta,q2:window.__ap.quadros,dpr:devicePixelRatio,erros:window.__ap.erros.slice(),q:(history.state||{}).pergunta||'',classes:document.getElementById('capa').className}})()`;
const mede = (sel) => js(MEDE(sel));
let ox = 0, oy = 0, aberta = 0; // onde a página começa na tela do aparelho, e a altura dela com a barra do navegador à vista

async function calibra() {
  if (qual === 'iphone') diz('aviso do navegador: ' + ((await ap.dispensa()) || 'nenhum'));
  for (let i = 0; i < 12; i++) {
    const m = await mede('#capa'), antes = ((await js('__ap.ultimo()')) || { n: 0 }).n, k = ap.k(m.dpr), x = ap.tela.width * 0.3, y = ap.tela.height * (0.24 + 0.02 * i);
    await ap.toca(x, y); await pausa(500);
    const u = await js('__ap.ultimo()');
    if (u && u.n > antes) { ox = x - u.x * k; oy = y - u.y * k; aberta = m.ih; diz(`a página começa em ${ox.toFixed(1)}, ${oy.toFixed(1)} (tela ${ap.tela.width}x${ap.tela.height}, página ${m.iw}x${m.ih}, dpr ${m.dpr})`); return; }
    if (i === 1 && ap.dispensa) diz('aviso do navegador: ' + ((await ap.dispensa()) || 'nenhum'));
  }
  throw new Error('os toques não chegam à página');
}

/* ---------- fazer, como uma pessoa ---------- */
async function toca(sel) {
  const era = await pergunta();
  for (let t = 0; t < 7; t++) {
    if (t && await pergunta() !== era) return; // o toque de antes chegou atrasado, e a página já andou
    let m = await mede(sel); for (let i = 0; !m.e && i < 20; i++) { await pausa(150); m = await mede(sel); }
    if (!m.e) throw new Error('não está na tela: ' + sel);
    const k = ap.k(m.dpr), cy = m.e.y + m.e.h / 2, cx = m.e.x + m.e.w / 2;
    if (cy < 24 || cy > m.alto - 22) {
      const quer = cy - m.alto * 0.45, anda = Math.max(-m.alto * 0.42, Math.min(m.alto * 0.42, quer)), meio = m.alto * 0.5;
      // com o polegar, perto da beira: no meio da tela o dedo podia cair no cursor do texto, e aí o iPhone move o cursor, não a página
      await js(`window.__sel='';0`); await ap.arrasta(ox + (qual === 'iphone' ? m.larg - 12 : m.larg / 2) * k, oy + (meio + anda / 2) * k, oy + (meio - anda / 2) * k); await pausa(1100);
      const andou = (await mede()).sy - m.sy; if (Math.abs(andou) >= 12) { nota(`arrastei ${Math.round(anda)} para alcançar ${sel} e a página andou ${andou}`); continue; }
      defeito(`arrastei ${Math.round(anda)} para alcançar ${sel} e a página não andou`); await diario(16); continue;
    }
    await js(`window.__sel=${JSON.stringify(sel)};window.__torta=${m.torta};0`); const antes = ((await js('__ap.ultimo()')) || { n: 0 }).n, cliques = await js('__ap.cliques'), some = qual === 'android' && aberta && m.ih > aberta + 20 ? m.ih - aberta : 0, x = ox + cx * k, y = oy + (cy - some) * k; // no Android a barra some quando a página rola
    await ap.toca(x, y);
    let u; for (let i = 0; i < 12; i++) { u = await js('__ap.ultimo()'); if (u && u.n > antes) break; await pausa(120); }
    if (u && u.n > antes) {
      if (u.certo) {
        // como uma pessoa: se o toque não virou clique, toca de novo
        let fez = false; for (let i = 0; i < 14 && !(fez = await js('__ap.cliques') > cliques); i++) await pausa(120);
        await js(`window.__sel='';0`); if (fez) return; nota(`toquei em ${sel} e o aparelho não clicou; toquei de novo`); await diario(30); await pausa(500); continue;
      } oy = y - u.y * k + some * k; ox = x - u.x * k; nota(`o toque em ${sel} caiu em ${u.alvo}; a página começa em ${oy.toFixed(1)}`); await pausa(400); continue; }
    nota(`o toque em ${sel} não chegou à página (tela ${Math.round(x)},${Math.round(y)}); foto ${await foto('toque-perdido')}`); if (ap.dispensa) await ap.dispensa(); await pausa(500);
  }
  throw new Error('não consegui tocar em ' + sel);
}
const diario = async (n) => { for (const x of await js(`__ap.diario.slice(-${n})`).catch(() => [])) notas.push('diário: ' + x); };
const chega = async (id, ms = 9000) => { const ate = Date.now() + ms; while (Date.now() < ate) { if ((await js('(history.state||{}).pergunta||""')) === id) { onde = id; await pausa(900); return; } await pausa(120); } const m = await mede(); defeito(`não chegou em ${id}, ficou em ${m.q}; foto ${await foto('parou')}; ${await js(`[].map.call(document.querySelectorAll('#pagina .erro .msg'),function(e){return e.innerText}).join(' | ')`)}`); throw new Error('parou em ' + m.q); };

// Espera a tela assentar: três medidas iguais, com quadros novos entre elas (as máquinas dos aparelhos são lentas).
async function assenta() {
  let era = '', iguais = 0, q = -1;
  for (let i = 0; i < 40 && iguais < 3; i++) { const m = await mede(), agora = [m.alto, m.ih, m.sy, m.capa, m.pq, m.ambar, m.campo, m.foco].map((x) => JSON.stringify(x)).join(); if (m.q2 === q) { await pausa(150); continue; } iguais = agora === era ? iguais + 1 : 0; era = agora; q = m.q2; await pausa(150); }
}
// O que uma pessoa vê neste momento: a foto, o teclado e as medidas.
async function olha(nome, campo) {
  await assenta(); const m = await mede(), f = await foto(`${onde}${nome ? '-' + nome : ''}`), tec = await ap.teclado().catch(() => null);
  passos.push({ q: onde, nome, foto: f, teclado: tec, ...m });
  const treme = await js('__ap.diario.filter(function(x){return/ (janela|teclado) /.test(x)&&performance.now()-parseInt(x,10)<1500}).length'); if (treme > 8) { defeito(`a altura da tela ficou tremendo (${treme} mudanças em 1,5 s)`); await diario(16); }
  if (m.torta) nota(`a tela está ${m.torta} px rolada e a página pensa que está em ${m.sy}`);
  if (m.sw > m.iw + 1) defeito(`a página ficou mais larga que a tela (${m.sw} em ${m.iw})`);
  if (Math.abs(m.zoom - 1) > 0.02) defeito(`a tela deu zoom (${m.zoom})`);
  if (m.erros.length) defeito('erro na página: ' + m.erros.join(' / '));
  if (m.foco && m.campo) {
    if (!tec && qual !== 'imitado') nota(`o campo ${m.foco} tem o cursor e o teclado não abriu`);
    if (m.campo.y < -1 || m.campo.y + m.campo.h > m.alto + 1) defeito(`o campo ${m.foco} ficou fora da vista (de ${Math.round(m.campo.y)} a ${Math.round(m.campo.y + m.campo.h)}, com ${Math.round(m.alto)} à vista)`);
    if (m.ambar && (m.ambar.y + m.ambar.h > m.alto + 1)) { nota(`o Continuar ficou abaixo do teclado (${Math.round(m.ambar.y + m.ambar.h)} em ${Math.round(m.alto)})`); await diario(14); }
  }
  if (campo && m.foco !== campo) defeito(`toquei em ${campo} e o cursor ficou em "${m.foco}"`);
  grava(); return m;
}
const so = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
async function escreve(k, v) {
  if (v === '' || v == null) return;
  const sel = `#pagina [data-k="${k}"]`, m = await mede(sel);
  if (m.foco !== k) { await toca(sel); await pausa(1100); }
  await olha(k.replace(/^f\.\d\./, ''), k);
  if (TOCA_TECLAS && /^\d+$/.test(v) && qual === 'iphone') await nasTeclas(v); else await ap.escreve(String(v));
  await pausa(350);
  const le = () => js(`document.querySelector(${JSON.stringify(sel)}).value`), igual = /^[\d.\-() ]+$/.test(v) ? (x) => String(x).replace(/\D/g, '') : (x) => so(x).replace(/["']/g, '').trim().toLowerCase();
  let ficou = await le(); for (let i = 0; i < 40 && igual(ficou) !== igual(v); i++) { await pausa(250); ficou = await le(); } // o aparelho lento ainda pode estar escrevendo
  if (/mail/i.test(k)) { await pausa(500); await olha(k.replace(/^f\.\d\./, '') + '-escrito'); }
  if (igual(ficou) !== igual(v)) defeito(`escrevi "${v}" em ${k} e ficou "${ficou}"`);
}
// Toca número por número no teclado que está na tela.
async function nasTeclas(v) {
  const t = await ap.teclas(); if (!t['1'] || !t['0']) { nota('teclas à vista: ' + Object.keys(t).join(' ').slice(0, 120)); return ap.escreve(v); }
  for (const c of v) { const r = t[c]; await ap.toca(r.x + r.width / 2, r.y + r.height / 2); await pausa(60); }
  nota(`"${v}" escrito tocando nas teclas`);
}
const escolhe = (k, v) => toca(`#pagina [data-r="${k}"][data-v="${v}"]`), marca = (k) => toca(`#pagina [data-x="${k}"]`), pergunta = () => js('(history.state||{}).pergunta||""');
// Continuar; se nada acontecer (o aparelho gastou o toque parando a rolagem), toca de novo, como uma pessoa
async function seguir() {
  const antes = await pergunta(), fim = () => js(`!!document.querySelector('.fim h1,#envio:not([hidden])')`);
  for (let t = 0; t < 3; t++) {
    await toca('#pagina .ambar'); const ate = Date.now() + 3500;
    while (Date.now() < ate) { if (await pergunta() !== antes || (antes === 'c.fim' && await fim())) return; await pausa(150); }
    const e = await js(`[].map.call(document.querySelectorAll('#pagina .erro .msg'),function(e){return e.innerText}).join(' | ')`); if (e) return;
    nota('toquei no Continuar e nada aconteceu; toquei de novo');
  }
}
// A tecla "próximo" do teclado que está na tela: vai ao campo seguinte e, no último, continua.
async function proxima(quer) {
  if (!ap.proxima || !(await ap.proxima())) { nota('não achei a tecla "próximo" no teclado'); return false; }
  const ate = Date.now() + 5000; while (Date.now() < ate) { const m = await mede(); if (m.q === quer || m.foco === quer) { nota(`a tecla "próximo" levou a ${quer}`); return true; } await pausa(150); }
  const m = await mede(); defeito(`a tecla "próximo" devia levar a ${quer} e ficou em ${m.q}, campo "${m.foco}"; foto ${await foto('proximo')}`); await diario(12); return false;
}
const passo = async (id, f) => { await chega(id); await olha(''); if (f) await f(); };

/* ---------- as perguntas do telefone ---------- */
async function crianca(x, i) {
  const k = `f.${i}.`, g = `f${i}.`;
  await passo(g + 'nome', async () => { await escreve(k + 'nome', x.nome); await seguir(); });
  await passo(g + 'nasc', async () => { for (const [j, c] of ['nascDia', 'nascMes', 'nascAno'].entries()) { await toca(`#pagina [data-d="${c}"][data-v="${x.nasc[j]}"]`); await pausa(700); if (j < 2) await olha(c); } });
  await passo(g + 'cidade', async () => { await escreve(k + 'naturalidade', x.naturalidade); await seguir(); });
  await passo(g + 'cpf', async () => { if (x.cpf) { await escreve(k + 'cpf', x.cpf.replace(/\D/g, '')); await seguir(); } else await marca(k + 'semCpf'); });
  await passo(g + 'escola', async () => { await escreve(k + 'escola', x.escola); await seguir(); });
  await passo(g + 'serie', async () => { await escolhe(k + 'serie', x.serie); await pausa(400); if (x.turno) await escolhe(k + 'turno', x.turno); else await seguir(); });
  await passo(g + 'metas', async () => { await escreve(k + 'objetivos', x.objetivos.split('\n')[0]); await olha('escrito'); await seguir(); });
  for (const [q, d, id] of [['preocupacao', 'preocupacaoDetalhe', 'preocupacao'], ['diagnostico', 'diagnosticoQual', 'diagnostico'], ['historico', 'historicoDetalhe', 'saude']])
    await passo(g + id, async () => { await escolhe(k + q, x[q][0]); if (x[q][1]) { await pausa(900); await olha('sim'); await escreve(k + d, x[q][1]); await seguir(); } });
  await passo(g + 'laudos', () => seguir());
}
async function familiaToda() {
  const r = F.resp, s = F.segundo, p = F.fin;
  await passo('inicio', () => toca(`#pagina .bola[data-v="${F.filhos.length}"]`));
  for (const [i, x] of F.filhos.entries()) await crianca(x, i);
  await passo('r.nome', async () => { await escreve('respNome', r.nome); await escolhe('respParentesco', r.par); if (r.parO) await escreve('respParentescoOutro', r.parO); await seguir(); });
  await passo('r.contato', async () => { await escreve('respTelefone', r.tel); await escreve('respEmail', r.email); if (!(await proxima('r.documentos'))) await seguir(); });
  await passo('r.documentos', async () => { await escreve('respCpf', r.cpf.replace(/\D/g, '')); await escreve('respRg', r.rg); await seguir(); });
  await passo('r.civil', async () => { await escolhe('respEstadoCivil', r.civil); await escreve('respProfissao', r.prof); await seguir(); });
  await passo('r.casa', async () => {
    await escreve('cep', r.cep); await pausa(1500); await olha('cep-pronto');
    if (r.manual) await escreve('logradouro', r.manual.logradouro); if (r.manual) await proxima('numero');
    await escreve('numero', r.numero); await escreve('complemento', r.comp);
    if (r.manual) { for (const n of ['bairro', 'cidade']) await escreve(n, r.manual[n]); await js(`(function(){var e=document.querySelector('#pagina [data-k="uf"]');e.value=${JSON.stringify(r.manual.uf)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`); }
    await seguir();
  });
  await passo('o.segundo', async () => { await escolhe('temSegundo', s ? 'Sim' : 'Não'); if (s) { await pausa(700); await olha('sim'); await escreve('c2Nome', s.nome); await escolhe('c2Parentesco', s.par); if (s.parO) await escreve('c2ParentescoOutro', s.parO); await escreve('c2Telefone', s.tel); await escreve('c2Email', s.email); await seguir(); } });
  await passo('o.paga', async () => { await escolhe('finQuem', p.quem); if (p.quem === 'Segundo contato') { await escreve('finCpfSegundo', p.cpf.replace(/\D/g, '')); await seguir(); } else if (p.quem === 'Outra pessoa') { await escreve('finNome', p.nome); await escreve('finCpf', p.cpf.replace(/\D/g, '')); await escreve('finTelefone', p.tel); await escreve('finEmail', p.email); await seguir(); } });
  await passo('c.fotos', () => escolhe('autorizaImagem', F.imagem));
  await passo('c.fim', async () => { await marca('consentimento'); await marca('declaracao'); await pausa(400); await olha('marcado'); await seguir(); });
  await pausa(700); onde = 'fim'; await olha('enviando');
  for (let i = 0; i < 40 && !(await js(`!!document.querySelector('.fim h1')`)); i++) await pausa(250);
  await pausa(1800); await olha('recebido');
}

async function comeca() {
  await ap.abrir('http://localhost:8080/');
  for (let i = 0, firme = 0; firme < 3; i++) { try { await js('localStorage.clear()', 5000); firme++; await pausa(900); } catch (e) { firme = 0; if (i > 24) throw e; if (i % 6 === 5) await ap.abrir('http://localhost:8080/?' + i); } } // três respostas seguidas: a página abriu e não está recarregando
  await js('localStorage.clear()'); await pausa(2500); await foto('abriu'); await calibra();
}
let falhou = '';
try {
  // logo depois de ligar, o Android pode derrubar o Chrome ao atualizar os serviços do Google: começa de novo
  for (let vez = 0; ; vez++) { try { await comeca(); break; } catch (e) { if (vez > 1) throw e; nota('comecei de novo: ' + e.message); await pausa(15000); } }
  await familiaToda();
  const e = casa.envios[0], esperado = JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes/pacotes-esperados.json')))[titulo];
  if (casa.envios.length !== 1) defeito(`chegaram ${casa.envios.length} envios`);
  else for (const [k, v] of Object.entries(esperado)) {
    const limpa = (x) => so(JSON.stringify(x)).replace(/\\n.*?"/g, '"').replace(/\\?["']/g, '').replace(/arquivos:\[.*?\]/g, ''); if (limpa(e[k]) !== limpa(v)) defeito(`no envio, ${k} foi ${JSON.stringify(e[k])} e devia ser ${JSON.stringify(v)}`);
  }
} catch (e) { falhou = e.message; diz('PAROU ' + e.stack); await diario(40); try { await foto('parou-aqui'); fs.writeFileSync(path.join(saida, 'arvore.xml'), String(await ap.arvore())); } catch {} defeitos.push('parou: ' + e.message); }
grava(); await ap.fechar(); casa.fechar();
diz(`${passos.length} telas, ${defeitos.length} defeitos, ${notas.length} notas`); for (const d of defeitos) console.log('::warning::' + d);
process.exit(falhou ? 1 : 0);
