// Abre a página do cadastro com o servidor e o ViaCEP de mentira. Nada sai para a internet.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = process.env.PAGINA || path.dirname(AQUI);
export const arquivo = (n) => path.join(AQUI, n);
const TIPOS = { html: 'text/html; charset=utf-8', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2' };

// O Playwright vem da instalação global da máquina (npm i -g playwright).
const pastas = ['/opt/npm-tools/node_modules/', '/home/claude/.npm-global/lib/node_modules/', process.env.NODE_PATH ? process.env.NODE_PATH + '/' : ''];
const playwright = createRequire(pastas.find((p) => p && fs.existsSync(p + 'playwright')) || import.meta.url)('playwright');

export const CEPS = {
  70358010: { logradouro: 'SQS 102 Bloco A', bairro: 'Asa Sul', localidade: 'Brasília', uf: 'DF' },
  71900100: { logradouro: 'Rua 12 Sul', bairro: 'Sul (Águas Claras)', localidade: 'Brasília', uf: 'DF' },
  73850000: { logradouro: '', bairro: '', localidade: 'Cristalina', uf: 'GO' },
  99999999: { erro: 'true' },
};

export async function preparar(motor = 'chromium') {
  const servidor = http.createServer((q, r) => {
    let f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]));
    if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const casa = `http://127.0.0.1:${servidor.address().port}/`;
  const navegador = await playwright[motor].launch(process.env.NAVEGADOR ? { executablePath: process.env.NAVEGADOR } : {}); // NAVEGADOR=<caminho>: outra versão do Chrome

  // tela: 'celular' ou 'computador'; responde: função que responde ao envio ('cai' derruba a conexão); rascunho: o que já está guardado no aparelho; cepLento: promessa que segura o ViaCEP; relogio: deixa o teste adiantar a hora (uma data: o dia em que a página abre); movimento: com as animações; antigo: sem os recursos que os navegadores de 2020 não tinham; teclado: um teclado de iPhone de mentira (sobra(altura) na página)
  async function abrir({ tela = 'celular', responde, rascunho, tamanho, semJs, cepFora, cepLento, relogio, movimento, antigo, teclado } = {}) {
    const cel = tela === 'celular';
    const contexto = await navegador.newContext({
      viewport: tamanho || (cel ? { width: 390, height: 844 } : { width: 1440, height: 900 }), deviceScaleFactor: cel ? 2 : 1,
      hasTouch: cel, isMobile: cel, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: movimento || antigo ? 'no-preference' : 'reduce', javaScriptEnabled: !semJs,
    });
    const p = await contexto.newPage();
    Object.assign(p, { cel, envios: [], avisos: [], fora: [], erros: [], casa });
    p.on('pageerror', (e) => p.erros.push(e.message));
    p.on('crash', () => p.erros.push('o navegador caiu'));
    p.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|Failed to load resource|access control|not recognized/.test(m.text()) && p.erros.push(m.text()));
    const livre = { 'access-control-allow-origin': '*' };
    await contexto.route('**/*', async (rota) => {
      const q = rota.request(), u = q.url();
      if (antigo && u === casa) return rota.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8').replace(/clamp\(/g, 'naoexiste(').replace('field-sizing:content;', '') }); // o clamp() é de 2020, e o campo que cresce sozinho, de 2024
      if (u.startsWith(casa) || /^(data|blob):/.test(u)) return rota.continue();
      if (u.startsWith('https://script.google.com/')) {
        if (q.method() !== 'POST') { p.avisos.push(decodeURIComponent(u.split('?')[1] || '')); return rota.fulfill({ json: { ok: true }, headers: livre }); }
        p.envios.push(JSON.parse(q.postData()));
        const r = responde ? await responde(p.envios.length) : { ok: true, envio: 'TESTE', primeiroNome: 'Renata' };
        return r === 'cai' ? rota.abort() : rota.fulfill({ json: r, headers: livre });
      }
      if (u.startsWith('https://viacep.com.br/')) { if (cepLento) await cepLento; return cepFora ? rota.abort() : rota.fulfill({ json: CEPS[u.match(/ws\/(\d+)/)[1]] || { erro: 'true' }, headers: livre }); }
      p.fora.push(u);
      return rota.abort();
    });
    if (rascunho) await contexto.addInitScript((r) => { if (!sessionStorage.posto) { sessionStorage.posto = 1; localStorage.setItem('indigo-cadastro-familias-v1', r); } }, JSON.stringify(rascunho));
    if (antigo) await contexto.addInitScript(() => {
      addEventListener('DOMContentLoaded', () => { const e = document.createElement('style'); e.textContent = '*{text-wrap:wrap!important}'; document.head.append(e); }); // o texto equilibrado é de 2023
      delete window.ResizeObserver; delete Element.prototype.animate; delete HTMLElement.prototype.inert; delete Array.prototype.at; delete String.prototype.replaceAll; delete Object.hasOwn; delete window.structuredClone;
      // antes de 2021, o espaço entre os itens de uma linha (gap com flex) não existia: o navegador lia a medida e não a usava
      const le = window.getComputedStyle.bind(window), medida = (e) => { const s = le(e); if (!/flex/.test(s.display)) return null; e.style.gap = ''; const m = [s.columnGap, s.rowGap]; e.style.gap = '0px'; return m; };
      window.getComputedStyle = (e, q) => { const s = le(e, q), m = q ? null : medida(e); return m ? new Proxy(s, { get: (o, k) => (k === 'columnGap' ? m[0] : k === 'rowGap' ? m[1] : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }) : s; };
      new MutationObserver(() => document.querySelectorAll('body *').forEach(medida)).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
      const alto = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight').get; Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { get() { return this.style.rowGap === '9px' ? 0 : alto.call(this); } });
      Object.defineProperty(window, 'visualViewport', { value: undefined }); CSS.supports = () => false; const antes = window.matchMedia; window.matchMedia = (q) => { const m = antes.call(window, q); return { matches: m.matches, media: q, addListener: (f) => m.addEventListener('change', f) }; };
    });
    // como no iPhone: o teclado cobre a página, que passa a rolar mais (a altura dele), e a janela não muda de tamanho
    if (teclado) await contexto.addInitScript(() => {
      const v = new EventTarget(); Object.assign(v, { height: innerHeight, scale: 1 }); ['offsetTop', 'pageTop'].forEach((k) => Object.defineProperty(v, k, { get: () => window.pageYOffset })); Object.defineProperty(window, 'visualViewport', { value: v });
      window.sobra = (h, rolou) => { v.height = h; document.documentElement.style.paddingBottom = Math.max(0, innerHeight - h) + 'px'; if (rolou !== undefined) scrollTo(0, rolou); v.dispatchEvent(new Event('resize')); };
    });
    if (relogio) await p.clock.install(relogio === true ? {} : { time: relogio });
    await p.goto(casa);
    await p.waitForTimeout(250);
    p.titulo = () => p.locator('#pagina .pq').innerText();
    p.guardado = () => p.evaluate(() => localStorage.getItem('indigo-cadastro-familias-v1'));
    p.erro = () => p.locator('#pagina .erro .msg:visible').allInnerTexts().then((l) => l.map((x) => x.trim()));
    // A página ignora toques logo que a pergunta troca (toque duplo): quem testa espera como uma pessoa.
    p.chegou = Date.now(); p.pausa = () => p.waitForTimeout(Math.max(0, 380 - (Date.now() - p.chegou)));
    const onde = () => p.evaluate(() => (history.state || {}).pergunta);
    p.toca = async (s) => { const l = p.locator(s), antes = await onde(); await p.pausa(); await (cel ? l.tap() : l.click()); await p.waitForTimeout(60); if (await onde() !== antes) p.chegou = Date.now(); };
    const volta = p.goBack.bind(p); p.goBack = async () => { await volta(); p.chegou = Date.now() + 100; };
    p.valor = (k) => p.locator(`#pagina [data-k="${k}"]:visible`).inputValue();
    p.ondeEsta = () => p.evaluate(() => { const a = document.activeElement; return a.dataset.k || a.dataset.v || a.className || a.tagName; });
    return p;
  }
  return { abrir, casa, fechar: async () => { await navegador.close(); servidor.close(); } };
}

/* ---------- a família responde, pela tela ---------- */
const campo = (p, k) => p.locator(`#pagina [data-k="${k}"]:visible`);
export const escolhe = (p, k, v) => p.toca(`#pagina [data-r="${k}"][data-v="${v}"]`);
export const escreve = async (p, k, v) => { if (v === '' || v === undefined) return; await campo(p, k).fill(''); await campo(p, k).pressSequentially(String(v)); };
export const marca = (p, k) => p.toca(`#pagina [data-x="${k}"]`);
export const seguir = (p) => p.toca('#pagina .ambar:visible');
export async function chega(p, texto) {
  for (let i = 0; i < 60; i++) { if ((await p.titulo()).includes(texto)) { p.chegou = Date.now(); return p.waitForTimeout(60); } await p.waitForTimeout(50); }
  throw new Error(`não chegou em "${texto}"; está em "${await p.titulo()}", com erro ${JSON.stringify(await p.erro())}`);
}
const chama = (n) => (/^Maria Clara/.test(n) ? 'Maria Clara' : n.split(' ')[0]);

export async function nasceu(p, d) { for (const [i, v] of d.entries()) { await p.toca(`#pagina [data-d="${['nascDia', 'nascMes', 'nascAno'][i]}"][data-v="${v}"]`); p.chegou = Date.now() + 120; } }
export async function criancaNoCelular(p, x, i, ate) {
  const k = `f.${i}.`, n = chama(x.nome);
  await escreve(p, k + 'nome', x.nome); await seguir(p); await chega(p, `Quando ${n} nasceu?`);
  await nasceu(p, x.nasc); await chega(p, `Onde ${n} nasceu?`);
  await escreve(p, k + 'naturalidade', x.naturalidade); await seguir(p); await chega(p, `Qual é o CPF de ${n}?`);
  if (ate === 'cpf') return;
  if (x.cpf) { await escreve(p, k + 'cpf', x.cpf); await seguir(p); } else await marca(p, k + 'semCpf');
  await chega(p, `Onde ${n} estuda?`); await escreve(p, k + 'escola', x.escola); await seguir(p); await chega(p, `Em que ano ${n} está?`);
  await escolhe(p, k + 'serie', x.serie); if (x.turno) await escolhe(p, k + 'turno', x.turno); else await seguir(p);
  await chega(p, 'O que vocês gostariam de ver mudar?'); await escreve(p, k + 'objetivos', x.objetivos); await seguir(p);
  await saudeNoCelular(p, x, i);
}
export async function saudeNoCelular(p, x, i) {
  const k = `f.${i}.`, n = chama(x.nome);
  for (const [q, d, t] of [['preocupacao', 'preocupacaoDetalhe', 'Alguma preocupação'], ['diagnostico', 'diagnosticoQual', 'já teve diagnóstico'], ['historico', 'historicoDetalhe', 'Apresenta alguma necessidade']]) {
    await chega(p, t); await escolhe(p, k + q, x[q][0]); if (x[q][1]) { await escreve(p, k + d, x[q][1]); await seguir(p); }
  }
  await chega(p, `${n} tem laudos`);
  if (x.arquivos.length) await anexa(p, i, x.arquivos);
  await seguir(p);
}
export async function anexa(p, i, arquivos) {
  const antes = await p.locator('#pagina .arq').count();
  await p.locator(`#pagina input[data-arq="${i}"]`).setInputFiles(arquivos.map((a) => (typeof a === 'string' ? { 'laudo.png': arquivo('laudo-inventado.png') }[a] ? { name: a, mimeType: 'image/png', buffer: fs.readFileSync(arquivo('laudo-inventado.png')) } : { name: a, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n') } : a)));
  await p.locator('#pagina .arq').nth(antes).waitFor({ timeout: 8000 });
  await p.waitForFunction(() => !document.querySelector('#pagina .preparando'));
}
async function endereco(p, r) {
  await escreve(p, 'cep', r.cep); await p.waitForTimeout(250);
  if (r.manual) { for (const n of ['logradouro', 'bairro', 'cidade']) await escreve(p, n, r.manual[n]); await campo(p, 'uf').selectOption(r.manual.uf); }
  await escreve(p, 'numero', r.numero); await escreve(p, 'complemento', r.comp);
}
export async function familiaNoCelular(p, F, ate) {
  const r = F.resp;
  await chega(p, 'E você, como se chama?'); await escreve(p, 'respNome', r.nome); await escolhe(p, 'respParentesco', r.par); if (r.parO) await escreve(p, 'respParentescoOutro', r.parO); await seguir(p);
  await chega(p, 'Como falamos com você?'); await escreve(p, 'respTelefone', r.tel); await escreve(p, 'respEmail', r.email); await seguir(p);
  await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', r.cpf); await escreve(p, 'respRg', r.rg); await seguir(p); if (ate === 'documentos') return;
  await chega(p, 'Só mais dois dados seus'); await escolhe(p, 'respEstadoCivil', r.civil); await escreve(p, 'respProfissao', r.prof); await seguir(p);
  await chega(p, 'Onde vocês moram?'); await endereco(p, r); await seguir(p);
  await chega(p, 'Querem deixar um segundo contato?'); await escolhe(p, 'temSegundo', F.segundo ? 'Sim' : 'Não'); if (F.segundo) { await segundo(p, F.segundo); await seguir(p); }
  await chega(p, 'Quem cuida dos pagamentos?'); await escolhe(p, 'finQuem', F.fin.quem); if (F.fin.quem !== 'Responsável principal') { await paga(p, F.fin); await seguir(p); }
  await chega(p, 'Fotos e vídeos'); await escolhe(p, 'autorizaImagem', F.imagem);
  await chega(p, 'Tudo certo?');
}
async function segundo(p, s) { await escreve(p, 'c2Nome', s.nome); await escolhe(p, 'c2Parentesco', s.par); if (s.parO) await escreve(p, 'c2ParentescoOutro', s.parO); await escreve(p, 'c2Telefone', s.tel); await escreve(p, 'c2Email', s.email); }
async function paga(p, f) { if (f.quem === 'Segundo contato') return escreve(p, 'finCpfSegundo', f.cpf); await escreve(p, 'finNome', f.nome); await escreve(p, 'finCpf', f.cpf); await escreve(p, 'finTelefone', f.tel); await escreve(p, 'finEmail', f.email); }

export async function noCelular(p, F) {
  await p.toca(`#pagina .bola[data-v="${F.filhos.length}"]`);
  for (const [i, x] of F.filhos.entries()) { await chega(p, i ? 'E a próxima criança' : 'Como se chama a criança?'); await criancaNoCelular(p, x, i); }
  await familiaNoCelular(p, F);
}
export async function noComputador(p, F) {
  await p.toca(`#pagina .bola[data-v="${F.filhos.length}"]`);
  for (const [i, x] of F.filhos.entries()) {
    const k = `f.${i}.`;
    await chega(p, 'Quem vem?'); await escreve(p, k + 'nome', x.nome); await escreve(p, k + 'data', x.nasc.join('')); await escreve(p, k + 'naturalidade', x.naturalidade);
    if (x.cpf) await escreve(p, k + 'cpf', x.cpf); else await marca(p, k + 'semCpf');
    await escreve(p, k + 'escola', x.escola); if (x.turno) await escolhe(p, k + 'turno', x.turno); await escolhe(p, k + 'serie', x.serie); await seguir(p);
    await chega(p, 'O que devemos saber'); await escreve(p, k + 'objetivos', x.objetivos);
    for (const [q, d] of [['preocupacao', 'preocupacaoDetalhe'], ['diagnostico', 'diagnosticoQual'], ['historico', 'historicoDetalhe']]) { await escolhe(p, k + q, x[q][0]); if (x[q][1]) await escreve(p, k + d, x[q][1]); }
    if (x.arquivos.length) await anexa(p, i, x.arquivos);
    await seguir(p);
  }
  const r = F.resp;
  await chega(p, 'Com quem falamos?'); await escreve(p, 'respNome', r.nome); await escolhe(p, 'respParentesco', r.par); if (r.parO) await escreve(p, 'respParentescoOutro', r.parO); await escreve(p, 'respTelefone', r.tel); await escreve(p, 'respEmail', r.email); await seguir(p);
  await chega(p, 'Os dados de'); await escreve(p, 'respCpf', r.cpf); await escreve(p, 'respRg', r.rg); await escolhe(p, 'respEstadoCivil', r.civil); await escreve(p, 'respProfissao', r.prof); await endereco(p, r); await seguir(p);
  await chega(p, 'Mais alguém?'); await escolhe(p, 'temSegundo', F.segundo ? 'Sim' : 'Não'); if (F.segundo) await segundo(p, F.segundo);
  await escolhe(p, 'finQuem', F.fin.quem); if (F.fin.quem !== 'Responsável principal') await paga(p, F.fin); await seguir(p);
  await chega(p, 'Tudo certo?'); await escolhe(p, 'autorizaImagem', F.imagem);
}
export async function envia(p) { await marca(p, 'consentimento'); await marca(p, 'declaracao'); await seguir(p); }
export const fim = (p) => p.locator('.fim h1').waitFor({ timeout: 6000 });

export const semTamanho = (pacote) => { const x = JSON.parse(JSON.stringify(pacote)); delete x.versao; delete x.tempo; for (const a of x.aprendizes) for (const f of a.arquivos) f.base64 = f.base64.length; return x; };
