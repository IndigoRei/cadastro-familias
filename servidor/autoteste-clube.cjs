// Autoteste do Clube.gs fora do Google: node servidor/autoteste-clube.cjs
// Simula a planilha, as propriedades e os serviços do Apps Script. Desde 29/10/2026 a inscrição é no sistema: aqui ficam
// as alergias, gravadas na planilha restrita só depois de o sistema confirmar a inscrição.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

function abaFalsa(nome) {
  const linhas = [];
  const aba = {
    nome, linhas,
    getLastRow: () => linhas.length,
    getRange: (l, c, nl, nc) => {
      // Encadeia como o Apps Script: todo método devolve o próprio intervalo.
      const intervalo = new Proxy({}, { get: (_, nomeMetodo) => {
        if (nomeMetodo === 'setValues') return (v) => { v.forEach((r, i) => { linhas[l - 1 + i] = r.map(String); }); return intervalo; };
        if (nomeMetodo === 'getDisplayValues') return () => linhas.slice(l - 1, l - 1 + (nl || 1)).map((r) => r.slice(c - 1, c - 1 + (nc || r.length)));
        return () => intervalo;
      } });
      return intervalo;
    },
    setName: () => aba, setRowHeight: () => {}, setFrozenRows: () => {}, setFrozenColumns: () => {}, setColumnWidths: () => {},
  };
  return aba;
}
function planilhaFalsa() {
  const abas = {};
  const p = {
    getId: () => 'id', getUrl: () => 'url', setSpreadsheetTimeZone: () => {}, setSpreadsheetLocale: () => {},
    getSheets: () => [{ setName: (n) => (abas[n] = abaFalsa(n)) }],
    insertSheet: (n) => (abas[n] = abaFalsa(n)),
    getSheetByName: (n) => abas[n],
  };
  return p;
}

const props = { PASTA_ID: 'p', PASTA_RESTRITA_ID: 'r', SISTEMA_URL: 'https://exemplo.supabase.co/', SISTEMA_CHAVE_PUBLICA: 'chave' };
const chamadas = [];
let respostaDoSistema = 'true';
const planilhas = {};
const pastas = [];
let emails = 0;
const cache = {};
const contexto = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  DriveApp: {
    getFolderById: () => ({
      isTrashed: () => false,
      createFolder: (nome) => {
        const sub = { nome, arquivos: [], lixeira: false, getId: () => nome, getUrl: () => 'pasta:' + nome,
          createFile: (blob) => { sub.arquivos.push(blob); return { getUrl: () => 'arquivo:' + blob.nome }; },
          setTrashed: (v) => { sub.lixeira = v; } };
        pastas.push(sub);
        return sub;
      },
    }),
    getFileById: (id) => ({ isTrashed: () => false, moveTo: () => {} }),
  },
  SpreadsheetApp: {
    create: (nome) => { const p = planilhaFalsa(); p.getId = () => nome; planilhas[nome] = p; return p; },
    openById: (id) => planilhas[id],
    newDataValidation: () => ({ requireValueInList: () => ({ setAllowInvalid: () => ({ build: () => ({}) }) }) }),
  },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, tryLock: () => true, releaseLock: () => {} }) },
  Utilities: {
    formatDate: (d, fuso, f) => {
      const p = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
        .formatToParts(d).reduce((o, x) => ((o[x.type] = x.value), o), {});
      return f.replace('yyyy', p.year).replace('yy', p.year.slice(2)).replace('MM', p.month).replace('dd', p.day)
        .replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
    },
    newBlob: (s, tipo, nome) => ({ tipo, nome, getBytes: () => [...Buffer.from(s, 'utf8')].map((b) => (b > 127 ? b - 256 : b)) }),
    base64Decode: (b) => [...Buffer.from(b, 'base64')],
  },
  MailApp: { sendEmail: () => { emails++; } },
  UrlFetchApp: {
    fetch: (url, o) => {
      chamadas.push({ url, corpo: JSON.parse(o.payload), apikey: o.headers.apikey });
      return { getResponseCode: () => 200, getContentText: () => respostaDoSistema };
    },
  },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
  Logger: { log: () => {} },
  ContentService: {},
  console,
};
vm.createContext(contexto);
for (const arq of ['Codigo.gs', 'Clube.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname, arq), 'utf8'), contexto);
const run = (codigo) => vm.runInContext(codigo, contexto);

// Configuração: só a planilha das alergias, na pasta restrita.
assert.match(run('configurarClube()'), /Ligação com o sistema: ok/);
const linhas = () => planilhas['Clube de Férias dezembro 2026 (alergias)'].getSheetByName('Alergias').linhas;

// Endereço antigo: as vagas e a inscrição mandam para o sistema.
assert.strictEqual(run('clubeVagas_()').endereco, 'https://sistema.indigorei.com.br/clube');
assert.throws(() => run('clubeInscrever_({})'), /agora são em https:\/\/sistema\.indigorei\.com\.br\/clube/);

// Alergias: confere a inscrição no sistema e grava só as crianças com alergia.
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261105-1012-K7Q', criancas: [
  { nome: 'Ana Teste Clube', nascimento: '10/03/2018', alergias: 'amendoim' },
  { nome: 'Beto Teste Clube', nascimento: '01/01/2019', alergias: '' },
] };
assert.deepStrictEqual(JSON.parse(JSON.stringify(run('clubeAlergias_(dados)'))), { ok: true });
assert.strictEqual(chamadas.length, 1);
assert.strictEqual(chamadas[0].url, 'https://exemplo.supabase.co/rest/v1/rpc/clube_referencia_recente');
assert.deepStrictEqual(chamadas[0].corpo, { p_referencia: 'C261105-1012-K7Q', p_nomes: ['Ana Teste Clube'] });
assert.strictEqual(linhas().length, 2); // título e a Ana
assert.deepStrictEqual(Array.from(linhas()[1].slice(1)), ['C261105-1012-K7Q', 'Ana Teste Clube', '10/03/2018', 'amendoim', '', '', '', '', '']);
assert.strictEqual(linhas()[0][8], 'Pasta dos laudos'); // os títulos novos entram na planilha que já existia

// Reenvio igual não entra em dobro.
run('clubeAlergias_(dados)');
assert.strictEqual(linhas().length, 2);

// Sem alergia nenhuma: nada a conferir nem a gravar.
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261105-1013-AAA', criancas: [{ nome: 'Caio Teste', nascimento: '', alergias: ' ' }] };
run('clubeAlergias_(dados)');
assert.strictEqual(chamadas.length, 2);

// O sistema não conhece a inscrição (ou é antiga): recusa, e nada é gravado.
respostaDoSistema = 'false';
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261105-1014-BBB', criancas: [{ nome: 'Dora Teste', nascimento: '', alergias: 'lactose' }] };
assert.throws(() => run('clubeAlergias_(dados)'), /Não encontramos a inscrição/);
assert.strictEqual(linhas().length, 2);

// Referência fora do formato e lista grande demais.
contexto.dados = { tipo: 'clube_alergias', referencia: 'qualquer', criancas: [{ nome: 'X Y', alergias: 'z' }] };
assert.throws(() => run('clubeAlergias_(dados)'), /Referência/);
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261105-1014-BBB', criancas: Array.from({ length: 9 }, () => ({ nome: 'X Y', alergias: 'z' })) };
assert.throws(() => run('clubeAlergias_(dados)'), /Envio inválido/);

// Programa de férias: diagnóstico e laudo, com as opções e os limites do cadastro das famílias.
respostaDoSistema = 'true';
const pdf = Buffer.from('%PDF-1.4 teste').toString('base64');
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261213-0910-LAU', criancas: [
  { nome: 'Eva Teste Programa', nascimento: '02/02/2020', alergias: '', diagnostico: 'Em investigação', diagnosticoQual: 'TDAH',
    arquivos: [{ nome: 'laudo/eva.pdf', tipo: 'application/pdf', base64: pdf }] },
  { nome: 'Fabio Teste Programa', nascimento: '03/03/2021', alergias: '', diagnostico: 'Não', diagnosticoQual: 'ignorado' },
  { nome: 'Gil Teste Programa', nascimento: '04/04/2021', alergias: '', diagnostico: 'Talvez' },
] };
const antes = linhas().length;
run('clubeAlergias_(dados)');
assert.deepStrictEqual(chamadas.at(-1).corpo.p_nomes, ['Eva Teste Programa', 'Fabio Teste Programa']); // a resposta fora das opções não conta
assert.strictEqual(linhas().length, antes + 2);
assert.deepStrictEqual(Array.from(linhas()[antes].slice(2)),
  ['Eva Teste Programa', '02/02/2020', '', 'Em investigação', 'TDAH', 'arquivo:laudo eva.pdf', 'pasta:Eva Teste Programa (C261213-0910-LAU)', '']);
assert.deepStrictEqual(Array.from(linhas()[antes + 1].slice(2)), ['Fabio Teste Programa', '03/03/2021', '', 'Não', '', '', '', '']);
assert.strictEqual(pastas.length, 1);
assert.strictEqual(pastas[0].arquivos[0].tipo, 'application/pdf');
// Reenvio: nem a linha nem o laudo entram em dobro.
run('clubeAlergias_(dados)');
assert.strictEqual(linhas().length, antes + 2);
assert.strictEqual(pastas.length, 1);
// Anexo fora do tipo: recusa antes de gravar.
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261213-0911-LAU', criancas: [
  { nome: 'Hugo Teste Programa', diagnostico: 'Sim', diagnosticoQual: 'TEA', arquivos: [{ nome: 'x.doc', tipo: 'application/msword', base64: pdf }] },
] };
assert.throws(() => run('clubeAlergias_(dados)'), /Confira os anexos: arquivo em PDF, JPG ou PNG/);
assert.strictEqual(pastas.length, 1);
// Falha ao gravar: o laudo criado vai para a lixeira.
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261213-0912-LAU', criancas: [
  { nome: 'Iara Teste Programa', diagnostico: 'Sim', diagnosticoQual: 'dislexia', arquivos: [{ nome: 'i.pdf', tipo: 'application/pdf', base64: pdf }] },
] };
const gravarDeVerdade = contexto.gravar_;
contexto.gravar_ = () => { throw new Error('planilha fora do ar'); };
assert.throws(() => run('clubeAlergias_(dados)'), /planilha fora do ar/);
contexto.gravar_ = gravarDeVerdade;
assert.strictEqual(pastas.at(-1).lixeira, true);

// Clube (16/12/2026): a necessidade específica em texto livre, no lugar do diagnóstico e dos laudos. Só ela já basta
// para a criança ir à planilha; vai na coluna nova, no fim, sem mexer nas outras.
contexto.dados = { tipo: 'clube_alergias', referencia: 'C261216-1640-NEC', criancas: [
  { nome: 'Joana Teste Clube', nascimento: '05/05/2019', alergias: '', necessidade: '  Precisa de ajuda para ir ao banheiro.  ' },
  { nome: 'Lia Teste Clube', nascimento: '06/06/2019', alergias: '', necessidade: '   ' },
] };
const antesDoClube = linhas().length;
run('clubeAlergias_(dados)');
assert.deepStrictEqual(chamadas.at(-1).corpo.p_nomes, ['Joana Teste Clube']);
assert.strictEqual(linhas().length, antesDoClube + 1);
assert.deepStrictEqual(Array.from(linhas()[antesDoClube].slice(2)),
  ['Joana Teste Clube', '05/05/2019', '', '', '', '', '', 'Precisa de ajuda para ir ao banheiro.']);
assert.strictEqual(linhas()[0].at(-1), 'Necessidade específica');

// Cadastro das famílias: o mesmo leitor de anexos (lerArquivos_), sem mudar o que ele aceita.
const aprendiz = { nome: 'Jo Teste Cadastro', nascimento: '05/05/2018', naturalidade: 'Brasília', escola: 'Escola Teste', serie: '2º ano',
  objetivos: 'ler melhor', preocupacao: 'Não', diagnostico: 'Não', historico: 'Não', arquivos: [{ nome: 'a.pdf', tipo: 'application/pdf', base64: pdf }] };
contexto.lista = [aprendiz];
assert.strictEqual(run('validarAprendizes_(lista)')[0].arquivos.length, 1);
contexto.lista = [Object.assign({}, aprendiz, { arquivos: [{ nome: 'a.doc', tipo: 'application/msword', base64: pdf }] })];
assert.throws(() => run('validarAprendizes_(lista)'), /arquivo em PDF, JPG ou PNG/);

// CPF da criança (16/12/2026): o válido vai ao sistema só com os números; "Ainda não tem CPF" vai como semCpf; a página
// antiga, sem o campo, continua passando e manda o aprendiz igual a antes; CPF inválido ou do responsável é recusado.
const semAnexo = Object.assign({}, aprendiz, { arquivos: [] });
const paraOSistema = () => JSON.parse(JSON.stringify(run('dadosParaSistema_({}, validarAprendizes_(lista, ["529.982.247-25", ""]))').aprendizes));
contexto.lista = [Object.assign({}, semAnexo, { cpf: '111.444.777-35', semCpf: false })];
assert.strictEqual(paraOSistema().length, 1);
assert.strictEqual(paraOSistema()[0].cpf, '11144477735');
assert.strictEqual('semCpf' in paraOSistema()[0], false);
contexto.lista = [Object.assign({}, semAnexo, { cpf: '', semCpf: true })];
assert.strictEqual(paraOSistema()[0].semCpf, true);
assert.strictEqual('cpf' in paraOSistema()[0], false);
contexto.lista = [semAnexo];
assert.deepStrictEqual(Object.keys(paraOSistema()[0]), ['nome', 'nascimento', 'naturalidade', 'escola', 'serie', 'turno', 'objetivos']);
contexto.lista = [Object.assign({}, semAnexo, { cpf: '111.444.777-00' })];
assert.throws(() => run('validarAprendizes_(lista, [])'), /CPF válido/);
contexto.lista = [Object.assign({}, semAnexo, { cpf: '52998224725' })];
assert.throws(() => run('validarAprendizes_(lista, ["529.982.247-25"])'), /diferente do CPF do responsável/);
// O envio antigo lido da planilha (enviarHistoricoAoSistema) com "Ainda não tem" volta como semCpf, igual ao envio dele.
assert.strictEqual(JSON.parse(JSON.stringify(run('dadosParaSistema_({}, [{ nome: "Jo", cpf: "Ainda não tem" }])'))).aprendizes[0].semCpf, true);

// Ficha de saúde para imprimir: o bilhete vai ao sistema, que devolve as referências da turma; voltam só as linhas delas.
respostaDoSistema = JSON.stringify([{ referencia: 'C261213-0910-LAU', criancas: ['Eva Teste Programa', 'Fabio Teste Programa'] },
  { referencia: 'C261216-1640-NEC', criancas: ['Joana Teste Clube'] }]);
const bilhete = 'a'.repeat(48);
contexto.dados = { tipo: 'clube_ficha', bilhete };
const ficha = JSON.parse(JSON.stringify(run('clubeFicha_(dados)')));
assert.strictEqual(chamadas.at(-1).url, 'https://exemplo.supabase.co/rest/v1/rpc/clube_ficha_referencias');
assert.deepStrictEqual(chamadas.at(-1).corpo, { p_bilhete: bilhete });
assert.deepStrictEqual(ficha, { ok: true, linhas: [
  { referencia: 'C261213-0910-LAU', crianca: 'Eva Teste Programa', alergias: '', diagnostico: 'Em investigação', diagnosticoQual: 'TDAH', laudos: 1, necessidade: '' },
  { referencia: 'C261213-0910-LAU', crianca: 'Fabio Teste Programa', alergias: '', diagnostico: 'Não', diagnosticoQual: '', laudos: 0, necessidade: '' },
  { referencia: 'C261216-1640-NEC', crianca: 'Joana Teste Clube', alergias: '', diagnostico: '', diagnosticoQual: '', laudos: 0, necessidade: 'Precisa de ajuda para ir ao banheiro.' },
] });
// Bilhete vencido ou usado (o sistema devolve nulo) e bilhete fora do formato: recusa, sem linha nenhuma.
respostaDoSistema = 'null';
assert.throws(() => run('clubeFicha_(dados)'), /O pedido venceu/);
contexto.dados = { tipo: 'clube_ficha', bilhete: 'C261213-0910-LAU' };
assert.throws(() => run('clubeFicha_(dados)'), /Pedido inválido/);

// Nenhum e-mail com dado de saúde.
assert.strictEqual(emails, 0);
console.log('autoteste do Clube: ok');
