// Famílias inventadas, com CPFs de exemplo que passam na conta dos dígitos.
export const FAMILIAS = {
  'um filho, tudo "Não"': {
    filhos: [{ nome: 'Heitor Furtado', nasc: ['14', '05', '2016'], naturalidade: 'Brasília/DF', cpf: '529.982.247-25', escola: 'Escola Modelo', serie: '5º ano (Fundamental)', turno: '', objetivos: 'Queremos que ele leia com mais gosto.', preocupacao: ['Não'], diagnostico: ['Não'], historico: ['Não'], arquivos: [] }],
    resp: { nome: 'Renata Furtado', par: 'Mãe', cpf: '111.444.777-35', rg: '1234567 SSP/DF', prof: '', civil: 'Casado(a)', tel: '61981234567', email: 'renata@exemplo.com', cep: '70358010', numero: '12', comp: '' },
    segundo: null, fin: { quem: 'Responsável principal' }, imagem: 'Sim, autorizo',
  },
  'dois filhos, tudo "Sim", laudos e o segundo contato paga': {
    filhos: [
      { nome: 'Maria Clara de Albuquerque Cavalcanti', nasc: ['03', '09', '2019'], naturalidade: 'Goiânia/GO', cpf: '', escola: 'Colégio Exemplo', serie: 'Educação Infantil', turno: 'Tarde', objetivos: 'Ler, "escrever" & contar.\nSem medo de errar.', preocupacao: ['Sim', 'Fica ansiosa antes das provas.'], diagnostico: ['Sim', 'Dislexia'], historico: ['Sim', 'Alergia a amendoim'], arquivos: ['relatorio.pdf', 'laudo.png'] },
      { nome: 'Heitor Furtado', nasc: ['31', '01', '2010'], naturalidade: 'Brasília/DF', cpf: '529.982.247-25', escola: 'Escola Modelo', serie: '1ª série (Ensino Médio)', turno: 'Integral', objetivos: 'Organização para o vestibular', preocupacao: ['Não'], diagnostico: ['Em investigação', 'TDAH'], historico: ['Não'], arquivos: [] },
    ],
    resp: { nome: 'João Guilherme Cavalcanti', par: 'Outro', parO: 'Tio', cpf: '111.444.777-35', rg: '7.654.321 SSP/GO', prof: 'Arquiteto', civil: 'União estável', tel: '6132345678', email: 'joao.guilherme@exemplo.com.br', cep: '71900100', numero: 'S/N', comp: 'Apto 204, bloco B' },
    segundo: { nome: 'Ana Beatriz Cavalcanti', par: 'Outro', parO: 'Madrinha', tel: '61991112222', email: 'ana@exemplo.com' }, fin: { quem: 'Segundo contato', cpf: '123.456.789-09' }, imagem: 'Não autorizo',
  },
  'outra pessoa paga, CEP que não existe e telefone de fora': {
    filhos: [{ nome: 'Lívia Prado', nasc: ['29', '02', '2008'], naturalidade: 'Lisboa/PT', cpf: '935.411.347-80', escola: 'Escola Exemplo', serie: 'Outro', turno: 'Manhã', objetivos: 'Foco nos estudos', preocupacao: ['Sim', 'Timidez'], diagnostico: ['Não'], historico: ['Sim', 'Usa bombinha às 8h'], arquivos: [] }],
    resp: { nome: 'Vera Lúcia Prado', par: 'Avó ou avô', cpf: '390.533.447-05', rg: 'AB-12345', prof: 'Professora', civil: 'Viúvo(a)', tel: '+351 912 345 678', email: 'vera@exemplo.pt', cep: '99999999', numero: '7', comp: '', manual: { logradouro: 'Rua das Acácias', bairro: 'Centro', cidade: 'Cristalina', uf: 'GO' } },
    segundo: { nome: 'Pedro Prado', par: 'Pai', tel: '62999990000', email: '' }, fin: { quem: 'Outra pessoa', nome: 'Carlos Prado', cpf: '111.444.777-35', tel: '61977776666', email: 'carlos@exemplo.com' }, imagem: 'Sim, autorizo',
  },
};
