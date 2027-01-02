---
name: termfy-config
description: Define os settings do binário Termfy, no banco ou em TOML conforme o kit, e orienta o uso do cofre cifrado, da chave mestra e das variáveis de ambiente.
---

# Configuração e credenciais

Use esta skill para acrescentar chaves de configuração, consumir ou gravar
credenciais, mudar a política da chave mestra ou depurar a pasta
`~/.<bin>/`.

## Linguagem do projeto

Confirme `stack = "go"` em `termfy.toml` ou `go.mod` na raiz do projeto.
Abra `references/go/guide.md` antes de editar: ele traz os caminhos, as APIs
e os comandos do kit em Go (`termfy-starter-kit-go` + `promovaweb/go-sdk`).

## Leia antes

- A spec aberta em `specs/` (status `in_progress`): as entradas de setting
  e credencial em `## Surface`, o Behavior, o Design e os itens
  `#termfy-config` de Tasks e Tests. As subseções `### Settings` e
  `### Credentials` do `CLISPEC.md` mostram o que já foi entregue. Se
  nenhuma spec aberta cobrir o pedido, rode a skill `termfy-spec` antes de
  continuar.
- `docs/configuration.md`.
- Os arquivos de caminhos, settings, cifra e cofre listados no guide da
  linguagem.
- `references/security-model.md`: o que a cifra cobre e o que não cobre.
- `references/settings-keys.md`: como declarar uma chave nova.

## Regras

1. Settings e credenciais ficam onde o guide da linguagem diz: dentro de
   `data.db`, com as credenciais cifradas, ou nos arquivos `settings.toml` e
   `credentials.json`. Use sempre as funções do kit, sem
   abrir o arquivo nem escrever SQL sobre essas tabelas. Não crie outro
   arquivo de configuração. Quando um arquivo próprio do projeto for
   inevitável, ele usa TOML e a extensão `.toml`.
2. Toda chave de configuração nova entra no schema de settings com tipo,
   padrão e descrição. Sem isso ela é aceita como texto livre e não aparece
   em `config schema`.
3. Segredos nunca passam por argumento de linha de comando, log, mensagem de
   erro, `data` do `--json` sem `--reveal`, resposta de tool MCP ou frame da
   TUI.
4. Leitura de credencial em código usa a função de leitura do cofre, que
   falha com o erro de aplicação de código 4 quando o valor não existe. Não
   capture esse erro para seguir sem o valor.
5. Nomes de credencial seguem `service.purpose` em minúsculas:
   `github.token`, `openai.api_key`, `smtp.password`.
6. Arquivos continuam com permissão 0600 e a pasta com 0700. Não relaxe.
7. A variável `<BIN>_MASTER_KEY` tem prioridade sobre `master.key`. Em CI e
   em servidores, use a variável e não grave a chave em disco. Para trocar a
   chave, `credentials rotate-key` decifra com a atual e grava uma nova
   chave em disco, inclusive com `--from-env`. Nesse modo, a chave antiga
   vem de `master.key` e a nova vem da variável. Sem a flag, remova a
   variável antiga do shell após a rotação. Não oriente apagar o cofre.

## Passos para uma chave de configuração

1. Acrescente a definição ao schema de settings.
2. Leia o valor pelo caminho `group.key` sobre as settings mescladas com os
   padrões.
3. Se a chave alimentar `--tab` ou outra opção, atualize os `values`
   correspondentes. Para `tui.theme`, aceite somente `terminal`.
4. Teste a conversão e o padrão no teste de configuração do kit.
5. Atualize a tabela em `docs/configuration.md`.

## Passos para consumir uma credencial

1. Defina o nome e documente-o em `docs/configuration.md` e na descrição
   longa do comando que a usa.
2. Leia a credencial no início da execução do comando ou da tool
   registrada, antes de qualquer efeito.
3. No registro do comando, acrescente o exit code de credenciais (4) à
   lista de exit codes. Na tool, converta falhas previstas em
   `isError: true`.
4. Oriente a gravação com `<bin> credentials set <name>` na mensagem de erro.

## Itens da spec

Ao começar, troque `Status:` para `in_progress` na spec e na linha dela no
índice do `CLISPEC.md`. Ao concluir e testar cada entrega, marque `[x]` no
item da spec, editando o arquivo em `specs/`. Item novo entra no fim de
Tasks ou Tests, com a tag `#termfy-config`. Se o escopo mudar, revise
Surface, Behavior, Design e o texto do item com `termfy-spec` e registre a
alteração em `## Notes` da spec. Não mexa na superfície do `CLISPEC.md`
enquanto a spec está aberta: a key ou credencial nova fica só na Surface
da spec. Relate separadamente as pendências de outras entregas. Ao
concluir o escopo inteiro, rode a validação completa e exija saída 0. Com
todos os itens marcados, feche a spec pelo ciclo de `termfy-spec`: faça a
conferência manual descrita em `references/spec-contract.md` daquela
skill, aplique a Surface às tabelas do `CLISPEC.md` e troque o status para
`done`.

## Marcos

Esquema atualizado e `config schema` exibindo a chave; testes verdes;
documentação ajustada.

## Saída

Liste chaves ou credenciais adicionadas, arquivos alterados e os testes
executados. Nunca cole valores de credenciais na resposta.

## Compatibilidade

A versão mínima do kit e os caminhos citados de cada linguagem estão em
`references/<stack>/guide.md`. Caminho comum citado: `docs/configuration.md`.
