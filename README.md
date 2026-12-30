# Cadastro das famílias · Índigo Rei

Formulário público em **https://cadastro.indigorei.com.br**, publicado pelo GitHub Pages a partir da branch `main`.

Este repositório tem só o código. **Nenhum dado de família fica aqui.**

## Como funciona

- `index.html` é a página inteira (estilo e código no mesmo arquivo, sem montagem). No telefone, uma pergunta por vez; no computador (1.024 px ou mais), páginas com a ficha ao vivo do lado. Ela envia o cadastro para o servidor em Apps Script.
- `fontes/` (Lora e Atkinson Hyperlegible Next, com as licenças), `espiral.webp` e `logo-claro.png` são da página. Nada vem de fora, fora o servidor e a busca do CEP (ViaCEP).
- `testes/` confere a página num navegador de verdade, com o servidor e o CEP de mentira e famílias inventadas. Nenhum teste envia nada.
- `servidor/Codigo.gs` é o servidor. Ele roda na conta institutoindigorei@gmail.com, no projeto "Cadastro das Famílias Índigo Rei" do Apps Script, e grava:
  - Planilha **Cadastro das Famílias (respostas)**: abas Famílias e Aprendizes, só dados de cadastro. É a base que entra na importação do Sistema Índigo Rei.
  - Pasta **Saúde e laudos (restrito)**: planilha de saúde e os laudos, uma subpasta por aprendiz. Não compartilhar. Dados de saúde não entram no sistema antes da fase da área clínica (planta, seção 10).
- A cada cadastro novo, o instituto recebe um e-mail de aviso, sem nenhum dado de saúde.
- **Sistema Índigo Rei:** cada envio também vai, sem dados de saúde, para a caixa "Cadastros recebidos" do sistema (sistema.indigorei.com.br), onde o administrador importa para a família. Liga-se com três propriedades do script (`SISTEMA_URL`, `SISTEMA_CHAVE_PUBLICA`, `SISTEMA_CHAVE`), geradas no próprio sistema. A chave nunca vai para o repositório. Os envios antigos vão com a função `enviarHistoricoAoSistema()`, rodada uma vez pelo editor.

## Para mudar

- **Texto ou perguntas da página:** editar `index.html`, rodar os testes e enviar para `main`. O site atualiza sozinho em cerca de um minuto. Se mudar um campo, mudar também `servidor/Codigo.gs`.
- **Testes** (precisam do Playwright): `node testes/cadastro.mjs` confere o que é enviado e como a página se comporta; `node testes/medidas.mjs` mede as telas em vários tamanhos; `node testes/teclado.mjs` abre e fecha o teclado do celular em cada campo. Com `webkit` no fim, no motor do Safari. `testes/pacotes-esperados.json` é o que a página manda para cada família inventada: só muda junto com o servidor.
- **Aparelhos virtuais:** enviar um ramo cujo nome comece com `aparelhos-` (ou, no GitHub, Actions, "Aparelhos virtuais", Run workflow) abre a página em iPhones e Androids virtuais, preenche famílias inventadas com o teclado de cada um e guarda uma foto de cada pergunta por 7 dias. Os aparelhos estão em `testes/aparelhos/lista.json`; o servidor e o CEP são de mentira. É de graça porque o repositório é público. Rodar antes de enviar para `main` toda mudança de tela. Olhar as fotos e as notas de `resultado.json`: um "o aparelho não clicou" sempre na mesma pergunta é defeito da página, não do aparelho.
- **Celular antigo:** no código, nada de `?.`, `??` ou `.at()`. Um celular que não entende abre a página em branco. No estilo, nada de `@property`: animar uma variável registrada fecha a aba no Chrome 133. E `overscroll-behavior: none` na página inteira, sempre: sem ele, puxar a página para baixo recarrega e apaga o que não fica guardado, e ligá-lo só com ela no alto fez o iPhone 18 Pro recarregar sozinho em 2 de 4 rodadas. O preço é conhecido: no iPhone SE, o primeiro toque depois de rolar até o fim não conta; o segundo conta.
- **Voltar atrás:** a página de antes de 30/12/2026 é o `index.html` do commit `68f4f78`; ela envia o mesmo pacote, para o mesmo servidor.
- **Servidor:** colar o novo `servidor/Codigo.gs` no editor do Apps Script e ir em Implantar > Gerenciar implantações > editar > Versão: Nova versão > Implantar. Assim o endereço continua o mesmo. Nunca criar uma implantação nova sem trocar o endereço em `URL_SERVIDOR` no `index.html`.

## Regras de texto

Sem travessões, sem a palavra "cobrança", sem citar outros alunos ou famílias.

## Links de divulgação

Todo link de inscrição que vai para famílias (WhatsApp, links da bio, site e posts) é `cadastro.indigorei.com.br/<nome>/`, nunca o endereço do app. Cada pasta aqui (`clube/`, `contos-e-contas/`) tem o cartão do link no WhatsApp e leva à página do app, passando a origem (`?canal=instagram`). Programa novo ganha uma pasta igual.
