/**
 * CLUBE DE FÉRIAS: ALERGIAS (servidor), na mesma implantação do cadastro das famílias.
 *
 * Desde 29/10/2026 a inscrição no Clube é feita no sistema (sistema.indigorei.com.br/clube e a área da família;
 * planta do sistema, seção 3.5, "Inscrição pelo sistema"): vagas, Pix e confirmação do pagamento ficam lá. Aqui fica
 * só o que é dado de saúde e não entra no sistema: as alergias e restrições alimentares, numa planilha da pasta
 * restrita ("Clube de Férias dezembro 2026 (alergias)").
 *
 * A página manda as alergias com a referência da inscrição. Antes de gravar, este servidor confere no sistema que a
 * inscrição existe, é recente (2 horas) e tem estas crianças (função clube_referencia_recente, com a chave pública do
 * sistema já usada no cadastro). Nenhum outro dado vem para cá, e nada daqui vai para o sistema ou para e-mail. A
 * ficha de saúde para imprimir (14/12/2026) volta só para a tela do administrador, por um bilhete de uso único do
 * sistema, e não é gravada lá.
 * A planilha antiga de inscrições fica como estava, só para consulta.
 *
 * Endereço antigo (cadastro.indigorei.com.br/clube): a página leva para o sistema; quem estiver com a página antiga
 * aberta recebe o recado com o endereço novo.
 */

const CLUBE = {
  PLANILHA_ALERGIAS: 'Clube de Férias dezembro 2026 (alergias)',
  ENDERECO: 'https://sistema.indigorei.com.br/clube',
  ALERGIAS_POR_HORA: 60,
  MAX_CRIANCAS: 8,
  FICHAS_POR_HORA: 30
};

const COL_CLUBE_ALERGIAS = [
  ['dataHora', 'Data e hora'],
  ['envio', 'Código da inscrição'],
  ['crianca', 'Criança: nome completo'],
  ['nascimento', 'Nascimento'],
  ['alergias', 'Alergias e restrições alimentares'],
  // Programas de férias (Contos e Contas, 13/12/2026): as perguntas de saúde do cadastro das famílias.
  ['diagnostico', 'Diagnóstico'],
  ['diagnosticoQual', 'Diagnóstico: qual'],
  ['laudos', 'Laudos anexados'],
  ['pastaLaudos', 'Pasta dos laudos'],
  // Clube (16/12/2026): "Apresenta alguma necessidade específica?", em texto livre, no lugar do diagnóstico e dos laudos.
  ['necessidade', 'Necessidade específica']
];


/* ------------------------------------------------------------------ */
/* Configuração (rodar uma vez pelo editor)                            */
/* ------------------------------------------------------------------ */

function configurarClube() {
  const props = PropertiesService.getScriptProperties();
  const restrita = pasta_(props.getProperty('PASTA_RESTRITA_ID'));
  if (!restrita) throw new Error('Rode configurar() do cadastro primeiro.');
  let alergias = planilha_(props.getProperty('CLUBE_ALERGIAS_ID'));
  if (!alergias) {
    alergias = SpreadsheetApp.create(CLUBE.PLANILHA_ALERGIAS);
    DriveApp.getFileById(alergias.getId()).moveTo(restrita);
    props.setProperty('CLUBE_ALERGIAS_ID', alergias.getId());
    prepararPlanilha_(alergias, [['Alergias', COL_CLUBE_ALERGIAS]]);
  }
  const resumo = [
    'Clube pronto (só as alergias; a inscrição é no sistema).',
    'Alergias (restrita): ' + alergias.getUrl(),
    props.getProperty('SISTEMA_URL') && props.getProperty('SISTEMA_CHAVE_PUBLICA')
      ? 'Ligação com o sistema: ok.' : 'Falta SISTEMA_URL ou SISTEMA_CHAVE_PUBLICA nas propriedades do script.'
  ].join('\n');
  Logger.log(resumo);
  return resumo;
}


/* ------------------------------------------------------------------ */
/* Endereço antigo                                                     */
/* ------------------------------------------------------------------ */

// GET ?clube=vagas da página antiga: as inscrições mudaram de endereço.
function clubeVagas_() {
  return { ok: false, mudou: true, endereco: CLUBE.ENDERECO, erro: 'As inscrições do Clube agora são em ' + CLUBE.ENDERECO };
}

// POST tipo clube da página antiga: o mesmo recado.
function clubeInscrever_() {
  throw new Error('As inscrições do Clube agora são em ' + CLUBE.ENDERECO + '. Abra o endereço e faça a inscrição por lá.');
}


/* ------------------------------------------------------------------ */
/* Alergias                                                            */
/* ------------------------------------------------------------------ */

// POST { tipo: 'clube_alergias', referencia, criancas: [{ nome, nascimento, alergias, diagnostico?, diagnosticoQual?,
// arquivos?, necessidade? }] }. O Clube manda as alergias e a necessidade específica (texto livre, desde 16/12/2026); os
// programas de férias mandam o diagnóstico (as opções do cadastro) e os laudos, que vão para uma subpasta por criança
// na pasta restrita, como os do cadastro.
function clubeAlergias_(d) {
  const referencia = String((d && d.referencia) || '');
  if (!/^C\d{6}-\d{4}-[A-Z0-9]{3}$/.test(referencia)) throw new Error('Referência da inscrição inválida.');
  const lista = Array.isArray(d.criancas) ? d.criancas : [];
  if (!lista.length || lista.length > CLUBE.MAX_CRIANCAS) throw new Error('Envio inválido.');
  const falta = [];
  let totalBytes = 0;
  const criancas = lista.map(function (c) {
    const x = c || {};
    const diagnostico = OPCOES.diagnostico.indexOf(txt_(x.diagnostico, 20)) >= 0 ? txt_(x.diagnostico, 20) : '';
    const lidos = lerArquivos_(x.arquivos, falta);
    totalBytes += lidos.bytes;
    return {
      nome: txt_(x.nome, 150), nascimento: txt_(x.nascimento, 10), alergias: txt_(x.alergias, 500),
      diagnostico: diagnostico, diagnosticoQual: diagnostico && diagnostico !== 'Não' ? txt_(x.diagnosticoQual, 500) : '',
      arquivos: lidos.arquivos, necessidade: txt_(x.necessidade, 500)
    };
  }).filter(function (c) { return c.nome && (c.alergias || c.diagnostico || c.arquivos.length || c.necessidade); });
  if (totalBytes > CONFIG.MAX_MB_TOTAL * 1048576) falta.push('anexos de até ' + CONFIG.MAX_MB_TOTAL + ' MB somados');
  if (falta.length) throw new Error('Confira os anexos: ' + falta.join(', ') + '.');
  if (!criancas.length) return { ok: true };
  // O limite conta depois de conferir o formato (envio malformado não gasta a cota das famílias) e antes de perguntar
  // ao sistema (revisão de 29/10/2026).
  if (!dentroDoLimite_('clube-alergias', CLUBE.ALERGIAS_POR_HORA, 3600)) {
    throw new Error('Recebemos muitos envios agora. Mande as alergias pelo WhatsApp da Índigo.');
  }
  if (!inscricaoNoSistema_(referencia, criancas.map(function (c) { return c.nome; }))) {
    throw new Error('Não encontramos a inscrição. Mande as alergias pelo WhatsApp da Índigo.');
  }

  const props = PropertiesService.getScriptProperties();
  const planilha = planilha_(props.getProperty('CLUBE_ALERGIAS_ID'));
  if (!planilha) throw new Error('A planilha das alergias não está pronta. Mande pelo WhatsApp da Índigo.');
  const comLaudo = criancas.some(function (c) { return c.arquivos.length; });
  const restrita = comLaudo ? pasta_(props.getProperty('PASTA_RESTRITA_ID')) : null;
  if (comLaudo && !restrita) throw new Error('A pasta dos laudos não está pronta. Mande pelo WhatsApp da Índigo.');
  const aba = planilha.getSheetByName('Alergias');
  const criadas = [];
  const trava = LockService.getScriptLock();
  trava.waitLock(30000);
  try {
    // Reenvio da mesma inscrição (a página tenta duas vezes): a mesma criança não entra em dobro, nem os laudos dela.
    const ja = aba.getLastRow() >= 2
      ? aba.getRange(2, 1, aba.getLastRow() - 1, COL_CLUBE_ALERGIAS.length).getDisplayValues()
          .map(function (r) { return r[1] + '|' + r[2]; })
      : [];
    const agora = new Date();
    const novas = criancas.filter(function (c) { return ja.indexOf(referencia + '|' + c.nome) < 0; });
    if (novas.length) {
      novas.forEach(function (c) {
        c.laudos = '';
        c.pastaLaudos = '';
        if (!c.arquivos.length) return;
        const sub = restrita.createFolder(nomeArquivo_(c.nome) + ' (' + referencia + ')');
        criadas.push(sub);
        c.pastaLaudos = sub.getUrl();
        c.laudos = c.arquivos.map(function (arq, i) {
          return sub.createFile(Utilities.newBlob(arq.bytes, arq.tipo, nomeArquivo_(arq.nome) || ('laudo-' + (i + 1)))).getUrl();
        }).join('\n');
      });
      // A planilha nasceu com as 5 primeiras colunas: os títulos das novas entram aqui, sem mexer nas linhas.
      aba.getRange(1, 1, 1, COL_CLUBE_ALERGIAS.length)
        .setValues([COL_CLUBE_ALERGIAS.map(function (c) { return c[1]; })]).setFontWeight('bold');
      gravar_(aba, COL_CLUBE_ALERGIAS, novas.map(function (c) {
        return {
          dataHora: agora, envio: referencia, crianca: c.nome, nascimento: c.nascimento, alergias: c.alergias,
          diagnostico: c.diagnostico, diagnosticoQual: c.diagnosticoQual, laudos: c.laudos, pastaLaudos: c.pastaLaudos,
          necessidade: c.necessidade
        };
      }));
    }
  } catch (err) {
    // Nenhum laudo fica guardado sem a linha da planilha que aponta para ele.
    criadas.forEach(function (sub) {
      try { sub.setTrashed(true); } catch (e) {
        registrarDiagnostico_({ evento: 'laudo do programa não foi para a lixeira', tipo: 'servidor',
          detalhe: 'Remover à mão a pasta ' + sub.getId() + ' da pasta restrita.' });
      }
    });
    throw err;
  } finally {
    trava.releaseLock();
  }
  return { ok: true };
}

// A inscrição existe no sistema, é recente e tem estas crianças (clube_referencia_recente). Sem a ligação configurada
// ou com o sistema fora do ar: falso, e a página pede para mandar pelo WhatsApp.
function inscricaoNoSistema_(referencia, nomes) {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('SISTEMA_URL');
  const publica = props.getProperty('SISTEMA_CHAVE_PUBLICA');
  if (!url || !publica) return false;
  try {
    const resposta = UrlFetchApp.fetch(url.replace(/\/+$/, '') + '/rest/v1/rpc/clube_referencia_recente', {
      method: 'post',
      contentType: 'application/json',
      headers: { apikey: publica },
      payload: JSON.stringify({ p_referencia: referencia, p_nomes: nomes }),
      muteHttpExceptions: true
    });
    return resposta.getResponseCode() < 300 && String(resposta.getContentText()).trim() === 'true';
  } catch (err) {
    registrarDiagnostico_({ evento: 'falha ao conferir inscrição do Clube', tipo: 'sistema', detalhe: String(err && err.message || err) });
    return false;
  }
}


/* ------------------------------------------------------------------ */
/* Ficha de saúde para imprimir (14/12/2026)                           */
/* ------------------------------------------------------------------ */

// POST { tipo: 'clube_ficha', bilhete } da tela do Clube no sistema (só o administrador pede o bilhete). O sistema troca
// o bilhete, uma vez e em até 5 minutos, pelas referências das inscrições da turma (clube_ficha_referencias); daqui
// voltam só as linhas da planilha dessas inscrições, sem a pasta dos laudos (só quantos), com a necessidade específica
// do Clube (16/12/2026). Nada é gravado aqui nem lá.
function clubeFicha_(d) {
  const bilhete = String((d && d.bilhete) || '');
  if (!/^[0-9a-f]{48}$/.test(bilhete)) throw new Error('Pedido inválido. Abra a ficha de novo pela tela do Clube.');
  if (!dentroDoLimite_('clube-ficha', CLUBE.FICHAS_POR_HORA, 3600)) {
    throw new Error('Muitas fichas pedidas agora. Tente de novo em alguns minutos.');
  }
  const referencias = referenciasDaFicha_(bilhete);
  if (!referencias) throw new Error('O pedido venceu. Abra a ficha de novo pela tela do Clube.');
  const props = PropertiesService.getScriptProperties();
  const planilha = planilha_(props.getProperty('CLUBE_ALERGIAS_ID'));
  if (!planilha) throw new Error('A planilha das alergias não está pronta.');
  const aba = planilha.getSheetByName('Alergias');
  const desta = {};
  referencias.forEach(function (r) { desta[r] = true; });
  const n = COL_CLUBE_ALERGIAS.length;
  const valores = aba.getLastRow() >= 2 ? aba.getRange(2, 1, aba.getLastRow() - 1, n).getDisplayValues() : [];
  const linhas = valores.filter(function (r) { return desta[r[1]]; }).map(function (r) {
    return {
      referencia: r[1], crianca: r[2], alergias: r[4] || '', diagnostico: r[5] || '', diagnosticoQual: r[6] || '',
      laudos: r[7] ? String(r[7]).split('\n').filter(function (x) { return x.trim(); }).length : 0,
      necessidade: r[9] || ''
    };
  });
  return { ok: true, linhas: linhas };
}

// As referências da turma do bilhete, ou nulo (bilhete usado, vencido ou desconhecido, sistema fora do ar).
function referenciasDaFicha_(bilhete) {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('SISTEMA_URL');
  const publica = props.getProperty('SISTEMA_CHAVE_PUBLICA');
  if (!url || !publica) return null;
  try {
    const resposta = UrlFetchApp.fetch(url.replace(/\/+$/, '') + '/rest/v1/rpc/clube_ficha_referencias', {
      method: 'post',
      contentType: 'application/json',
      headers: { apikey: publica },
      payload: JSON.stringify({ p_bilhete: bilhete }),
      muteHttpExceptions: true
    });
    if (resposta.getResponseCode() >= 300) return null;
    const lista = JSON.parse(resposta.getContentText());
    if (!Array.isArray(lista)) return null;
    return lista.map(function (x) { return String((x && x.referencia) || ''); }).filter(function (r) { return r; });
  } catch (err) {
    registrarDiagnostico_({ evento: 'falha ao pedir a ficha de saúde ao sistema', tipo: 'sistema', detalhe: String(err && err.message || err) });
    return null;
  }
}
