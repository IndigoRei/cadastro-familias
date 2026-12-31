// Confere a página do cadastro de ponta a ponta. Uso: node testes/cadastro.mjs [webkit] [pedaço do nome do teste]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import * as t from './base.mjs';
import { FAMILIAS } from './familias.mjs';

const [motor, filtro] = process.argv[2] === 'webkit' ? ['webkit', process.argv[3]] : ['chromium', process.argv[2]];
const ESPERADOS = JSON.parse(fs.readFileSync(t.arquivo('pacotes-esperados.json')));
const UM = FAMILIAS['um filho, tudo "Não"'], DOIS = FAMILIAS['dois filhos, tudo "Sim", laudos e o segundo contato paga'];
const testes = [], teste = (nome, f) => testes.push([nome, f]);

for (const [nome, F] of Object.entries(FAMILIAS)) for (const tela of ['celular', 'computador']) {
  teste(`envia o mesmo pacote de antes: ${nome}, no ${tela}`, async ({ abrir }) => {
    const p = await abrir({ tela }); await (p.cel ? t.noCelular : t.noComputador)(p, F); await t.envia(p); await t.fim(p);
    assert.equal(p.envios.length, 1); const e = p.envios[0];
    assert.equal(e.versao, '7'); assert.ok(e.tempo > 0);
    // o tamanho do JPEG depende do navegador: no Safari, só confere que veio
    const limpa = (x) => { if (motor === 'webkit') x.aprendizes.forEach((a) => a.arquivos.forEach((f) => { f.base64 = f.base64 > 0; })); return x; };
    assert.deepEqual(limpa(t.semTamanho(e)), limpa(structuredClone(ESPERADOS[nome])));
    return p;
  });
}

for (const tela of ['celular', 'computador']) teste(`com as animações, do começo ao fim, no ${tela}`, async ({ abrir }) => {
  const p = await abrir({ tela, movimento: true }); await (p.cel ? t.noCelular : t.noComputador)(p, DOIS); await t.envia(p); await t.fim(p); assert.equal(p.envios.length, 1); await p.waitForTimeout(1500);
  assert.equal(await p.locator('.voa').count(), 0); assert.equal(await p.locator('form').count(), 1, 'a pergunta que saiu não fica na página'); assert.ok(await p.locator('#espiral.cheia').count());
});

teste('num navegador de 2020, do começo ao fim, com a altura certa da tela', async ({ abrir }) => {
  const p = await abrir({ antigo: true, tamanho: { width: 375, height: 553 } }); assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tela')), '553px');
  await t.noCelular(p, DOIS); await t.envia(p); await t.fim(p); assert.equal(p.envios.length, 1); await p.setViewportSize({ width: 375, height: 620 }); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => document.documentElement.style.getPropertyValue('--tela')), '620px');
});

// O vão entre dois vizinhos: elementos ou o texto solto ao lado deles.
const VAO = ([a, b]) => { const lado = (s) => { const [q, solto] = s.split('|'), e = document.querySelector(q); if (!solto) return e.getBoundingClientRect(); const g = document.createRange(); g.selectNode([...e.childNodes].find((n) => n.nodeType === 3 && n.data.trim())); return g.getBoundingClientRect(); }; return Math.round(lado(b).left - lado(a).right); };
teste('num navegador de 2019, os vizinhos de linha não grudam e a espiral do fim aparece', async ({ abrir }) => {
  const mede = async (antigo) => {
    const p = await abrir({ antigo, tamanho: { width: 360, height: 640 } }), v = {}, olha = async (nome, ...par) => { v[nome] = await p.evaluate(VAO, par); };
    await p.waitForTimeout(300); await olha('cerca de 10', '.fn small', '.fn b'); await olha('10 minutos', '.fn b', '.fn .un');
    await p.toca('#pagina .bola[data-v="1"]'); await chega(p, 'Como se chama'); await olha('Continuar e a seta', '#pagina .ambar|texto', '#pagina .ambar svg'); await olha('a seta e o Voltar', '#pagina [data-volta] svg', '#pagina [data-volta]|texto');
    await t.criancaNoCelular(p, UM.filhos[0], 0, 'cpf'); for (const [height, linha] of [[300, true], [640, false]]) { await p.setViewportSize({ width: 360, height }); await p.waitForFunction((x) => !!document.querySelector('.linha') === x, linha); } await p.waitForTimeout(300); // o teclado abriu e fechou
    await olha('10 anos', '.fn b', '.fn .un'); v['a idade embaixo do nome'] = await p.evaluate(() => Math.round(document.querySelector('.fn b').getBoundingClientRect().left - document.querySelector('.ft').getBoundingClientRect().left));
    await escreve(p, 'f.0.cpf', HEITOR.cpf); await seguir(p); await chega(p, 'Onde Heitor estuda?'); await escreve(p, 'f.0.escola', 'Escola Modelo'); await seguir(p); await chega(p, 'Em que ano'); await olha('Manhã e Tarde', '.tur .pil:nth-of-type(1)', '.tur .pil:nth-of-type(2)');
    await escolhe(p, 'f.0.serie', '5º ano (Fundamental)'); await escolhe(p, 'f.0.turno', 'Manhã'); await chega(p, 'O que vocês gostariam'); v['ícone no meio'] = await p.evaluate(() => { const b = document.querySelector('.metas button').getBoundingClientRect(), i = document.querySelector('.metas i').getBoundingClientRect(); return Math.round(i.left + i.width / 2 - b.left - b.width / 2); });
    await escreve(p, 'f.0.objetivos', HEITOR.objetivos); await seguir(p); await chega(p, 'Alguma preocupação'); await olha('cadeado e texto', '.nota i', '.nota p'); await escolhe(p, 'f.0.preocupacao', 'Não'); await chega(p, 'Heitor já teve'); await olha('Não e Sim', '.ops .pil:nth-of-type(1)', '.ops .pil:nth-of-type(2)');
    await escolhe(p, 'f.0.diagnostico', 'Não'); await chega(p, 'Apresenta'); await escolhe(p, 'f.0.historico', 'Não'); await chega(p, 'Heitor tem laudos'); await seguir(p); await t.familiaNoCelular(p, UM); await p.waitForTimeout(300);
    await olha('HF e Heitor', '.familia i', '.familia span'); await olha('certo e declaração', '.aceite>i', '.aceite>span'); await t.envia(p); await t.fim(p); await p.waitForTimeout(1200);
    v.espiral = await p.evaluate(() => Math.round(document.querySelector('#espiral').getBoundingClientRect().width)); assert.deepEqual(p.erros, []); return v;
  };
  const hoje = await mede(false), antes = await mede(true); assert.ok(antes.espiral >= 180, `a espiral do fim ficou com ${antes.espiral}`); delete hoje.espiral; delete antes.espiral;
  for (const [k, n] of Object.entries(hoje)) assert.ok(Math.abs(antes[k] - n) <= 1, `${k}: ${antes[k]} no lugar de ${n}`);
});
teste('puxar a página para baixo não recarrega, nem com ela rolada', async ({ abrir }) => {
  // recarregar apaga o que não fica guardado (CPF, RG, saúde e laudos); ligar o elástico só com a página rolada fez o iPhone 18 Pro recarregar sozinho, com o teclado aberto
  const p = await abrir({ tamanho: { width: 375, height: 480 } }), como = () => p.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY); assert.equal(await como(), 'none');
  await p.evaluate(() => scrollTo(0, 40)); await p.waitForFunction(() => window.pageYOffset > 1); await p.waitForTimeout(400); assert.equal(await como(), 'none');
});
teste('na abertura, o "Seja bem-vinda, família!" não passa por cima dos raios da espiral', async ({ abrir }) => {
  // as alturas são as que sobram nos aparelhos de verdade, com as barras do navegador
  for (const [width, height, linhas, letra, movimento] of [[393, 659, 2], [393, 659, 2, '', true], [412, 790, 1, '', true], [390, 664, 2], [375, 553, 2], [360, 512, 2], [360, 560, 2], [360, 672, 2], [412, 790, 1], [393, 699, 1], [390, 844, 2], [320, 480, 2], [360, 656, 3, '130%'], [393, 659, 3, '160%']]) {
    const p = await abrir({ tamanho: { width, height }, movimento }); if (movimento) await p.waitForTimeout(1500); if (letra && !(await p.evaluate(() => CSS.supports('-webkit-text-size-adjust', '130%')))) { await p.context().close(); continue; } if (letra) { await p.addStyleTag({ content: `html,body{-webkit-text-size-adjust:${letra}!important}` }); await p.setViewportSize({ width, height: height + 1 }); } await p.waitForTimeout(150); // letra: a letra grande que a pessoa escolheu no aparelho
    const m = await p.evaluate(() => { const c = (q) => document.querySelector(q).getBoundingClientRect(), e = c('#espiral'), l = c('.logo'), g = document.createRange(), r = e.width / 2; g.selectNodeContents(document.querySelector('.ft')); const t = [...g.getClientRects()];
      return { linhas: t.length, folga: Math.round(Math.min(...t.map((b) => Math.hypot(Math.max(0, e.left + r - b.right), Math.max(0, b.top + 7 - e.top - r)))) - r), logo: +getComputedStyle(document.querySelector('.logo')).opacity ? Math.round(t[0].top - l.bottom) : 99, alto: Math.round(t[0].top), espiral: Math.round(e.left - l.right) }; });
    assert.ok(m.folga >= (width < 360 ? -16 : 0), `${width}x${height}: o texto entra ${-m.folga} px nos raios`); assert.equal(m.linhas, linhas, `${width}x${height}: ${m.linhas} linhas`); assert.ok(m.logo >= 6 && m.alto >= (letra ? 4 : 6), `${width}x${height}: ${JSON.stringify(m)}`); assert.equal(await p.evaluate(() => new Set([...document.querySelectorAll('.quatro .bola')].map((e) => e.offsetTop)).size), 1, `${width}x${height}: o 4 desceu de linha`); assert.ok(m.espiral >= 8 || width < 360, `${width}x${height}: a logo encosta na espiral (${m.espiral})`); await p.context().close();
  }
});
teste('num navegador de 2019 e numa tela baixa, o nome no alto não fica cortado', async ({ abrir }) => {
  const p = await abrir({ antigo: true, tamanho: { width: 360, height: 512 } }); await t.noCelular(p, UM); await p.toca('[data-pergunta="c.fotos"]'); await chega(p, 'Fotos e vídeos'); await p.waitForTimeout(300);
  const alto = await p.evaluate(() => Math.round(document.querySelector('.ft').getBoundingClientRect().top)); assert.ok(alto >= 0, `"A família" começa em ${alto}`);
});

/* ---------- um caminho curto até cada pergunta ---------- */
const HEITOR = UM.filhos[0], { chega, seguir, escreve, escolhe, marca } = t;
const comecar = async (p, n = 1) => { await p.toca(`#pagina .bola[data-v="${n}"]`); await chega(p, p.cel ? 'Como se chama a criança?' : 'Quem vem?'); };
const guardados = (p) => p.evaluate(() => new Promise((ok) => setTimeout(() => ok(JSON.parse(localStorage.getItem('indigo-cadastro-familias-v1') || 'null')), 400)));
// O que a página guardaria de uma família que parou na metade (só o que pode ficar no aparelho).
const RASCUNHO = (muda = {}) => ({ salvoEm: Date.now() - 3600e3, versao: '7', familia: { qtdAprendizes: '1', respNome: 'Renata Furtado', respParentesco: 'Mãe', respTelefone: '(61) 98123-4567', respEmail: 'renata@exemplo.com', respEstadoCivil: 'Casado(a)', cep: '70358-010', logradouro: 'SQS 102 Bloco A', numero: '12', bairro: 'Asa Sul', cidade: 'Brasília', uf: 'DF', temSegundo: false },
  aprendizes: [{ nome: 'Heitor Furtado', nascDia: '14', nascMes: '05', nascAno: '2016', naturalidade: 'Brasília/DF', semCpf: false, escola: 'Escola Modelo', serie: '5º ano (Fundamental)', turno: 'Manhã', objetivos: 'Ler com mais gosto', metas: ['Foco'] }], ...muda });
const inteiro = async (p, F = UM) => { await (p.cel ? t.noCelular : t.noComputador)(p, F); await marca(p, 'consentimento'); await marca(p, 'declaracao'); };

/* ---------- rascunho ---------- */
teste('o rascunho não guarda CPF, RG, saúde, laudos nem confirmações', async ({ abrir }) => {
  const p = await abrir(); await t.noCelular(p, DOIS); await marca(p, 'consentimento'); await marca(p, 'declaracao');
  const g = await guardados(p), texto = JSON.stringify(g);
  for (const s of ['529.982', '52998224725', '111.444', '11144477735', '123.456.789', '7.654.321', 'Dislexia', 'amendoim', 'ansiosa', 'TDAH', 'laudo', 'relatorio', 'consentimento', 'declaracao', 'historico', 'preocupacao', 'diagnostico']) assert.ok(!texto.includes(s), `guardou "${s}"`);
  assert.equal(g.aprendizes.length, 2); assert.equal(g.aprendizes[0].nome, 'Maria Clara de Albuquerque Cavalcanti'); assert.equal(g.familia.respNome, 'João Guilherme Cavalcanti');
  await t.seguir(p); await t.fim(p); assert.equal(await p.guardado(), null, 'depois de enviado, o rascunho sai do aparelho');
});
teste('na volta, pede só o que falta e envia tudo', async ({ abrir }) => {
  const p = await abrir({ rascunho: RASCUNHO() });
  assert.equal(await p.titulo(), 'Continuar de onde pararam?'); await seguir(p);
  await chega(p, 'Qual é o CPF de Heitor?'); await escreve(p, 'f.0.cpf', HEITOR.cpf); await seguir(p);
  await t.saudeNoCelular(p, HEITOR, 0);
  await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p);
  await chega(p, 'Quem cuida dos pagamentos?'); await escolhe(p, 'finQuem', 'Responsável principal');
  await chega(p, 'Fotos e vídeos'); await escolhe(p, 'autorizaImagem', 'Não autorizo'); await chega(p, 'Tudo certo?'); await t.envia(p); await t.fim(p);
  const e = p.envios[0]; assert.equal(e.aprendizes[0].nascimento, '14/05/2016'); assert.equal(e.aprendizes[0].objetivos, 'Foco. Ler com mais gosto'); assert.equal(e.logradouro, 'SQS 102 Bloco A'); assert.equal(e.c2Nome, '');
});
teste('na volta pelo computador, também pede só o que falta', async ({ abrir }) => {
  const p = await abrir({ tela: 'computador', rascunho: RASCUNHO() }); await seguir(p);
  await chega(p, 'Quem vem?'); assert.equal(await p.valor('f.0.nome'), 'Heitor Furtado'); assert.equal(await p.valor('f.0.data'), '14/05/2016');
});
teste('lê o rascunho guardado pela página antiga', async ({ abrir }) => {
  const r = RASCUNHO(); delete r.versao; delete r.aprendizes[0].metas; r.familia.consentimento = false;
  const p = await abrir({ rascunho: r }); await seguir(p); await chega(p, 'Qual é o CPF de Heitor?'); await escreve(p, 'f.0.cpf', HEITOR.cpf); await seguir(p);
  await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p);
  await chega(p, 'Querem deixar um segundo contato?'); // na página antiga, "não" era só não ter chegado lá
});
teste('rascunho vencido, sem data ou estragado é apagado sem aparecer', async ({ abrir }) => {
  for (const r of [RASCUNHO({ salvoEm: Date.now() - 73 * 3600e3 }), RASCUNHO({ salvoEm: undefined }), 'estragado']) {
    const p = await abrir({ rascunho: r }); assert.equal(await p.titulo(), 'Quantos filhos vocês vão cadastrar?'); assert.equal(await p.guardado(), null);
  }
});
teste('"Apagar e começar de novo" apaga o que estava no aparelho', async ({ abrir }) => {
  const p = await abrir({ rascunho: RASCUNHO() }); await p.toca('[data-limpa]'); await chega(p, 'Quantos filhos vocês vão cadastrar?'); assert.equal(await p.guardado(), null);
  await comecar(p); assert.equal(await p.valor('f.0.nome'), '');
});
teste('enquanto não escolhem continuar, o rascunho fica como estava', async ({ abrir }) => {
  const r = RASCUNHO(), p = await abrir({ rascunho: r }); await p.evaluate(() => dispatchEvent(new Event('pagehide'))); assert.deepEqual(await guardados(p), JSON.parse(JSON.stringify(r)));
});

/* ---------- CPF ---------- */
teste('CPF da criança: vazio, errado, incompleto e "Ainda não tem CPF"', async ({ abrir }) => {
  const p = await abrir(); await comecar(p); await t.criancaNoCelular(p, HEITOR, 0, 'cpf');
  await seguir(p); assert.deepEqual(await p.erro(), ['Informe o CPF ou marque que ainda não tem.']);
  await escreve(p, 'f.0.cpf', '529.982.247-26'); await seguir(p); assert.deepEqual(await p.erro(), ['Este CPF não é válido. Confira os números.']);
  await escreve(p, 'f.0.cpf', '529982'); assert.equal(await p.valor('f.0.cpf'), '529.982'); await seguir(p); assert.deepEqual(await p.erro(), ['Informe os 11 números do CPF.']);
  await marca(p, 'f.0.semCpf'); await chega(p, 'Onde Heitor estuda?');
  await p.toca('[data-volta]'); await chega(p, 'Qual é o CPF'); assert.equal(await p.locator('[data-x="f.0.semCpf"]').getAttribute('aria-checked'), 'true'); assert.equal(await p.valor('f.0.cpf'), '');
  await escreve(p, 'f.0.cpf', HEITOR.cpf); assert.equal(await p.locator('[data-x="f.0.semCpf"]').getAttribute('aria-checked'), 'false', 'escrever o CPF desmarca');
});
teste('o mesmo CPF não serve para dois irmãos', async ({ abrir }) => {
  const p = await abrir(); await comecar(p, 2); await t.criancaNoCelular(p, HEITOR, 0); await chega(p, 'E a próxima criança'); await t.criancaNoCelular(p, { ...HEITOR, nome: 'Isadora Furtado' }, 1, 'cpf');
  await escreve(p, 'f.1.cpf', HEITOR.cpf); await seguir(p); assert.deepEqual(await p.erro(), ['Este CPF já está em outro aprendiz. Confira.']);
});
teste('CPF do responsável igual ao da criança: mostra o caminho para corrigir o da criança', async ({ abrir }) => {
  const p = await abrir(); await comecar(p); await t.criancaNoCelular(p, HEITOR, 0);
  await chega(p, 'E você'); await escreve(p, 'respNome', UM.resp.nome); await escolhe(p, 'respParentesco', 'Mãe'); await seguir(p); await chega(p, 'Como falamos'); await escreve(p, 'respTelefone', UM.resp.tel); await escreve(p, 'respEmail', UM.resp.email); await seguir(p);
  await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', HEITOR.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p);
  assert.match((await p.erro())[0], /^Este CPF está no cadastro de Heitor\. Confira qual é o de cada um\./);
  await p.toca('.erro .msg button'); await chega(p, 'Qual é o CPF de Heitor?'); await seguir(p); assert.deepEqual(await p.erro(), ['Este é o CPF de um responsável. Informe o CPF do(a) aprendiz.']);
  await escreve(p, 'f.0.cpf', '935.411.347-80'); await seguir(p); await chega(p, 'Só mais dois dados seus');
});
teste('o CPF de quem paga, trocado depois, não acusa o da criança', async ({ abrir }) => {
  const p = await abrir(); await t.noCelular(p, { ...UM, fin: { quem: 'Outra pessoa', nome: 'Carlos Prado', cpf: '390.533.447-05', tel: '61977776666', email: 'carlos@exemplo.com' } });
  for (let i = 0; i < 2; i++) { await p.toca('[data-volta]'); } await chega(p, 'Quem cuida dos pagamentos?'); await escreve(p, 'finCpf', HEITOR.cpf); await seguir(p); assert.match((await p.erro())[0], /está no cadastro de Heitor/);
  await escolhe(p, 'finQuem', 'Responsável principal'); await chega(p, 'Fotos e vídeos'); await escolhe(p, 'autorizaImagem', 'Não autorizo'); await chega(p, 'Tudo certo?'); await t.envia(p); await t.fim(p); assert.equal(p.envios[0].finCpf, '');
});

/* ---------- nome, data e e-mail ---------- */
teste('o teclado do celular põe maiúscula em toda palavra, e o "de" do nome volta a ser minúsculo', async ({ abrir }) => {
  const p = await abrir(); await comecar(p); await escreve(p, 'f.0.nome', 'Davi De Souza E Silva Dos Santos'); assert.equal(await p.locator('[data-k="f.0.nome"]').inputValue(), 'Davi De Souza E Silva Dos Santos', 'não mexe no que está sendo escrito');
  await seguir(p); await chega(p, 'Quando Davi nasceu?'); assert.equal(await p.locator('.fs').innerText(), 'de Souza e Silva dos Santos'); assert.equal((await guardados(p)).aprendizes[0].nome, 'Davi de Souza e Silva dos Santos');
  await t.nasceu(p, HEITOR.nasc); await chega(p, 'Onde Davi nasceu?'); await escreve(p, 'f.0.naturalidade', 'Rio De Janeiro/RJ'); await seguir(p); await chega(p, 'Qual é o CPF'); await escreve(p, 'f.0.cpf', HEITOR.cpf); await seguir(p); await chega(p, 'Onde Davi estuda?'); await escreve(p, 'f.0.escola', 'Escola Classe E Do Lago Sul'); await seguir(p); await chega(p, 'Em que ano');
  const g = (await guardados(p)).aprendizes[0]; assert.equal(g.naturalidade, 'Rio de Janeiro/RJ'); assert.equal(g.escola, 'Escola Classe E do Lago Sul', 'fora dos nomes, a letra E pode ser de um bloco ou de uma turma');
});
teste('com a letra grande do aparelho, o exemplo dentro da caixa de texto aparece inteiro', async ({ abrir }) => {
  const p = await abrir({ antigo: true, tamanho: { width: 360, height: 656 }, rascunho: RASCUNHO({ aprendizes: RASCUNHO().aprendizes.map((a) => ({ ...a, semCpf: true, objetivos: '', metas: [] })) }) }); await p.addStyleTag({ content: '.campo textarea::placeholder{font-size:27px!important}' }); await seguir(p); // o Android aumenta a letra, e a altura da caixa continua a de duas linhas da letra normal
  const caixa = () => p.evaluate(() => { const c = [...document.querySelectorAll('#pagina textarea')].find((x) => x.offsetHeight); return [c.scrollHeight, c.clientHeight]; });
  await chega(p, 'O que vocês gostariam'); await p.waitForTimeout(300); let [tem, cabe] = await caixa(); assert.ok(tem <= cabe + 1, `metas: ${tem} em ${cabe}`);
  await escreve(p, 'f.0.objetivos', 'Ler mais.'); await seguir(p); await chega(p, 'Alguma preocupação'); await escolhe(p, 'f.0.preocupacao', 'Sim'); await p.waitForTimeout(400); [tem, cabe] = await caixa(); assert.ok(tem <= cabe + 1, `preocupação: ${tem} em ${cabe}`);
});
teste('nome sem sobrenome e data que não existe', async ({ abrir }) => {
  const p = await abrir(); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor'); await seguir(p); assert.deepEqual(await p.erro(), ['Escreva nome e sobrenome.']);
  await escreve(p, 'f.0.nome', 'Heitor Furtado'); assert.deepEqual(await p.erro(), [], 'o aviso some assim que fica certo'); await seguir(p); await chega(p, 'Quando Heitor nasceu?');
  await t.nasceu(p, ['31', '04', '2016']); await p.waitForTimeout(150);
  assert.deepEqual(await p.erro(), ['Esse mês não tem esse dia.']); await p.toca('#pagina [data-d="nascDia"][data-v="30"]'); await chega(p, 'Onde Heitor nasceu?');
});
teste('"Outro" abre os anos que quase ninguém usa, e a data no futuro não passa', async ({ abrir }) => {
  const ano = new Date().getFullYear(), p = await abrir({ relogio: new Date(ano, 5, 15, 12) }); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor Furtado'); await seguir(p); await chega(p, 'Quando Heitor nasceu?'); // em junho: no dia 31/12, a data de baixo não seria no futuro
  await t.nasceu(p, ['31', '12']); await p.waitForTimeout(150);
  assert.equal(await p.locator(`#pagina [data-d="nascAno"][data-v="${ano - 25}"]`).count(), 0); await p.toca('[data-anos]'); p.chegou = Date.now();
  await p.toca(`#pagina [data-d="nascAno"][data-v="${ano}"]`); assert.deepEqual(await p.erro(), ['Confira a data.']); p.chegou = Date.now();
  await p.goBack(); await chega(p, 'Como se chama'); await seguir(p); await chega(p, 'Quando Heitor nasceu?'); assert.deepEqual(await p.erro(), ['Confira a data.'], 'de volta à pergunta, o aviso continua'); await p.toca('[data-casa="nascAno"]'); p.chegou = Date.now(); if (await p.locator('[data-anos]').count()) { await p.toca('[data-anos]'); p.chegou = Date.now(); }
  await p.toca(`#pagina [data-d="nascAno"][data-v="${ano - 24}"]`); await chega(p, 'Onde Heitor nasceu?');
});
teste('a data no computador: impossível, no futuro e de mais de 25 anos', async ({ abrir }) => {
  const p = await abrir({ tela: 'computador' }), ano = new Date().getFullYear(); await comecar(p);
  for (const d of ['30022016', '14132016', '14002016', '0101' + (ano + 1), '0101' + (ano - 26), '1405']) { await escreve(p, 'f.0.data', d); await seguir(p); assert.ok((await p.erro()).includes('Confira a data.'), d); }
  await escreve(p, 'f.0.data', '14052016'); assert.ok(!(await p.erro()).includes('Confira a data.'));
});
const semCpf = () => RASCUNHO().aprendizes.map((a) => ({ ...a, semCpf: true }));
const ateOContato = async (abrir) => { const p = await abrir({ rascunho: RASCUNHO({ aprendizes: semCpf(), familia: { qtdAprendizes: '1', respNome: 'Renata Furtado', respParentesco: 'Mãe' } }) }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'Como falamos com você?'); return p; };
teste('e-mail: o final trocado vira sugestão, e na segunda vez vale o que a família escreveu', async ({ abrir }) => {
  const p = await ateOContato(abrir); await escreve(p, 'respTelefone', '6199'); await escreve(p, 'respEmail', 'renata'); await seguir(p);
  assert.deepEqual(await p.erro(), ['Informe o WhatsApp com DDD.', 'Falta o @ no e-mail.']);
  await escreve(p, 'respTelefone', '61981234567'); assert.equal(await p.valor('respTelefone'), '(61) 98123-4567');
  await escreve(p, 'respEmail', 'renata@gmial.con'); await seguir(p); assert.match((await p.erro())[0], /você quis dizer renata@gmail\.com\?/);
  await p.toca('.erro .msg button'); assert.equal(await p.valor('respEmail'), 'renata@gmail.com'); assert.deepEqual(await p.erro(), []);
  await escreve(p, 'respEmail', 'renata@hotmial.com'); await seguir(p); assert.equal((await p.erro()).length, 1); await seguir(p); await chega(p, 'E os seus documentos?');
});
teste('telefone com o 55 do Brasil ou o zero na frente', async ({ abrir }) => {
  const p = await ateOContato(abrir), tel = p.locator('[data-k="respTelefone"]');
  for (const [entra, sai] of [['5561981234567', '(61) 98123-4567'], ['061981234567', '(61) 98123-4567'], ['556132345678', '(61) 3234-5678'], ['55981234567', '(55) 98123-4567'], ['+55 61 98123-4567', '+55 61 98123-4567']]) {
    await tel.fill(entra); assert.equal(await tel.inputValue(), sai, `colado: ${entra}`); await escreve(p, 'respTelefone', entra); assert.equal(await tel.inputValue(), sai, `escrito: ${entra}`);
  }
});
teste('campo preenchido pelo aparelho sem avisar a página também vale', async ({ abrir }) => {
  const p = await ateOContato(abrir); await p.evaluate(() => { document.querySelector('[data-k="respTelefone"]').value = '61981234567'; document.querySelector('[data-k="respEmail"]').value = 'renata@exemplo.com'; }); await seguir(p); await chega(p, 'E os seus documentos?');
  await p.toca('[data-volta]'); await chega(p, 'Como falamos'); assert.equal(await p.valor('respTelefone'), '(61) 98123-4567');
});
teste('e-mail: o final completa com um toque', async ({ abrir }) => {
  const p = await ateOContato(abrir); await escreve(p, 'respEmail', 're'); assert.equal(await p.locator('.dica button:visible').count(), 0); await escreve(p, 'respEmail', 'renata@h');
  assert.deepEqual(await p.locator('.dica button:visible').allInnerTexts(), ['@hotmail.com']); await p.toca('.dica button'); assert.equal(await p.valor('respEmail'), 'renata@hotmail.com'); assert.equal(await p.locator('.dica button:visible').count(), 0);
});

/* ---------- endereço ---------- */
const ateACasa = async (abrir, o) => { const p = await abrir({ ...o, rascunho: RASCUNHO({ aprendizes: semCpf(), familia: { ...RASCUNHO().familia, cep: '', logradouro: '', numero: '', bairro: '', cidade: '', uf: '' } }) }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p); await chega(p, 'Onde vocês moram?'); return p; };
teste('CEP: achou o endereço, e "Corrigir" abre os campos com o que veio', async ({ abrir }) => {
  const p = await ateACasa(abrir); assert.equal(await p.locator('#endereco:visible').count(), 0); await seguir(p); assert.deepEqual(await p.erro(), ['Informe o CEP.']);
  await escreve(p, 'cep', '70358010'); await p.locator('.lugar').waitFor(); assert.match(await p.locator('.lugar').innerText(), /SQS 102 Bloco A\s+Asa Sul, Brasília\/DF/); assert.equal(await p.ondeEsta(), 'numero');
  await p.toca('[data-corrige]'); assert.equal(await p.valor('logradouro'), 'SQS 102 Bloco A'); assert.equal(await p.valor('uf'), 'DF'); await escreve(p, 'logradouro', 'SQS 103 Bloco B'); await escreve(p, 'numero', '7'); await seguir(p); await chega(p, 'Quem cuida dos pagamentos?');
  await p.toca('[data-volta]'); await chega(p, 'Onde vocês moram?'); assert.equal(await p.valor('logradouro'), 'SQS 103 Bloco B', 'o que a família corrigiu não volta a ser o do CEP');
});
teste('depois de apagar tudo, o mesmo CEP, preenchido de uma vez pelo celular, é buscado de novo', async ({ abrir }) => {
  const p = await abrir({ rascunho: RASCUNHO() }); await p.toca('[data-limpa]'); await comecar(p); await t.criancaNoCelular(p, HEITOR, 0); await t.familiaNoCelular(p, UM, 'documentos'); await chega(p, 'Só mais dois'); await escolhe(p, 'respEstadoCivil', 'Outro'); await seguir(p);
  await chega(p, 'Onde vocês moram?'); await p.locator('[data-k="cep"]').fill('70358010'); await p.locator('.lugar').waitFor({ timeout: 2000 });
});
teste('CEP de cidade pequena: traz a cidade e pede o resto', async ({ abrir }) => {
  const p = await ateACasa(abrir); await escreve(p, 'cep', '73850000'); await p.locator('[data-k="logradouro"]').waitFor(); assert.equal(await p.valor('cidade'), 'Cristalina'); assert.equal(await p.valor('uf'), 'GO'); assert.equal(await p.ondeEsta(), 'logradouro');
  await seguir(p); assert.deepEqual(await p.erro(), ['Informe o endereço.', 'Informe o número ou S/N.', 'Informe o bairro.']);
});
teste('CEP que não existe, e o certo logo depois', async ({ abrir }) => {
  const p = await ateACasa(abrir); await escreve(p, 'cep', '99999999'); await p.getByText('Não encontramos esse CEP. Confira os números ou preencha o endereço abaixo.').waitFor();
  // o aviso é do CEP: fica junto dele, e o campo não ganha o certo verde
  const vao = (b) => p.evaluate((x) => Math.round(document.querySelector(x).getBoundingClientRect().top - document.querySelector('[data-campo="cep"] .cx').getBoundingClientRect().bottom), b), certo = () => p.locator('[data-campo="cep"].ok').count();
  assert.equal(await certo(), 0, 'certo verde num CEP que não existe'); assert.equal(await vao('#endereco .aj'), 6);
  await escreve(p, 'cep', '71900100'); await p.locator('.lugar').waitFor(); assert.equal(await p.getByText('Não encontramos').count(), 0); assert.match(await p.locator('.lugar').innerText(), /Rua 12 Sul/);
  assert.equal(await certo(), 1); assert.equal(await vao('.lugar'), 14, 'o mesmo espaço dos outros campos');
});
teste('sem o serviço de CEP, a família escreve o endereço', async ({ abrir }) => {
  const p = await ateACasa(abrir, { cepFora: true }); await escreve(p, 'cep', '70358010'); await p.locator('[data-k="logradouro"]').waitFor({ timeout: 2000 }); assert.equal(await p.getByText('Não encontramos').count(), 0);
});

teste('Continuar com o CEP ainda vindo espera o endereço, sem acusar falta', async ({ abrir }) => {
  let solta; const p = await ateACasa(abrir, { cepLento: new Promise((ok) => { solta = ok; }) }); await escreve(p, 'cep', '70358010'); await seguir(p); assert.deepEqual(await p.erro(), []); assert.equal(await p.locator('.buscando').count(), 1);
  solta(); await p.locator('.lugar').waitFor(); assert.equal(await p.ondeEsta(), 'numero');
});
teste('CEP que demora: a família escreve, e a resposta atrasada não apaga o que ela escreveu', async ({ abrir }) => {
  let solta; const p = await ateACasa(abrir, { relogio: true, cepLento: new Promise((ok) => { solta = ok; }) }); await escreve(p, 'cep', '70358010'); assert.equal(await p.locator('.buscando').count(), 1); assert.equal(await p.locator('#endereco:visible').count(), 0);
  await p.clock.fastForward(6100); await escreve(p, 'logradouro', 'Rua das Acácias'); solta(); await p.waitForTimeout(300); assert.equal(await p.valor('logradouro'), 'Rua das Acácias'); assert.equal(await p.locator('.lugar').count(), 0); assert.equal(await p.locator('.buscando').count(), 0);
});

teste('no computador, o CEP que demora não puxa o cursor de quem já foi a outro campo', async ({ abrir }) => {
  let solta; const p = await abrir({ tela: 'computador', cepLento: new Promise((ok) => { solta = ok; }), rascunho: RASCUNHO({ familia: { ...RASCUNHO().familia, cep: '', logradouro: '', numero: '', bairro: '', cidade: '', uf: '' } }) }); await seguir(p); await chega(p, 'Quem vem?'); await escreve(p, 'f.0.cpf', HEITOR.cpf); await seguir(p);
  await chega(p, 'O que devemos saber'); for (const q of ['preocupacao', 'diagnostico', 'historico']) await escolhe(p, 'f.0.' + q, 'Não'); await seguir(p); await chega(p, 'Os dados de Renata'); await escreve(p, 'cep', '70358010'); await escreve(p, 'respRg', '1234'); solta(); await p.locator('.lugar').waitFor(); assert.equal(await p.ondeEsta(), 'respRg');
});

/* ---------- laudos ---------- */
const ateOsLaudos = async (abrir) => { const p = await abrir({ rascunho: RASCUNHO({ aprendizes: semCpf() }) }); await seguir(p); for (const [q, x] of [['preocupacao', 'Alguma'], ['diagnostico', 'já teve'], ['historico', 'Apresenta']]) { await chega(p, x); await escolhe(p, 'f.0.' + q, 'Não'); } await chega(p, 'tem laudos'); return p; };
teste('laudos: tipo errado, grande demais, mais de cinco e tirar', async ({ abrir }) => {
  const p = await ateOsLaudos(abrir);
  assert.equal((await p.locator('.ambar').innerText()).trim(), 'Não tenho agora');
  const poe = (l) => p.locator('input[data-arq="0"]').setInputFiles(l), msg = () => p.locator('#pagina .erro .msg').innerText(), pdf = (name, n = 60) => ({ name, mimeType: 'application/pdf', buffer: Buffer.alloc(n, '%PDF-1.4') });
  await poe([{ name: 'texto.docx', mimeType: 'application/msword', buffer: Buffer.from('x') }]); await p.locator('.erro .msg').waitFor(); assert.equal(await msg(), '"texto.docx" não é PDF nem foto.');
  await poe([pdf('grande.pdf', 10 * 1048576 + 1)]); await p.waitForTimeout(300); assert.equal(await msg(), '"grande.pdf" passa de 10 MB.');
  await poe([{ name: 'foto.heic', mimeType: 'image/heic', buffer: Buffer.from('nada') }]); await p.waitForTimeout(300); assert.match(await msg(), /^Não conseguimos abrir "foto\.heic"\. Envie em PDF ou JPG/);
  await poe([1, 2, 3, 4, 5, 6].map((n) => pdf(`l${n}.pdf`))); await p.locator('.arq').nth(4).waitFor(); assert.equal(await p.locator('.arq').count(), 5); assert.equal(await msg(), 'No máximo 5 arquivos por aprendiz.'); assert.match(await p.locator('.ambar').innerText(), /Continuar/);
  await p.toca('[data-tira="0.0"]'); assert.equal(await p.locator('.arq').count(), 4); assert.match(await p.locator('.arq').first().innerText(), /l2\.pdf/);
});
teste('laudos: enquanto prepara uns, os próximos não se perdem nem passam de cinco', async ({ abrir }) => {
  const p = await ateOsLaudos(abrir), pdf = (n) => ({ name: `l${n}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await p.evaluate(() => { const le = FileReader.prototype.readAsDataURL; FileReader.prototype.readAsDataURL = function (a) { setTimeout(() => le.call(this, a), 700); }; });
  await p.locator('input[data-arq="0"]').setInputFiles([1, 2, 3, 4].map(pdf)); assert.ok(await p.locator('input[data-arq="0"]').isDisabled(), 'a galeria não abre de novo no meio');
  // no computador dá para arrastar mais enquanto os primeiros carregam
  await p.evaluate(() => { const d = new DataTransfer(); [5, 6, 7].forEach((n) => d.items.add(new File(['%PDF'], `l${n}.pdf`, { type: 'application/pdf' }))); document.querySelector('[data-solta]').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })); });
  await p.waitForTimeout(1600); assert.equal(await p.locator('.arq').count(), 5); assert.equal(await p.locator('#pagina .erro .msg').innerText(), 'No máximo 5 arquivos por aprendiz.'); assert.equal(await p.locator('input[data-arq="0"]').isDisabled(), false);
});
teste('laudos: Continuar espera os arquivos carregarem, e o que não abriu aparece', async ({ abrir }) => {
  const p = await ateOsLaudos(abrir); await p.evaluate(() => { const le = FileReader.prototype.readAsDataURL; FileReader.prototype.readAsDataURL = function (a) { setTimeout(() => le.call(this, a), 2500); }; });
  await p.locator('input[data-arq="0"]').setInputFiles([{ name: 'bom.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }, { name: 'vazio.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) }]); await seguir(p);
  assert.match(await p.titulo(), /tem laudos/); assert.equal(await p.locator('#pagina .erro .msg').innerText(), 'Esperem os arquivos terminarem de carregar.'); await p.locator('.arq').waitFor(); assert.equal(await p.locator('#pagina .erro .msg').innerText(), '"vazio.pdf" está vazio.'); await seguir(p); await chega(p, 'E os seus documentos?');
});
teste('laudos: foto que o aparelho não consegue preparar vira aviso, e dá para seguir', async ({ abrir }) => {
  const p = await ateOsLaudos(abrir); await p.evaluate(() => { HTMLCanvasElement.prototype.getContext = () => null; }); await p.locator('input[data-arq="0"]').setInputFiles([{ name: 'foto.png', mimeType: 'image/png', buffer: fs.readFileSync(t.arquivo('laudo-inventado.png')) }]);
  await p.locator('#pagina .erro .msg').waitFor({ timeout: 3000 }); assert.match(await p.locator('#pagina .erro .msg').innerText(), /^Não conseguimos abrir "foto\.png"/); await seguir(p); await chega(p, 'E os seus documentos?');
});
teste('laudos: no computador, arquivo solto fora da caixa não troca a página', async ({ abrir }) => {
  const p = await abrir({ tela: 'computador' }); assert.deepEqual(await p.evaluate(() => ['dragover', 'drop'].map((n) => { const e = new DragEvent(n, { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; })), [true, true]);
});
teste('laudos: os anexos somados não passam de 25 MB', async ({ abrir }) => {
  const p = await ateOsLaudos(abrir);
  const pasta = fs.mkdtempSync('/tmp/laudos-'), l = [1, 2, 3].map((n) => { const f = `${pasta}/g${n}.pdf`; fs.writeFileSync(f, Buffer.alloc(9 * 1048576, 'a')); return f; });
  await p.locator('input[data-arq="0"]').setInputFiles(l); await p.locator('.erro .msg').waitFor(); assert.equal(await p.locator('#pagina .erro .msg').innerText(), 'Os anexos somados passam de 25 MB.'); assert.equal(await p.locator('.arq').count(), 2); fs.rmSync(pasta, { recursive: true });
});

/* ---------- envio ---------- */
teste('o servidor recusa: mostra o motivo, guarda tudo e deixa tentar de novo', async ({ abrir }) => {
  const p = await abrir({ responde: (n) => (n === 1 ? { ok: false, erro: 'Recebemos muitos cadastros agora.' } : { ok: true, envio: 'F1', primeiroNome: 'Renata' }) }); await inteiro(p); await seguir(p);
  await p.locator('#alerta:visible').waitFor(); assert.equal(await p.locator('#alerta').innerText(), 'Não foi possível enviar. Recebemos muitos cadastros agora.'); assert.ok(await p.guardado());
  await seguir(p); await t.fim(p); assert.equal(p.envios.length, 2);
});
teste('caiu a internet: diz o que fazer e deixa tentar de novo', async ({ abrir }) => {
  const p = await abrir({ responde: (n) => (n === 1 ? 'cai' : { ok: true, envio: 'F1', primeiroNome: 'Renata' }) }); await inteiro(p); await seguir(p);
  await p.locator('#alerta:visible').waitFor(); assert.equal(await p.locator('#alerta').innerText(), 'Não foi possível enviar. Verifique sua internet e tente de novo. Se continuar, fale com a equipe pelo WhatsApp.');
  assert.ok(p.avisos.some((a) => a.includes('falha de conexão'))); await seguir(p); await t.fim(p);
});
teste('sem o código do cadastro, não diz que foi recebido', async ({ abrir }) => {
  const p = await abrir({ responde: () => ({ ok: true }) }); await inteiro(p); await seguir(p); await p.locator('#alerta:visible').waitFor(); assert.match(await p.locator('#alerta').innerText(), /A confirmação não chegou/); assert.equal(await p.locator('.fim').count(), 0);
});
teste('envia uma vez só, avisa que está enviando e segura o fechar da página', async ({ abrir }) => {
  let solta; const p = await abrir({ relogio: true, responde: () => new Promise((ok) => { solta = () => ok({ ok: true, envio: 'F1', primeiroNome: 'Renata' }); }) }); await inteiro(p);
  const segura = () => p.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; });
  assert.equal(await segura(), false); await seguir(p); await p.locator('.ambar').tap({ force: true }); await p.evaluate(() => document.querySelector('#pagina').dispatchEvent(new Event('submit', { cancelable: true })));
  assert.equal((await p.locator('.ambar').innerText()).trim(), 'Enviando...'); assert.equal(await p.locator('[data-volta]:visible').count(), 0); assert.equal(await p.locator('#envio').innerText(), 'Não feche esta página até aparecer a confirmação.'); assert.equal(await segura(), true);
  await p.goBack(); assert.equal(await p.titulo(), 'Tudo certo?', 'o Voltar não sai no meio do envio');
  await p.clock.fastForward(15100); assert.match(await p.locator('#envio').innerText(), /^Ainda enviando/); await p.clock.fastForward(45100); assert.match(await p.locator('#envio').innerText(), /^Está demorando mais que o normal/);
  assert.equal(p.envios.length, 1); solta(); await t.fim(p); assert.equal(p.envios.length, 1); assert.equal(await segura(), false);
});
teste('com laudos, diz que está enviando os anexos', async ({ abrir }) => {
  let solta; const p = await abrir({ responde: () => new Promise((ok) => { solta = () => ok({ ok: true, envio: 'F1', primeiroNome: 'Renata' }); }) }); await inteiro(p, { ...UM, filhos: [{ ...HEITOR, arquivos: ['relatorio.pdf'] }] }); await seguir(p);
  assert.equal((await p.locator('.ambar').innerText()).trim(), 'Enviando os anexos...'); solta(); await t.fim(p);
});
teste('no fim, agradece pelo nome, e um Voltar só já sai da página', async ({ abrir }) => {
  const p = await abrir(); await inteiro(p); await seguir(p); await t.fim(p);
  assert.equal(await p.locator('.fim p').innerText(), 'Obrigado, Renata! A equipe da Índigo Rei fala com vocês pelo WhatsApp para os próximos passos.'); await p.waitForTimeout(200); assert.deepEqual(await p.evaluate(() => [history.state.passos, !!document.querySelector('.fim h1')]), [0, true]);
});
teste('sem as duas confirmações, não envia', async ({ abrir }) => {
  const p = await abrir(); await t.noCelular(p, UM); await marca(p, 'consentimento'); await seguir(p); assert.ok(await p.getByText('Marque as duas confirmações para enviar.').isVisible()); assert.equal(p.envios.length, 0);
  assert.ok(p.avisos.some((a) => /respostas faltando.*declaracao/.test(a))); await marca(p, 'declaracao'); assert.ok(!(await p.getByText('Marque as duas confirmações para enviar.').isVisible()));
});
teste('os avisos de falha não levam dado da família, e o campo-isca vai no pacote', async ({ abrir }) => {
  const p = await abrir({ responde: () => 'cai' }); await inteiro(p); await p.evaluate(() => { document.querySelector('#zzVazio').value = 'robô'; }); await seguir(p); await p.locator('#alerta:visible').waitFor(); await p.waitForTimeout(100);
  const texto = p.avisos.join(' '); assert.match(texto, /evento=envio iniciado&tipo=inicio/); for (const s of ['Heitor', 'Renata', 'Furtado', '529', '111.444', 'renata@', '98123', 'SQS']) assert.ok(!texto.includes(s), s); assert.equal(p.envios[0].site, 'robô');
});
teste('se algo quebrar na página, a Índigo fica sabendo, sem dado da família', async ({ abrir }) => {
  const p = await abrir(); await p.evaluate(() => setTimeout(() => { throw new Error('quebrou'); })); await p.waitForTimeout(150); assert.equal(p.erros.splice(0).length, 1); assert.ok(p.avisos.some((a) => /evento=erro na página&tipo=script&detalhe=.*quebrou/.test(a)), p.avisos.join(' | '));
});

/* ---------- toque duplo: o segundo não responde a pergunta que acabou de chegar ---------- */
const bate = async (p, s, espera) => { const c = await p.locator(s).boundingBox(), x = c.x + c.width / 2, y = c.y + c.height / 2; await p.pausa(); await p.touchscreen.tap(x, y); await p.waitForTimeout(espera); await p.touchscreen.tap(x, y); };
teste('toque duplo no dia não escolhe também o mês', async ({ abrir }) => {
  const p = await abrir({ movimento: true }); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor Furtado'); await seguir(p); await chega(p, 'Quando Heitor nasceu?'); await p.waitForTimeout(700); // a folha acaba de subir: antes disso, o dedo cai no dia de baixo
  await bate(p, '[data-d="nascDia"][data-v="14"]', 260); await p.waitForTimeout(500); assert.deepEqual((await p.locator('.casas').innerText()).split('\n').filter(Boolean), ['14', 'mês', 'ano']);
  await p.locator('[data-d="nascMes"][data-v="05"]').tap(); await p.waitForTimeout(500); assert.deepEqual((await p.locator('.casas').innerText()).split('\n').filter(Boolean), ['14', 'maio', 'ano'], 'um toque de cada vez continua valendo');
});
teste('toque duplo em quem paga não autoriza as fotos', async ({ abrir }) => {
  const p = await abrir({ movimento: true, rascunho: RASCUNHO({ aprendizes: semCpf() }) }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p); await chega(p, 'Quem cuida dos pagamentos?');
  await bate(p, '[data-v="Responsável principal"]', 420); await chega(p, 'Fotos e vídeos'); await p.waitForTimeout(1200); assert.equal(await p.titulo(), 'Fotos e vídeos'); assert.equal(await p.locator('[data-r="autorizaImagem"][aria-checked="true"]').count(), 0);
});
teste('toque duplo no "Não" da saúde não abre a galeria dos laudos', async ({ abrir }) => {
  const p = await abrir({ movimento: true, rascunho: RASCUNHO({ aprendizes: semCpf() }) }); await seguir(p); for (const [q, x] of [['preocupacao', 'Alguma'], ['diagnostico', 'já teve']]) { await chega(p, x); await escolhe(p, 'f.0.' + q, 'Não'); } await chega(p, 'Apresenta'); await escolhe(p, 'f.0.historico', 'Não'); await chega(p, 'tem laudos');
  let abriu = 0; p.on('filechooser', () => { abriu++; }); const c = await p.locator('[data-solta]').boundingBox(); await p.touchscreen.tap(c.x + c.width / 2, c.y + 20); await p.waitForTimeout(500); assert.equal(abriu, 0); await p.touchscreen.tap(c.x + c.width / 2, c.y + 20); await p.waitForTimeout(300); assert.equal(abriu, 1);
});
teste('toque duplo em "Ainda não tem CPF" segue, sem desmarcar', async ({ abrir }) => {
  const p = await abrir({ movimento: true }); await comecar(p); await t.criancaNoCelular(p, HEITOR, 0, 'cpf'); await bate(p, '[data-x="f.0.semCpf"]', 200); await chega(p, 'Onde Heitor estuda?'); await p.goBack(); await chega(p, 'Qual é o CPF'); await p.waitForTimeout(400); assert.equal(await p.locator('#pagina [data-x="f.0.semCpf"]').getAttribute('aria-checked'), 'true');
});
teste('tocar de novo na data, para corrigir, segura a página', async ({ abrir }) => {
  const p = await abrir({ movimento: true }); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor Furtado'); await seguir(p); await chega(p, 'Quando Heitor nasceu?'); await t.nasceu(p, ['14', '06', '2016']);
  await p.locator('[data-casa="nascMes"]').dispatchEvent('click'); await p.waitForTimeout(1300); // já: a página anda sozinha em menos de um segundo
  assert.equal(await p.titulo(), 'Quando Heitor nasceu?'); await p.locator('[data-d="nascMes"][data-v="05"]').tap(); await chega(p, 'Onde Heitor nasceu?'); assert.equal((await guardados(p)).aprendizes[0].nascMes, '05');
});

/* ---------- ir e voltar ---------- */
teste('a conferência do celular mostra a resposta das fotos, e dá para mudar', async ({ abrir }) => {
  const p = await abrir(); await t.noCelular(p, UM); const linha = p.locator('.familia > div', { hasText: 'Fotos e vídeos' }); assert.match(await linha.innerText(), /Vocês autorizam/); await p.toca('[data-pergunta="c.fotos"]'); await chega(p, 'Fotos e vídeos'); await escolhe(p, 'autorizaImagem', 'Não autorizo'); await chega(p, 'Tudo certo?');
  assert.match(await linha.innerText(), /Vocês não autorizam/); await t.envia(p); await t.fim(p); assert.equal(p.envios[0].autorizaImagem, 'Não autorizo'); assert.equal(await p.locator('.fim .rostos i').count(), 2);
});
teste('depois de retomar o rascunho, "Mudar" passa por todas as perguntas da pessoa', async ({ abrir }) => {
  const p = await abrir({ rascunho: RASCUNHO({ aprendizes: semCpf() }) }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p);
  await chega(p, 'Quem cuida dos pagamentos?'); await escolhe(p, 'finQuem', 'Responsável principal'); await chega(p, 'Fotos e vídeos'); await escolhe(p, 'autorizaImagem', 'Não autorizo'); await chega(p, 'Tudo certo?');
  await p.toca('.familia [data-vai="f0"]'); await chega(p, 'Como se chama'); await seguir(p); await chega(p, 'Quando Heitor nasceu?'); await seguir(p); await chega(p, 'Onde Heitor nasceu?');
});
teste('depois de tirar uma criança na conferência, o Voltar fica na conferência', async ({ abrir }) => {
  const p = await abrir(); await inteiro(p, { ...UM, filhos: [HEITOR, { ...HEITOR, nome: 'Isadora Furtado', cpf: '' }] }); await p.toca('.familia [data-vai="f1"]'); await chega(p, 'E a próxima criança'); await p.toca('[data-sai="1"]'); await p.toca('[data-tirar="sim"]'); await chega(p, 'Tudo certo?');
  await p.goBack(); await p.waitForTimeout(150); assert.equal(await p.titulo(), 'Tudo certo?');
});
teste('mais um filho, uma olhada no irmão e de volta: a criança nova continua lá', async ({ abrir }) => {
  const p = await abrir(); await inteiro(p); await p.toca('[data-mais]'); await chega(p, 'E a próxima criança'); await p.toca('.gente [data-vai="f0"]'); await chega(p, 'Como se chama a criança?'); await p.goBack(); await chega(p, 'E a próxima criança'); assert.equal((await guardados(p)).aprendizes.length, 2);
  await p.goBack(); await chega(p, 'Tudo certo?'); assert.equal((await guardados(p)).aprendizes.length, 1);
});
teste('o Voltar do celular vai à pergunta anterior e não perde a resposta', async ({ abrir }) => {
  const p = await abrir(); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor Furtado'); await seguir(p); await chega(p, 'Quando Heitor nasceu?');
  await p.goBack(); await chega(p, 'Como se chama a criança?'); assert.equal(await p.valor('f.0.nome'), 'Heitor Furtado'); await p.goBack(); await chega(p, 'Quantos filhos'); await p.goForward(); await chega(p, 'Como se chama a criança?');
  await p.toca('[data-volta]'); await chega(p, 'Quantos filhos');
});
teste('de volta a uma pergunta que anda sozinha, já respondida, há o Continuar', async ({ abrir }) => {
  const p = await abrir(), ambar = () => p.locator('#pagina .ambar:visible').count(); assert.equal(await ambar(), 0); await comecar(p); await t.criancaNoCelular(p, HEITOR, 0, 'cpf');
  await p.toca('[data-volta]'); await chega(p, 'Onde Heitor nasceu?'); assert.equal(await p.locator('[data-v="Brasília/DF"]').getAttribute('aria-checked'), 'true'); assert.equal(await p.valor('f.0.naturalidade'), '', 'a cidade do botão não se repete no campo');
  await p.toca('[data-volta]'); await chega(p, 'Quando Heitor nasceu?'); assert.equal(await ambar(), 1); await seguir(p); await chega(p, 'Onde Heitor nasceu?');
  while (!(await p.titulo()).includes('Quantos filhos')) await p.goBack(); assert.equal(await ambar(), 1); await seguir(p); await chega(p, 'Como se chama');
});
teste('depois de recarregar, o Voltar do celular continua guardando o rascunho', async ({ abrir }) => {
  const p = await abrir(); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor Furtado'); await seguir(p); await chega(p, 'Quando Heitor nasceu?'); await guardados(p); await p.reload(); await chega(p, 'Continuar de onde pararam?');
  await p.goBack(); await chega(p, 'Como se chama a criança?'); await escreve(p, 'f.0.nome', 'Heitor Prado'); assert.equal((await guardados(p)).aprendizes[0].nome, 'Heitor Prado');
});
teste('ao abrir, o cursor fica solto; no fim, o leitor de tela lê a confirmação', async ({ abrir }) => {
  const p = await abrir(); assert.equal(await p.ondeEsta(), 'BODY'); await inteiro(p); await seguir(p); await t.fim(p); assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Cadastro recebido!');
});
teste('duas batidas no Continuar valem uma', async ({ abrir }) => {
  const p = await abrir(); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor Furtado'); await seguir(p); await chega(p, 'Quando Heitor nasceu?'); await p.goBack(); await chega(p, 'Como se chama'); await p.waitForTimeout(400);
  await p.evaluate(() => { const f = document.querySelector('#pagina'), bate = () => f.dispatchEvent(new Event('submit', { cancelable: true })); bate(); bate(); }); await p.waitForTimeout(80); assert.equal(await p.titulo(), 'Quando Heitor nasceu?'); assert.deepEqual(await p.erro(), []);
});
teste('escolher menos filhos pergunta antes de tirar quem já tem resposta', async ({ abrir }) => {
  const p = await abrir(); await comecar(p, 2); await t.criancaNoCelular(p, HEITOR, 0); await chega(p, 'E a próxima criança'); await escreve(p, 'f.1.nome', 'Isadora Furtado'); await seguir(p); await chega(p, 'Quando Isadora nasceu?');
  await p.toca('.gente [data-vai="f0"]'); await chega(p, 'Como se chama'); await p.toca('[data-volta]'); await p.toca('[data-volta]'); await p.toca('[data-volta]').catch(() => {});
  while (!(await p.titulo()).includes('Quantos filhos')) await p.goBack();
  await p.toca('.bola[data-v="1"]'); assert.equal(await p.locator('.tirar p').innerText(), 'Tirar Isadora do cadastro?'); await p.toca('[data-tirar="nao"]'); assert.equal(await p.locator('.bola[aria-checked="true"]').innerText(), '2'); assert.equal((await guardados(p)).aprendizes.length, 2);
  await p.toca('.bola[data-v="1"]'); await p.toca('[data-tirar="sim"]'); await chega(p, 'Como se chama'); assert.equal((await guardados(p)).aprendizes.length, 1); assert.equal(await p.valor('f.0.nome'), 'Heitor Furtado');
});
teste('a criança a mais, ainda sem nome, sai com um toque', async ({ abrir }) => {
  const p = await abrir(); await comecar(p, 2); await t.criancaNoCelular(p, HEITOR, 0); await chega(p, 'E a próxima criança'); await p.toca('[data-sai="1"]'); await chega(p, 'E você, como se chama?'); assert.equal((await guardados(p)).aprendizes.length, 1);
});
teste('na conferência, "Mudar" vai à pessoa e volta para lá', async ({ abrir }) => {
  const p = await abrir({ tela: 'computador' }); await inteiro(p, DOIS); await p.toca('.familia [data-vai="f1"]'); await chega(p, 'Quem vem?'); assert.equal(await p.valor('f.1.nome'), 'Heitor Furtado'); await escreve(p, 'f.1.escola', 'Escola Nova'); await seguir(p); await chega(p, 'O que devemos saber'); await seguir(p); await chega(p, 'Tudo certo?');
  await seguir(p); await t.fim(p); assert.equal(p.envios[0].aprendizes[1].escola, 'Escola Nova'); assert.equal(p.envios[0].aprendizes[0].arquivos.length, 2);
});
teste('mudando uma pessoa e depois outra, volta para a conferência', async ({ abrir }) => {
  const p = await abrir({ tela: 'computador' }); await inteiro(p); await p.toca('.familia [data-vai="f0"]'); await chega(p, 'Quem vem?'); await p.toca('.gente [data-vai="r"]'); await chega(p, 'Com quem falamos?'); await escreve(p, 'respNome', 'Renata Prado');
  await seguir(p); await chega(p, 'Os dados de Renata'); await seguir(p); await chega(p, 'Tudo certo?'); await seguir(p); await t.fim(p); assert.equal(p.envios[0].respNome, 'Renata Prado');
});
teste('na conferência, tirar uma criança pergunta antes', async ({ abrir }) => {
  const p = await abrir(); await inteiro(p, { ...UM, filhos: [HEITOR, { ...HEITOR, nome: 'Isadora Furtado', cpf: '' }] }); await p.toca('.familia [data-vai="f0"]'); await chega(p, 'Como se chama'); await p.toca('[data-sai="0"]'); assert.equal(await p.locator('.tirar p').innerText(), 'Tirar Heitor do cadastro?');
  await p.toca('[data-tirar="sim"]'); await chega(p, 'Tudo certo?'); await seguir(p); await t.fim(p); assert.deepEqual(p.envios[0].aprendizes.map((a) => a.nome), ['Isadora Furtado']);
});
teste('na conferência, cadastrar mais um filho, e desistir com o Voltar', async ({ abrir }) => {
  const p = await abrir(); await inteiro(p); await p.toca('[data-mais]'); await chega(p, 'E a próxima criança'); await p.goBack(); await chega(p, 'Tudo certo?'); assert.equal(await p.locator('.familia [data-vai]').count(), 2);
  await p.toca('[data-mais]'); await chega(p, 'E a próxima criança'); await t.criancaNoCelular(p, { ...HEITOR, nome: 'Isadora Furtado', cpf: '' }, 1); await chega(p, 'Tudo certo?'); await seguir(p); await t.fim(p); assert.equal(p.envios[0].aprendizes.length, 2);
});
teste('girar o tablet mantém as respostas', async ({ abrir }) => {
  const p = await abrir({ tamanho: { width: 820, height: 1180 } }); await comecar(p); await escreve(p, 'f.0.nome', 'Heitor Furtado'); await seguir(p); await chega(p, 'Quando Heitor nasceu?');
  await p.setViewportSize({ width: 1180, height: 820 }); await chega(p, 'Quem vem?'); assert.equal(await p.valor('f.0.nome'), 'Heitor Furtado'); await p.setViewportSize({ width: 820, height: 1180 }); await chega(p, 'Como se chama a criança?');
});

/* ---------- teclado e leitor de tela ---------- */
teste('o "próximo" do teclado do celular anda entre os campos e, no último, continua', async ({ abrir }) => {
  const p = await ateOContato(abrir); await escreve(p, 'respTelefone', '61981234567'); await p.keyboard.press('Enter'); assert.equal(await p.ondeEsta(), 'respEmail'); assert.deepEqual(await p.erro(), []); await escreve(p, 'respEmail', 'renata@exemplo.com'); await p.pausa(); await p.keyboard.press('Enter'); await chega(p, 'E os seus documentos?');
});
teste('no computador, a primeira página inteira só com o teclado', async ({ abrir }) => {
  const p = await abrir({ tela: 'computador' }), k = p.keyboard; await k.press('Tab'); for (let i = 0; i < 12 && (await p.ondeEsta()) !== '1'; i++) await k.press('Tab'); await k.press('Enter'); await chega(p, 'Quem vem?');
  assert.equal(await p.ondeEsta(), 'f.0.nome'); await k.type('Heitor Furtado'); await k.press('Enter'); await k.type('14052016'); await k.press('Enter'); await k.type('Brasília/DF'); await k.press('Enter'); await k.type('52998224725'); await k.press('Enter'); await k.type('Escola Modelo'); await k.press('Enter');
  await k.press('ArrowRight'); assert.equal(await p.locator('[data-r="f.0.turno"][aria-checked="true"]').innerText(), 'Tarde'); for (let i = 0; i < 3 && !(await p.locator('[data-r="f.0.serie"][aria-checked="true"]').count()); i++) { await k.press('Tab'); await k.press('ArrowRight'); }
  await seguir(p); await chega(p, 'O que devemos saber sobre Heitor?');
});
teste('todo campo e botão tem nome para o leitor de tela', async ({ abrir }) => {
  for (const tela of ['celular', 'computador']) {
    const p = await abrir({ tela }); const semNome = []; const olha = async () => semNome.push(...await p.evaluate(() => [...document.querySelectorAll('#casa input:not([tabindex="-1"]),#casa textarea,#casa select,#casa button,#casa a')].filter((e) => e.offsetParent && !(e.getAttribute('aria-label') || e.innerText || (e.labels && [...e.labels].map((l) => l.innerText).join('')) || '').trim()).map((e) => e.outerHTML.slice(0, 90))));
    const titulo = p.titulo; p.titulo = async () => { await olha(); return titulo(); }; await inteiro(p, DOIS); await olha(); assert.deepEqual(semNome, []);
  }
});

teste('o leitor de tela diz de quem é o nome', async ({ abrir }) => {
  const p = await abrir({ rascunho: RASCUNHO({ aprendizes: semCpf(), familia: { qtdAprendizes: '1' } }) }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E você'); assert.equal(await p.getByRole('textbox', { name: 'O seu nome completo' }).count(), 1);
  const outra = await abrir(); await comecar(outra); assert.equal(await outra.getByRole('textbox', { name: 'Nome completo da criança' }).count(), 1);
});
teste('a capa escreve o parentesco com os espaços e sem quebrar a palavra', async ({ abrir }) => {
  for (const [tamanho, tela] of [[{ width: 320, height: 568 }, 'celular'], [{ width: 390, height: 664 }, 'celular'], [undefined, 'computador']]) for (const familia of [{ respParentesco: 'Avó ou avô' }, { respParentesco: 'Outro', respParentescoOutro: 'Responsável legal' }]) {
    const p = await abrir({ tela, tamanho, rascunho: RASCUNHO({ aprendizes: semCpf(), familia: { qtdAprendizes: '1', respNome: 'Vera Furtado', ...familia } }) }); await seguir(p);
    if (p.cel) { await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'Como falamos'); } else { await chega(p, 'O que devemos saber'); for (const q of ['preocupacao', 'diagnostico', 'historico']) await escolhe(p, `f.0.${q}`, 'Não'); await seguir(p); await p.waitForTimeout(300); }
    const letras = await p.evaluate(() => [...document.querySelector('.fn b').textContent].map((c, i, todas) => { const r = document.createRange(), anda = document.createTreeWalker(document.querySelector('.fn b'), NodeFilter.SHOW_TEXT); let k = i; while (anda.nextNode()) { if (k < anda.currentNode.length) { r.setStart(anda.currentNode, k); r.setEnd(anda.currentNode, k + 1); break; } k -= anda.currentNode.length; } const q = r.getBoundingClientRect(); return { c, x: q.left, fim: q.right, y: q.top }; }));
    assert.equal(letras.map((l) => l.c).join(''), (familia.respParentescoOutro || familia.respParentesco).toLowerCase());
    letras.forEach((l, i) => { const antes = letras[i - 1], seguinte = letras[i + 1]; if (l.c === ' ') assert.ok(Math.abs(seguinte.y - antes.y) > 5 || seguinte.x - antes.fim > 4, `${tela}: "${antes.c}" e "${seguinte.c}" grudados`); else if (antes && antes.c !== ' ') assert.ok(Math.abs(l.y - antes.y) < 5, `${tela} ${tamanho && tamanho.width}: a palavra quebrou em "${antes.c}${l.c}"`); });
  }
});
const cor = async (p, x, y) => { const png = await p.screenshot({ clip: { x, y, width: 1, height: 1 }, scale: 'css' }), dados = []; for (let i = 8; i < png.length;) { const n = png.readUInt32BE(i); if (png.toString('latin1', i + 4, i + 8) === 'IDAT') dados.push(png.subarray(i + 8, i + 8 + n)); i += n + 12; } return [...zlib.inflateSync(Buffer.concat(dados)).subarray(1, 4)].join(); };
const NA_TELA = () => { const b = document.querySelector('.ambar').getBoundingClientRect(), c = document.activeElement.getBoundingClientRect(); return { rolou: Math.round(pageYOffset), campo: [Math.round(c.top), Math.round(c.bottom)], botao: Math.round(b.bottom) }; };
teste('com o teclado do iPhone aberto, o campo e o Continuar ficam na parte que sobra', async ({ abrir }) => {
  for (const [width, height, sobra] of [[390, 699, 389], [375, 553, 293], [430, 745, 437]]) {
    const p = await abrir({ teclado: true, movimento: true, tamanho: { width, height } }); await comecar(p); await p.evaluate((h) => window.sobra(h, 250), sobra); await p.waitForTimeout(500); // o Safari já rolou por conta própria
    const r = await p.evaluate(NA_TELA); assert.ok(r.campo[0] > 60 && r.botao <= sobra + 1, `${width}x${height}: ${JSON.stringify(r)}`);
    await p.evaluate((h) => window.sobra(h), sobra); await p.waitForTimeout(200); assert.deepEqual(await p.evaluate(NA_TELA), r, 'um segundo aviso do teclado não mexe na página');
    const abaixo = await cor(p, 8, sobra + 30); assert.equal(abaixo, '255,255,255', `${width}x${height}: a folha branca continua por trás da barra do teclado; está ${abaixo}`);
    await p.evaluate((h) => window.sobra(h), height); await p.waitForTimeout(60); assert.equal(await p.evaluate(() => document.querySelector('#casa').offsetHeight), height);
  }
  const p = await abrir({ teclado: true }); await comecar(p); await p.evaluate(() => { visualViewport.scale = 2; window.sobra(332, 100); }); assert.equal(await p.evaluate(() => document.querySelector('#casa').style.getPropertyValue('--alt')), '', 'zoom com dois dedos não é teclado');
});
teste('num navegador de 2019, quem rola a página até o fim fica no fim', async ({ abrir }) => {
  // refazer os vãos juntava as três pessoas numa linha só por um instante: a página encolhia, e o Safari antigo voltava a rolagem, com o Continuar fora do alcance
  const r = RASCUNHO({ aprendizes: semCpf() }); Object.assign(r.familia, { respNome: 'João Guilherme Cavalcanti', temSegundo: true, c2Nome: 'Ana Beatriz Cavalcanti', c2Parentesco: 'Mãe', c2Telefone: '(61) 99111-2222' });
  const p = await abrir({ antigo: true, tamanho: { width: 375, height: 553 }, rascunho: r }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p); await chega(p, 'Quem cuida');
  await escolhe(p, 'finQuem', 'Segundo contato'); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 1e5)); await p.waitForTimeout(500);
  const m = await p.evaluate(() => [Math.round(window.pageYOffset), document.documentElement.scrollHeight - innerHeight]); assert.ok(m[1] > 150 && Math.abs(m[0] - m[1]) <= 1, `a rolagem parou em ${m[0]} de ${m[1]}`);
});
teste('com o teclado aberto, quem arrasta a página não é puxado de volta ao campo', async ({ abrir }) => {
  // no iPhone, a barra do Safari muda de altura enquanto a página rola, e cada mudança parecia o teclado se abrindo (iPhone 16 virtual, 30/12/2026)
  const p = await abrir({ teclado: true, tamanho: { width: 393, height: 659 }, rascunho: RASCUNHO({ aprendizes: semCpf() }) }), y = () => p.evaluate(() => Math.round(pageYOffset)); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p); await chega(p, 'Quem cuida');
  await escolhe(p, 'finQuem', 'Outra pessoa'); await p.locator('[data-k="finNome"]').focus(); await p.evaluate(() => window.sobra(436)); await p.waitForTimeout(250); const campo = await y();
  const arrasta = (ate) => p.evaluate((v) => { const e = document.querySelector('#folha'); ['touchstart', 'touchmove', 'touchend'].forEach((n) => { e.dispatchEvent(new Event(n, { bubbles: true })); if (n === 'touchmove') scrollTo(0, v); }); }, ate);
  await arrasta(campo + 180); const foi = await y(); assert.ok(foi > campo + 100, `a página não rolou: ${foi}`); await p.waitForTimeout(200);
  for (const h of [407, 436]) { await p.evaluate((v) => window.sobra(v), h); await p.waitForTimeout(200); } assert.equal(await y(), foi, 'puxou de volta');
  await p.locator('[data-k="finEmail"]').focus(); await p.waitForTimeout(300); const r = await p.evaluate(NA_TELA); assert.ok(r.campo[0] >= 0 && r.botao <= 437, 'num campo novo, a página volta a mostrar o campo e o Continuar: ' + JSON.stringify(r));
  await arrasta(0); await p.evaluate(() => window.sobra(659)); await p.evaluate(() => window.sobra(436)); await p.waitForTimeout(250); const s = await p.evaluate(NA_TELA); assert.ok(s.campo[0] >= 0 && s.botao <= 437, 'o teclado fechou e abriu: a página mostra o campo: ' + JSON.stringify(s));
});
teste('com o teclado aberto, a letra da capa muda de tamanho de uma vez, e a primeira pergunta não rola', async ({ abrir }) => {
  // no iOS 18, a capa medida no meio da mudança saía com o dobro da altura: a página achava que o alto cortava o nome e se rolava 139 px (iPhone 16 virtual, 30/12/2026)
  const p = await abrir({ teclado: true, movimento: true, tamanho: { width: 393, height: 659 } }), demora = () => p.evaluate(() => ['.ft', '.fs', '.fn', '.fn small', '.ff'].map((s) => getComputedStyle(document.querySelector('#ficha ' + s)).transitionDuration.split(',').every((x) => parseFloat(x) === 0)));
  await comecar(p); assert.deepEqual(await demora(), [false, false, false, false, false], 'sem o teclado, a letra muda aos poucos');
  await p.evaluate(() => { window.foi = []; const f = window.scrollTo; window.scrollTo = (a, b) => { window.foi.push(Math.round(b)); f.call(window, a, b); }; });
  await p.locator('[data-k="f.0.nome"]').focus(); await p.evaluate(() => window.sobra(435.65625)); assert.deepEqual(await demora(), [true, true, true, true, true]);
  await p.waitForTimeout(700); assert.ok((await p.evaluate(() => window.foi)).every((v) => v === 0), 'a página se rolou'); assert.ok(await p.evaluate(() => document.querySelector('.ft').getBoundingClientRect().top) > 0, 'a linha do nome aparece inteira');
  await p.evaluate(() => window.sobra(659)); assert.deepEqual(await demora(), [false, false, false, false, false], 'com o teclado fechado, volta a mudar aos poucos');
});
teste('com o teclado do iPhone aberto numa pergunta comprida, vai até o campo', async ({ abrir }) => {
  const p = await abrir({ teclado: true, tamanho: { width: 390, height: 664 }, rascunho: RASCUNHO({ aprendizes: semCpf() }) }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await escreve(p, 'respCpf', UM.resp.cpf); await escreve(p, 'respRg', UM.resp.rg); await seguir(p); await chega(p, 'Quem cuida');
  await escolhe(p, 'finQuem', 'Outra pessoa'); await p.locator('[data-k="finEmail"]').focus(); await p.evaluate(() => window.sobra(374, 0)); await p.waitForTimeout(200); const r = await p.evaluate(NA_TELA); assert.ok(r.rolou > 100 && r.campo[0] > 60 && r.botao <= 375, JSON.stringify(r));
});
teste('no iPhone de 2025 em diante, o que rolou com o teclado aberto não aparece por trás do relógio', async ({ abrir }) => {
  // nele, a página continua por trás do relógio: os 60 px acima da parte visível são cobertos com uma cor só
  const p = await abrir({ teclado: true, tamanho: { width: 390, height: 699 }, rascunho: RASCUNHO({ aprendizes: semCpf() }) }); await seguir(p); await t.saudeNoCelular(p, HEITOR, 0); await chega(p, 'E os seus documentos?'); await p.locator('[data-k="respCpf"]').focus();
  const cobre = () => p.evaluate(() => { const c = getComputedStyle(document.querySelector('#casa'), '::after'); return c.content === 'none' ? null : { ate: parseFloat(c.top) + parseFloat(c.height), alto: parseFloat(c.height), cor: c.backgroundColor }; });
  await p.evaluate(() => window.sobra(372)); await p.waitForTimeout(200); const y = await p.evaluate(() => pageYOffset); assert.ok(y > 0, 'precisa rolar'); let c = await cobre(); assert.equal(c.ate, y); assert.ok(c.alto >= 62); assert.equal(c.cor, 'rgb(6, 45, 86)', 'na altura da capa, azul');
  await p.evaluate(() => window.sobra(290)); await p.waitForTimeout(200); c = await cobre(); assert.equal(c.ate, await p.evaluate(() => pageYOffset)); assert.equal(c.cor, 'rgb(255, 255, 255)', 'na altura da folha, branco');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300); assert.ok((await cobre()).ate > 0, 'se foi o navegador que rolou sozinho, a página volta ao lugar');
  await p.evaluate(() => { dispatchEvent(new Event('touchmove')); scrollTo(0, 0); }); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => pageYOffset), 0, 'quando é a pessoa que rola, a página é dela'); assert.equal(await cobre(), null);
  await p.locator('[data-k="respRg"]').focus(); await p.waitForTimeout(200); assert.ok(await cobre(), 'num campo novo, a página volta a mandar'); await p.evaluate(() => window.sobra(699)); await p.waitForTimeout(200); assert.equal(await cobre(), null, 'com o teclado fechado, nada fica coberto');
});
teste('no Android, o teclado que troca de letras para números não deixa a página rolada', async ({ abrir }) => {
  // o aviso do espaço visível chega antes de a janela mudar de tamanho, e não se repete
  const p = await abrir({ teclado: true, tamanho: { width: 360, height: 675 } }), avisa = (h) => p.evaluate((x) => { visualViewport.height = x; visualViewport.dispatchEvent(new Event('resize')); }, h);
  await comecar(p); await t.criancaNoCelular(p, UM.filhos[0], 0, 'cpf'); await p.locator('[data-k="f.0.cpf"]').focus();
  await avisa(400); await p.setViewportSize({ width: 360, height: 400 }); await p.waitForTimeout(500); assert.ok(await p.evaluate(() => pageYOffset) > 5, 'com as letras, a página rola');
  await avisa(444); await p.setViewportSize({ width: 360, height: 444 }); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => pageYOffset), 0); assert.ok(await p.evaluate(() => document.querySelector('.ft').getBoundingClientRect().top) > 0, 'o nome aparece inteiro');
});

/* ---------- a página em si ---------- */
teste('a espiral acende aos poucos, sem o recurso que derruba o Chrome 133', async ({ abrir }) => {
  // animar uma variável registrada com @property fechava a aba no meio do cadastro (Android 16 virtual, 30/12/2026)
  assert.ok(!/@property|registerProperty/.test(fs.readFileSync(path.join(t.RAIZ, 'index.html'), 'utf8').replace(/\/\/.*/g, '')));
  const p = await abrir({ movimento: true, tamanho: { width: 390, height: 844 } }), luz = () => p.evaluate(() => +document.querySelector('#espiral').style.getPropertyValue('--luz')), chegou = (de, ate) => p.waitForFunction(([a, b]) => { const v = +document.querySelector('#espiral').style.getPropertyValue('--luz'); return v >= a && v <= b; }, [de, ate], { timeout: 12000 }); // o Safari daqui demora a pintar os primeiros quadros
  const cedo = await luz(); assert.ok(cedo < 0.95, `ao abrir, já estava em ${cedo}`); await chegou(1, 1);
  await p.evaluate(() => { const e = document.querySelector('#espiral'); window.__luz = []; new MutationObserver(() => window.__luz.push(+e.style.getPropertyValue('--luz'))).observe(e, { attributes: true, attributeFilter: ['style'] }); });
  await comecar(p); await chegou(0.09, 0.3); await p.waitForTimeout(1200); const fica = await luz(), passou = await p.evaluate(() => window.__luz); assert.ok(fica > 0.09 && fica < 0.3, `ficou em ${fica}`); assert.ok(passou.some((v) => v < 0.95 && v > fica + 0.02), `foi de 1 a ${fica} de uma vez: ${passou}`);
  const calma = await abrir(); assert.equal(await calma.evaluate(() => +document.querySelector('#espiral').style.getPropertyValue('--luz')), 1, 'com menos movimento, chega de uma vez');
});
teste('sem JavaScript, mostra o WhatsApp da Índigo', async ({ abrir }) => { const p = await abrir({ semJs: true }); assert.match(await p.locator('.reserva').innerText(), /\(61\) 99603-8293/); assert.ok(await p.locator('.reserva a').isVisible()); });
teste('os textos não têm travessão nem "cobrança", e o código abre em celular antigo', async () => {
  const s = fs.readFileSync(path.join(t.RAIZ, 'index.html'), 'utf8'); assert.doesNotMatch(s, /[\u2013\u2014]/, 'travessão'); assert.doesNotMatch(s, /cobran[çc]a/i); assert.doesNotMatch(s, /fonts\.googleapis|fonts\.gstatic/);
  const js = s.slice(s.lastIndexOf('<script>')); for (const r of [/\w\?\.\w/, /\?\?/, /\.at\(/, /\.flatMap\(/, /\.replaceAll\(/, /findLast/, /fromEntries/, /structuredClone/]) assert.doesNotMatch(js.replace(/^\s*\/[/*].*$/gm, ''), r);
});
teste('o servidor aceita o que a página manda', async ({ abrir }) => {
  const codigo = fs.readFileSync(path.join(path.dirname(t.arquivo('')), 'servidor/Codigo.gs'), 'utf8'), caixa = vm.createContext({ Utilities: { base64Decode: (x) => Buffer.from(x, 'base64') } }); vm.runInContext(codigo, caixa);
  for (const F of Object.values(FAMILIAS)) { const p = await abrir({ tela: 'computador' }); await inteiro(p, F); await seguir(p); await t.fim(p); caixa.d = p.envios[0]; vm.runInContext('var f = validarFamilia_(d); validarAprendizes_(d.aprendizes, [f.respCpf, f.finCpf]);', caixa); }
});

const base = await t.preparar(motor), fila = testes.filter(([nome]) => !filtro || nome.includes(filtro)); let ruins = 0, certos = 0;
async function roda([nome, f]) {
  const paginas = []; const abrir = async (o) => { const p = await base.abrir(o); paginas.push(p); return p; };
  try { await f({ abrir }); for (const p of paginas) { assert.deepEqual(p.erros, [], 'erro no console'); assert.deepEqual(p.fora, [], 'pediu algo fora do servidor e do ViaCEP'); } certos++; console.log('ok    ', nome); }
  catch (e) { ruins++; console.log('FALHOU', nome, '\n       ', String(e.message).split('\n').slice(0, 12).join('\n        ')); if (paginas[0]) await paginas.at(-1).screenshot({ path: `/tmp/falhou-${ruins}.png` }).catch(() => {}); }
  for (const p of paginas) await p.context().close();
}
await Promise.all((motor === 'webkit' ? [1] : [1, 2, 3]).map(async () => { while (fila.length) await roda(fila.shift()); })); // três de cada vez; no WebKit, uma: juntas, ele demora a pintar e os testes acabam antes
await base.fechar(); console.log(`${certos} certos, ${ruins} com falha (${motor})`); process.exit(ruins ? 1 : 0);
