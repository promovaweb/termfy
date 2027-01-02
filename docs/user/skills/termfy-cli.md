# termfy-cli

A skill `termfy-cli` cria, altera ou remove commands do CLI do seu binário.
Ela parte do registry declarativo de `internal/cli/registry.go`: você
descreve o command uma vez e a mesma struct alimenta o parser, o `--help`, o
`--json`, o `--skill` e o `--opencli`. No fim, você tem o command
registrado, testado em subprocesso, com saída em texto e em JSON, exit codes
fixos e `docs/opencli.json` regenerado.

## Quando usar

- Você quer um command novo, como `mycli orders show <id>`.
- Um command existente ganha uma option, um argument ou um subcommand.
- Você vai mudar o formato da saída ou os exit codes de um command.
- Um command saiu da spec e precisa sair do registry.

Para entregar o mesmo recurso também como tool e screen, use
[termfy-command-set](termfy-command-set.md). Para o client HTTP que o
command consome, use [termfy-api](termfy-api.md). Para a setting ou a
credencial que ele lê, use [termfy-config](termfy-config.md).

## Como pedir

Para um command novo:

> Use a skill termfy-cli para criar `mycli orders show <id>`, que mostra
> um pedido da loja em texto e em `--json`.

Para mudar um command que já existe:

> Use a skill termfy-cli para acrescentar `--status <status>` ao
> `orders list`, com os valores `open`, `paid` e `shipped`.

Para um command com interação:

> Use a skill termfy-cli para criar `orders cancel <id>` com confirmação
> no terminal e `--yes` para scripts.

## O que a skill faz

1. Roda `git status --short` e lê a entrada da spec aberta em `specs/`:
   Surface, Behavior, Design e os itens `#termfy-cli`.
2. Copia `template/command/example.go` para
   `internal/cli/commands/<nome>.go`, remove a build tag
   `//go:build termfytemplate` e ajusta o pacote para `package commands`.
3. Preenche a definição com os nomes da Surface e implementa `Run`.
4. Registra o command no slice `Subcommands` de `Root()` em
   `internal/cli/commands/root.go`.
5. Escreve ou ajusta os testes em `internal/cli/commands/cli_test.go`, com o
   binário compilado rodando em subprocesso real.
6. Roda `make opencli` e revisa o diff de `docs/opencli.json`.
7. Atualiza `docs/cli.md` quando o command traz conceito novo. Esse texto
   entra no binário pelo `--skill` no próximo build.
8. Roda `make validate` e marca `[x]` nos itens testados da spec.

## Exemplo

O command `orders show` recebe o id e chama `api.GetOrder(ctx, id)`, do
client da loja. Um subcommand novo entra em `Subcommands` do agrupador
`orders`:

```go
package commands

import (
    "context"
    "fmt"
    "strings"

    "github.com/promovaweb/termfy-starter-kit-go/internal/api"
    "github.com/promovaweb/termfy-starter-kit-go/internal/app"
    "github.com/promovaweb/termfy-starter-kit-go/internal/cli"
)

func showOrderCommand() *cli.Command {
    bin := app.GetManifest().Bin
    return &cli.Command{
        Name:            "show",
        Description:     "Show one shop order.",
        LongDescription: "Reads the shop.baseUrl setting and the shop.token credential.",
        Arguments:       []cli.ArgumentDefinition{{Name: "id", Description: "Order identifier, as listed by orders list.", Required: true}},
        ExitCodes:       []app.ExitCode{app.ExitConfig, app.ExitCredentials, app.ExitNetworkOrAPI},
        Examples:        []string{bin + " orders show o1", bin + " orders show o1 --json"},
        Run: func(ctx *cli.Context) (cli.Result, error) {
            id := strings.TrimSpace(ctx.Args[0])
            if id == "" {
                return cli.Result{}, app.ErrUsage("The order id cannot be empty.", nil)
            }
            ctx.Stderr(fmt.Sprintf("Fetching order %s...", id))
            order, err := api.GetOrder(context.Background(), id)
            if err != nil {
                return cli.Result{}, err
            }
            return cli.Result{
                Data: map[string]any{"order": order},
                TextFunc: func() string {
                    return cli.Table([][2]string{{"id", order.ID}, {"status", order.Status}})
                },
            }, nil
        },
    }
}
```

O resultado em texto vai para stdout. A linha de progresso vai para stderr,
por isso não aparece num pipe:

```console
$ mycli orders show o1 2>/dev/null
  id      o1
  status  open
$ mycli orders show o1 --json 2>/dev/null
{
  "ok": true,
  "command": "mycli orders show",
  "data": {
    "order": { "id": "o1", "status": "open" }
  }
}
```

Sem a credencial, o command encerra com o código 4. Em `--json`, o erro sai
no envelope com `ok: false`:

```console
$ mycli orders show o1 --json 2>/dev/null; echo "exit $?"
{
  "ok": false,
  "command": "mycli orders show",
  "error": {
    "code": 4,
    "name": "CREDENTIALS",
    "message": "Credential \"shop.token\" not found. Save it with: mycli credentials set shop.token",
    "details": { "name": "shop.token" }
  }
}
exit 4
```

O teste roda o binário compilado com uma pasta de configuração temporária,
como o helper de `internal/cli/commands/cli_test.go`:

```go
func TestOrdersShowWithoutToken(t *testing.T) {
    res := runCLI(t, "orders", "show", "o1", "--json")
    if res.Code != int(app.ExitCredentials) {
        t.Fatalf("expected exit 4, got %d", res.Code)
    }
    var env map[string]any
    if err := json.Unmarshal([]byte(res.Stdout), &env); err != nil {
        t.Fatal(err)
    }
    errObj := env["error"].(map[string]any)
    if errObj["name"] != "CREDENTIALS" {
        t.Fatalf("expected CREDENTIALS, got %v", errObj["name"])
    }
}
```

## Regras que a skill segue

- **Toda option e todo argument têm `Description`.** Ela diz o efeito, os
  valores aceitos e o padrão. O mesmo texto aparece no `--help`, no
  `--skill` e no `--opencli`.
- **`Run` devolve `cli.Result` com `Data` e `TextFunc`.** `Data` é
  serializável e estável para scripts. `TextFunc` formata o resultado para
  leitura no terminal.
- **Falha prevista devolve `*app.Error`.** `app.ErrUsage`, `app.ErrConfig`,
  `app.ErrCredentials`, `app.ErrNetwork`, `app.ErrNotFound` e
  `app.ErrPermission` levam ao código certo. O command não chama `os.Exit`,
  porque o executor do CLI imprime o erro e devolve o código.
- **Segredo não entra por argument.** Valor digitado na linha de comando
  fica no histórico do shell. Use `cli.ReadSecret` ou `--stdin` para gravar
  com `config.SetCredential()` e `config.GetCredential(name)` para ler.
- **`Interactive: true` só descreve.** O campo não confere o TTY. O `Run`
  verifica `ctx.Interactive` e oferece `--stdin` ou `--yes` quando couber.
- **Stdout só recebe a saída do command.** Progresso e avisos vão para
  `ctx.Stderr`, para o JSON de stdout continuar válido num pipe.
- **Default resolvido em `Run`.** `OptionDefinition.Default` é metadado. O
  parser não o coloca em `ctx.Options`, então `Run` lê
  `ctx.Options.String("limit")` e aplica o valor padrão.
- **Nomes em inglês.** Commands, options e chaves de `Data` ficam em inglês,
  com chaves em camelCase.
- **Campo publicado não muda.** Depois de publicado, um campo de `Data`
  mantém nome e tipo. Para trocar, acrescente um campo novo e remova o
  antigo só em versão major.
- **Completion e OpenCLI saem do registry.** `completion <shell>` e
  `--opencli` mostram o command novo sem trabalho extra. Se ele depende de
  algo do ambiente, a verificação entra em
  `internal/cli/commands/doctor.go`.

## O que ela entrega

A skill relata os arquivos criados ou alterados, os comandos de validação
com o resultado e exemplos de uso do command em texto e em `--json`.

| Arquivo | Mudança |
| --- | --- |
| `internal/cli/commands/<nome>.go` | command novo ou alterado |
| `internal/cli/commands/root.go` | registro em `Root()`, quando o command é novo |
| `internal/cli/commands/cli_test.go` | casos em subprocesso real |
| `docs/opencli.json` | regenerado por `make opencli` |
| `docs/cli.md` | conceito novo explicado, quando houver |
| `specs/<spec>.md` | itens `#termfy-cli` marcados com `[x]` |

## Próxima skill

Se o mesmo recurso também vai para agentes, exponha a tool com
[termfy-mcp](termfy-mcp.md). Para uma tela interativa, siga com
[termfy-tui](termfy-tui.md).
