# CLI

## Registro declarativo

Cada comando é uma definição `cli.Command` em `internal/cli/commands/<name>.go`:

```go
package commands

import (
    "github.com/promovaweb/termfy-starter-kit-go/internal/app"
    "github.com/promovaweb/termfy-starter-kit-go/internal/cli"
)

func OrdersCommand(listOrders cli.Command) cli.Command {
    return cli.Command{
        Name:        "orders",
        Description: "Query shop orders.",
        Subcommands: []cli.Command{listOrders},
        ExitCodes:   []app.ExitCode{app.ExitCredentials, app.ExitNetworkOrAPI},
    }
}
```

O registro reúne a definição do comando e a função `Run`, que executa seu
comportamento. A definição inclui os nomes e argumentos aceitos, as opções
e os subcomandos. Ela também documenta exemplos e códigos de saída para os
consumidores abaixo:

| Consumidor | Arquivo | Saída |
| --- | --- | --- |
| parser | `internal/cli/parser.go` | argumentos e opções validados |
| ajuda | `internal/cli/help.go` | `--help` da raiz e de cada comando |
| OpenCLI | `internal/cli/opencli.go` | `--opencli` e `docs/opencli.json` |
| completion | `internal/cli/completion.go` | scripts de autocompletar |
| documentação | `internal/skill/skill.go` | referência gerada no `--skill cli` |

`OptionDefinition.Default` é metadado para documentação; aplique o padrão
em `Run`, pois o parser não o preenche em `ctx.Options`.

Cada `OptionDefinition` declara `Description` na struct Go. O parser
resolve opções pelo nome e pelos aliases; não testa a presença da descrição.

## Argumentos e opções

- `--key value` e `--key=value` são equivalentes.
- Aliases curtos (`-h`, `-V`, `-y`) existem, mas não se agrupam.
- `--` encerra a leitura de flags. O parser ainda pode reconhecer um
  subcommand enquanto nenhum argumento posicional tiver sido consumido.
- Opções globais (`--help`, `--version`, `--json`, `--skill`, `--opencli`,
  `--no-color`) valem em qualquer posição.
- Valores fora da lista `values`, argumentos obrigatórios ausentes e opções
  desconhecidas encerram com código 2 e uma mensagem que aponta o `--help`.

## O contrato de `Run`

```go
package commands

import (
    "github.com/promovaweb/termfy-starter-kit-go/internal/app"
    "github.com/promovaweb/termfy-starter-kit-go/internal/cli"
    "github.com/promovaweb/termfy-starter-kit-go/internal/config"
)

type Order struct {
    ID     string `json:"id"`
    Status string `json:"status"`
}

func ListOrdersCommand(fetchOrders func(token string) ([]Order, error)) cli.Command {
    return cli.Command{
        Name:        "list",
        Description: "List shop orders.",
        ExitCodes:   []app.ExitCode{app.ExitCredentials, app.ExitNetworkOrAPI},
        Examples:    []string{app.Manifest().Bin + " orders list"},
        Run: func(ctx cli.Context) (cli.Result, error) {
            token, err := config.GetCredential("shop.token")
            if err != nil {
                return cli.Result{}, err
            }
            orders, err := fetchOrders(token)
            if err != nil {
                return cli.Result{}, err
            }
            rows := make([][2]string, len(orders))
            for i, o := range orders {
                rows[i] = [2]string{o.ID, o.Status}
            }
            return cli.Result{
                Data: map[string]any{"count": len(orders), "orders": orders},
                Text: cli.Table(rows),
            }, nil
        },
    }
}
```

Reúna os commands em `internal/cli/commands/orders.go`, implemente
`fetchOrders` retornando `app.ErrNetwork(...)` quando a API falhar e
registre `OrdersCommand(ListOrdersCommand(fetchOrders))` em
`internal/cli/commands/root.go`.

`Data` contém o resultado usado em `--json` e `Text` formata esse resultado
para você ler no terminal. A camada de entrada escolhe o formato da saída.
O comando devolve o resultado ou um `*app.Error` quando algo previsto falha,
deixando a montagem do JSON e o encerramento do processo para essa camada.

## Saída em texto e em JSON

Em texto, o resultado vai para stdout e os erros para stderr, em uma linha com o
código e o nome entre colchetes:

```text
error Credential "shop.token" not found. Save it with: credentials set shop.token [4 CREDENTIALS]
```

Em JSON, resultados e erros vão para stdout; progresso e avisos permanecem
em stderr. Uma exceção gera este envelope:

```json
{ "ok": false, "command": "mycli orders list", "error": { "code": 4, "name": "CREDENTIALS", "message": "..." } }
```

`doctor` devolve o diagnóstico em `data` e pode sair com 3 mantendo
`ok: true` no envelope. Nesse caso, consulte `data.ok`.

`output.format = json` em settings.toml torna o JSON padrão. `--json` tem
prioridade sobre essa key.

## Códigos de saída

| Código | Nome | Quando |
| --- | --- | --- |
| 0 | `SUCCESS` | operação concluída |
| 1 | `GENERIC_ERROR` | falha inesperada |
| 2 | `USAGE` | argumentos ou opções inválidos; binário sem argumentos fora de TTY |
| 3 | `CONFIG` | settings.toml inválido, valor recusado, chave ausente em `config get` |
| 4 | `CREDENTIALS` | cofre ilegível, chave mestra ausente ou credencial não encontrada |
| 5 | `NETWORK_OR_API` | rede ou resposta de API fora do esperado |
| 6 | `NOT_FOUND` | recurso inexistente |
| 7 | `PERMISSION` | permissão negada no sistema de arquivos |
| 8 | `NO_TTY` | TUI sem TTY |
| 9 | `MCP` | servidor MCP falhou ou perdeu o transporte |
| 130 | `INTERRUPTED` | cancelado pelo usuário |

A fonte é `internal/app/exitcodes.go`. Uma família nova entra lá e em
`internal/app/errors.go`, com um construtor `app.Err<Family>(...)`. Números não se
reutilizam.

## Commands de apoio

`<bin> doctor` verifica o runtime e o terminal, além dos arquivos de
configuração e do cofre. O diagnóstico também identifica a versão e a
plataforma, mostrando ✓, ! ou ✗ em cada item. Uma falha resulta no código
3, mas os avisos mantêm a saída 0. O retorno é `{ checks, ok }`, com
`name`, `status` e `detail` em cada check, e está disponível também pela
tool MCP `doctor`.

`<bin> completion bash|zsh|fish`
gera o script de autocompletar a partir do registry, com subcommands,
options e valores enumerados. Para instalar na sessão Zsh com saída
texto, use `eval "$(mycli completion zsh)"`; no Fish,
`mycli completion fish | source`. Se `output.format` for `json`, restaure
`text` ou extraia `data.script` antes de carregar o script.
`<bin> --skill reference` devolve só a referência gerada do registry, para
agentes que já conhecem o método e querem economizar a janela de contexto do modelo.

## OpenCLI

A OpenCLI Specification descreve a interface de um CLI em JSON para que
você e seus scripts saibam invocá-lo sem ler o código. `mycli --opencli`
gera o documento a partir do registro; `make opencli` grava
`docs/opencli.json`; `make opencli-check` falha quando o arquivo diverge
do registro. Um agente pode preferir esse JSON ao `--help`: nomes, aliases,
valores aceitos e códigos de saída vêm sem formatação para interpretar.

## Adicionar um comando

1. Copie `template/command/example.go` para `internal/cli/commands/<name>.go`.
2. Preencha a definição e implemente `Run`.
3. Registre em `internal/cli/commands/root.go`.
4. Escreva o teste em `internal/cli/commands/`, que roda o binário em subprocesso
   e confere stdout, stderr e código de saída.
5. Rode `make opencli` e `make validate`.
6. Se o comando trouxer conceito novo, escreva um parágrafo em `docs/cli.md`.

A skill `termfy-cli` percorre esses passos com o agente.
