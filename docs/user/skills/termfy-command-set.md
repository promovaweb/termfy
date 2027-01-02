# termfy-command-set

A skill `termfy-command-set` entrega uma família de commands de uma vez:
`orders list`, `show`, `create`, `update` e `delete`, ou só os verbos que a
spec aberta prevê. Ela extrai as operações para funções compartilhadas e
cria os três adaptadores: o command no CLI, a tool espelhada no MCP e a
screen de lista e detalhe na TUI. No fim, você tem um recurso disponível nos
quatro modos, com testes em cada um e os itens da spec marcados.

## Quando usar

- A spec aberta descreve um recurso inteiro, como pedidos, com verbos,
  tools e screen.
- Você quer que `mycli orders list`, a tool `orders_list` e a screen
  `orders` mostrem o mesmo resultado.
- Um recurso existe só no CLI e precisa ganhar tool e screen.

Para um command isolado, sem tool nem screen, use
[termfy-cli](termfy-cli.md). Para só uma tool, use [termfy-mcp](termfy-mcp.md).
Para só uma tela, use [termfy-tui](termfy-tui.md). O client HTTP do serviço
sai antes, pela [termfy-api](termfy-api.md).

## Como pedir

Para a família completa nos quatro modos:

> Use a skill termfy-command-set para entregar `orders list` e
> `orders show` com as tools `orders_list` e `orders_show` e a screen
> `orders`, conforme a spec aberta.

Para um recurso que só tem leitura no CLI:

> Use a skill termfy-command-set para acrescentar a tool `orders_list` e a
> screen `orders` à família `orders` que já existe no CLI.

Para verbos de gravação:

> Use a skill termfy-command-set para entregar `orders create` e
> `orders_create` com `--yes` e `dryRun`, como a spec define.

## O que a skill faz

1. Roda `git status --short` e relaciona cada verbo e cada modo aos itens
   de Tasks e Tests da spec aberta em `specs/`.
2. Implementa as operações compartilhadas em pacote próprio sob `internal/`,
   separado dos adaptadores. Se houver HTTP, usa o client da `termfy-api`.
3. Cria `internal/cli/commands/orders.go` a partir de
   `template/command/example.go` (removendo `//go:build termfytemplate`) e
   acrescenta o agrupador em `Subcommands` de `Root()`, no
   `internal/cli/commands/root.go`.
4. Cria `internal/mcpserver/tools_orders.go` a partir de
   `template/tool/example.go` e acrescenta o grupo em `buildToolDefs`, no
   `internal/mcpserver/server.go`.
5. Cria `internal/tui/screens/orders.go` a partir de
   `template/screen/example.go` e registra a screen em `All()` e `IDs` de
   `internal/tui/screens/registry.go`. A tela segue o padrão lista e
   detalhe, com `tui.Table`, `tui.StateView`, os diálogos da edição e as
   ações `n`, `Enter`, `d` e `r`. Se ela puder abrir primeiro, acrescenta
   `orders` em `tui.initialTab` (`internal/config/settings.go`); `--tab` já
   lê `screens.IDs`.
6. Escreve os testes nos arquivos `*_test.go` de cada pacote: CLI em
   subprocesso, MCP com `mcp.NewClient` e TUI com `tui.NewModel` em modo
   `Manual: true` pelo harness.
7. Atualiza `docs/cli.md`, `docs/mcp.md` e `docs/tui.md`. Roda
   `make opencli`, `make test`, `make vet` e `make docs-check`.
8. Marca `[x]` nos itens testados e roda `make validate` no fim.

## Exemplo

A função `api.ListOrders(ctx, input)` vem do client da loja. O command
`orders list` valida as options e chama a função:

```go
package commands

import (
    "context"
    "strconv"

    "github.com/promovaweb/termfy-starter-kit-go/internal/api"
    "github.com/promovaweb/termfy-starter-kit-go/internal/app"
    "github.com/promovaweb/termfy-starter-kit-go/internal/cli"
)

func listOrdersCommand() *cli.Command {
    bin := app.GetManifest().Bin
    return &cli.Command{
        Name:        "list",
        Description: "List shop orders.",
        Options: []cli.OptionDefinition{
            {Name: "--limit", Argument: &cli.ArgumentDefinition{Name: "n"}, Default: "10",
                Description: "Maximum number of orders, from 1 to 50. Default 10."},
            {Name: "--status", Argument: &cli.ArgumentDefinition{Name: "status", Values: []string{"open", "paid", "shipped"}},
                Description: "Only orders with this status. Absent means every status."},
        },
        ExitCodes: []app.ExitCode{app.ExitConfig, app.ExitCredentials, app.ExitNetworkOrAPI},
        Examples:  []string{bin + " orders list", bin + " orders list --status open --json"},
        Run: func(ctx *cli.Context) (cli.Result, error) {
            limit := 10
            if ctx.Options.Has("limit") {
                n, err := strconv.Atoi(ctx.Options.String("limit"))
                if err != nil || n < 1 || n > 50 {
                    return cli.Result{}, app.ErrUsage("--limit must be an integer from 1 to 50.", nil)
                }
                limit = n
            }
            page, err := api.ListOrders(context.Background(), api.ListOrdersInput{
                Limit:  limit,
                Status: ctx.Options.String("status"),
            })
            if err != nil {
                return cli.Result{}, err
            }
            rows := make([][2]string, len(page.Items))
            for i, o := range page.Items {
                rows[i] = [2]string{o.ID, o.Status}
            }
            data := map[string]any{"count": len(page.Items), "orders": page.Items, "nextCursor": page.NextCursor}
            return cli.Result{Data: data, TextFunc: func() string { return cli.Table(rows) }}, nil
        },
    }
}

func OrdersCommand() *cli.Command {
    return &cli.Command{
        Name:        "orders",
        Description: "Query shop orders.",
        Subcommands: []*cli.Command{listOrdersCommand()},
    }
}
```

A tool `orders_list` em `internal/mcpserver/tools_orders.go` chama a mesma
função e devolve o mesmo objeto:

```go
package mcpserver

import (
    "context"
    "encoding/json"
    "errors"

    "github.com/modelcontextprotocol/go-sdk/mcp"
    "github.com/promovaweb/termfy-starter-kit-go/internal/api"
    "github.com/promovaweb/termfy-starter-kit-go/internal/app"
)

const ordersListInputSchema = `{"type":"object","properties":{"limit":{"type":"integer","minimum":1,"maximum":50,"description":"Maximum number of orders. Default 10."},"status":{"type":"string","enum":["open","paid","shipped"],"description":"Only orders with this status."}},"additionalProperties":false}`

func ordersToolDefs() []toolDef {
    return []toolDef{
        {
            name:               "orders_list",
            title:              "List orders",
            catalogDescription: "Lists shop orders filtered by status.",
            description:        "Use when the user asks about shop orders. Returns count, orders and nextCursor.",
            inputSchema:        ordersListInputSchema,
            annotations:        readOnly(),
            handler: func(ctx context.Context, args json.RawMessage) (*mcp.CallToolResult, error) {
                var in struct {
                    Limit  int    `json:"limit"`
                    Status string `json:"status"`
                }
                if err := json.Unmarshal(args, &in); err != nil {
                    return errorResult("Invalid arguments."), nil
                }
                if in.Limit <= 0 {
                    in.Limit = 10
                }
                page, err := api.ListOrders(ctx, api.ListOrdersInput{Limit: in.Limit, Status: in.Status})
                if err != nil {
                    var appErr *app.Error
                    if errors.As(err, &appErr) {
                        return errorResult(appErr.Message), nil
                    }
                    return errorResult("The shop API request failed."), nil
                }
                d := map[string]any{"count": len(page.Items), "orders": page.Items, "nextCursor": page.NextCursor}
                return structuredResult(d, false)
            },
        },
    }
}
```

Na screen `orders`, `Render` desenha no `*tui.Canvas` sem bloquear, com
`tui.Table` e o painel de detalhe. A carga roda em `ctx.Async` a partir de
`OnEnter` e entrega o resultado em `Update`. O shell descarta respostas
atrasadas de telas já deixadas. As ações são `n` criar pelo `ctx.Prompt`,
`Enter` abrir o detalhe, `d` apagar com `ctx.Confirm` e `Danger`, `r`
recarregar. Em `LayoutCompact` a tela mostra uma visão por vez.

A saída nos dois formatos do CLI:

```console
$ mycli orders list --status open
  o1  open
  o7  open
$ mycli orders list --status open --json
{
  "ok": true,
  "command": "mycli orders list",
  "data": {
    "count": 2,
    "orders": [{ "id": "o1", "status": "open" }, { "id": "o7", "status": "open" }],
    "nextCursor": null
  }
}
$ mycli orders list --limit 0
error --limit must be an integer from 1 to 50. [2 USAGE]
Use "mycli orders list --help".
```

## Regras que a skill segue

- **Só os verbos da spec.** A skill gera o subconjunto combinado na Surface.
  Verbo criado por simetria vira código sem teste nem dono.
- **Uma função, três adaptadores.** A tool não chama `Command.run` e a
  screen não executa a CLI em subprocesso. Formatação e protocolo ficam nos
  adaptadores para o domínio responder igual nos quatro modos.
- **Defaults aplicados em `Run`.** `OptionDefinition.Default` só documenta.
  O parser não preenche `ctx.Options`, então `Run` resolve o padrão.
- **`--json` não se repete.** Ela é global e chega a todas as folhas.
- **Exit codes por folha.** Cada verbo declara os seus em `ExitCodes`. O
  agrupador não repassa códigos para as folhas.
- **Tool com schema descrito.** Cada propriedade tem `description` no
  `inputSchema` (ou tags `json` e `jsonschema` em structs Go) e a tool entra
  em `buildToolDefs`, para aparecer também em `mcp --list`.
- **Gravação sem prompt na tool.** Confirmação ou `dryRun` são implementados
  na própria tool, porque um agente não responde a prompt de terminal.
- **Falha não vira lista vazia.** Erro aparece como erro no CLI, como
  `IsError: true` na tool e como estado de erro na screen.
- **Tela em lista e detalhe.** A screen usa `tui.Table` para a coleção e
  `tui.KeyValueTable` no detalhe, com `tui.StateView` para vazio,
  carregando e erro. `n` cria pelo `ctx.Prompt`, `Enter` abre o detalhe,
  `d` apaga com `ctx.Confirm` e `Danger`, `r` recarrega.
- **Mesma expectativa nos testes.** Os quatro modos usam a mesma fonte local
  controlada, sem rede real nem o cofre da pessoa.

## O que ela entrega

A skill relata verbos e modos entregues, arquivos, contratos de `Data`,
itens marcados e o resultado da validação. Inclui exemplos em texto e JSON,
os nomes das tools e um frame da screen.

| Arquivo | Mudança |
| --- | --- |
| `internal/cli/commands/orders.go` | agrupador e folhas novos |
| `internal/cli/commands/root.go` | `OrdersCommand()` em `Subcommands` de `Root()` |
| `internal/mcpserver/tools_orders.go` | `ordersToolDefs()` com as tools |
| `internal/mcpserver/server.go` | inclusão em `buildToolDefs` |
| `internal/tui/screens/orders.go` | screen de lista e detalhe |
| `internal/tui/screens/registry.go` | screen em `All()` e `IDs` |
| `internal/.../*_test.go` e `docs/` | testes dos quatro modos e capítulos atualizados |
| `docs/opencli.json` | regenerado por `make opencli` |

## Próxima skill

Para ajustar detalhes de cada modo, siga com [termfy-cli](termfy-cli.md),
[termfy-mcp](termfy-mcp.md) ou [termfy-tui](termfy-tui.md). Se a família
trouxe settings ou credenciais novas, confira com
[termfy-config](termfy-config.md).
