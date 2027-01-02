# termfy-mcp

A skill `termfy-mcp` expõe funções do seu binário a agentes de IA pelo
Model Context Protocol. O servidor roda em `mycli mcp`, sobre stdio, no
mesmo executável do CLI e da TUI. A skill cria tools, resources e prompts
com JSON Schema ou structs Go com tags `json` e `jsonschema` (usando o SDK
oficial do MCP em Go e `promovaweb/go-sdk/mcp`), paginação, tratamento de
erro e testes pelo `mcp.NewClient` do SDK. No fim, você tem a tool
registrada, visível em `mcp --list` e na descoberta real do protocolo, com
resposta em texto e em `structuredContent`.

## Quando usar

- Você quer que um agente consulte pedidos pela tool `orders_list`.
- Uma tool existente precisa de paginação por `limit` e `cursor`, de
  `outputSchema` ou de uma mensagem de erro melhor.
- Você vai expor documentação como resource `<bin>://` ou um prompt.
- Você quer revisar o que já está exposto antes de ligar o servidor num
  agente.

Para entregar a tool junto com o command e a screen do mesmo recurso, use
[termfy-command-set](termfy-command-set.md). Para configurar Claude Code,
Codex ou outro host para usar o servidor, use a skill `termfy-mcp-client`.

## Como pedir

Para uma tool de consulta:

> Use a skill termfy-mcp para criar a tool `orders_list`, com `limit`,
> `status` e `cursor`, que devolve os pedidos da loja.

Para revisar a resposta de uma tool:

> Use a skill termfy-mcp para acrescentar `outputSchema` e anotações à tool
> `orders_list` e garantir que o erro de credencial vira `isError`.

Para uma tool de gravação:

> Use a skill termfy-mcp para criar `orders_cancel` com `dryRun`, como a
> spec define, sem confirmação de terminal.

## O que a skill faz

1. Roda `git status --short` e lê a spec aberta: tools, resources e
   prompts da Surface, com efeito, entrada e saída, mais os itens
   `#termfy-mcp`.
2. Confere a versão real de `github.com/modelcontextprotocol/go-sdk` em
   `go.mod` e apresenta um plano com interfaces, serviços reutilizados,
   campos, efeitos e verificações.
3. Copia `template/tool/example.go` (ou segue
   `internal/mcpserver/tools_config.go`) para
   `internal/mcpserver/tools_<grupo>.go`, removendo a build tag
   `//go:build termfytemplate`.
4. Implementa a tool chamando o serviço compartilhado, sem copiar a lógica
   do command.
5. Acrescenta o grupo de `toolDef` em `buildToolDefs`
   (`internal/mcpserver/server.go`). Depois compara o catálogo local
   (`DescribeServer()`) com a descoberta real.
6. Testa com `mcp.NewClient` em memória
   (`internal/mcpserver/mcpserver_test.go`) e por stdio
   (`internal/mcpserver/integration_test.go`) e, à mão, com
   `npx @modelcontextprotocol/inspector go run . mcp`.
7. Atualiza a tabela de tools em `docs/mcp.md` e, se a `LongDescription` do
   command `mcp` em `internal/cli/commands/mcp.go` listar tools pelo nome,
   inclui a nova.
8. Roda `make validate` e marca `[x]` nos itens testados da spec.

## Exemplo

A tool `orders_list` em `internal/mcpserver/tools_orders.go` projeta só os
campos públicos e declara o schema de entrada e de saída:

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

const ordersListInputSchema = `{"type":"object","properties":{"limit":{"type":"integer","minimum":1,"maximum":50,"description":"Maximum number of orders. Default 10."},"status":{"type":"string","enum":["open","paid","shipped"],"description":"Only orders with this status."},"cursor":{"type":"string","minLength":1,"description":"nextCursor returned by the previous call."}},"additionalProperties":false}`

const ordersListOutputSchema = `{"type":"object","properties":{"count":{"type":"integer"},"orders":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"status":{"type":"string"}},"required":["id","status"]}},"nextCursor":{"type":["string","null"]}},"required":["count","orders","nextCursor"]}`

func ordersToolDefs() []toolDef {
    return []toolDef{
        {
            name:               "orders_list",
            title:              "List orders",
            catalogDescription: "Lists shop orders with limit, status and cursor.",
            description:        "Use when the user asks about shop orders. Returns up to limit orders (id, status) and nextCursor for the next page. Reads the shop API only.",
            inputSchema:        ordersListInputSchema,
            outputSchema:       ordersListOutputSchema,
            annotations:        readOnly(),
            handler: func(ctx context.Context, args json.RawMessage) (*mcp.CallToolResult, error) {
                var in struct {
                    Limit  int    `json:"limit"`
                    Status string `json:"status"`
                    Cursor string `json:"cursor"`
                }
                if err := json.Unmarshal(args, &in); err != nil {
                    return errorResult("Invalid arguments."), nil
                }
                if in.Limit <= 0 {
                    in.Limit = 10
                }
                page, err := api.ListOrders(ctx, api.ListOrdersInput{
                    Limit:  in.Limit,
                    Status: in.Status,
                    Cursor: in.Cursor,
                })
                if err != nil {
                    var appErr *app.Error
                    if errors.As(err, &appErr) {
                        return errorResult(appErr.Message), nil
                    }
                    return errorResult("The shop API request failed."), nil
                }
                orders := make([]map[string]string, len(page.Items))
                for i, o := range page.Items {
                    orders[i] = map[string]string{"id": o.ID, "status": o.Status}
                }
                d := map[string]any{"count": len(orders), "orders": orders, "nextCursor": page.NextCursor}
                return structuredResult(d, false)
            },
        },
    }
}
```

Em `internal/mcpserver/server.go`, o grupo entra em `buildToolDefs` com
`defs = append(defs, ordersToolDefs()...)`. O `mcp --list` mostra o catálogo
sem abrir o transporte:

```console
$ mycli mcp --list
MCP server mycli v0.1.0

Tools:
  about  Version, executable, runtime, platform and credits of the binary.
  ...
  orders_list  Use when the user asks about shop orders. Returns up to ...
```

Uma chamada com `{ "limit": 2 }` devolve o mesmo objeto nos dois campos:

```json
{
  "content": [{ "type": "text", "text": "{\n  \"count\": 2, ..." }],
  "structuredContent": {
    "count": 2,
    "orders": [{ "id": "o1", "status": "open" }, { "id": "o7", "status": "paid" }],
    "nextCursor": "c2"
  }
}
```

Sem a credencial `shop.token`, a falha volta como resultado, não como
exceção. O agente lê a orientação e solicita que você grave o token:

```json
{
  "content": [{ "type": "text",
    "text": "Credential \"shop.token\" not found. Save it with: mycli credentials set shop.token" }],
  "isError": true
}
```

O teste conversa com o servidor real em memória ou por stdio, como em
`internal/mcpserver/mcpserver_test.go`:

```go
func TestOrdersListMissingToken(t *testing.T) {
    session := connectInMemory(t)
    listed, err := session.ListTools(context.Background(), nil)
    if err != nil {
        t.Fatal(err)
    }
    if !hasTool(listed.Tools, "orders_list") {
        t.Fatal("orders_list not listed")
    }
    res, err := session.CallTool(context.Background(), &mcp.CallToolParams{
        Name:      "orders_list",
        Arguments: map[string]any{"limit": 2},
    })
    if err != nil || !res.IsError {
        t.Fatalf("expected IsError=true, got err=%v isError=%v", err, res.IsError)
    }
}
```

## Regras que a skill segue

- **Stdout pertence ao JSON-RPC.** Enquanto `mcp` roda, log vai para
  stderr. Um `fmt.Println` no client HTTP corrompe a conversa.
- **Tool bem descrita.** Nome em `snake_case`, `title`, descrição que diz
  quando usar e o que devolve, `inputSchema` com `description` em cada
  propriedade (ou struct Go com tags `json` e `jsonschema`). O agente
  escolhe a tool só por esse texto.
- **Mesmo objeto em texto e estrutura.** `Content` e `StructuredContent`
  saem do mesmo valor via `structuredResult`, com `outputSchema`
  correspondente. Os campos são projetados antes do retorno para não vazar
  propriedades extras.
- **Falha prevista vira `IsError: true`.** A mensagem é pública e fixa via
  `errorResult(message)`. Retornar `err.Error()` bruto sem revisão pode
  vazar detalhes internos do serviço.
- **Credencial lida por dentro.** A tool chama `config.GetCredential` no
  serviço e não aceita token como argumento, porque o argumento fica no log
  do host. `credentials_status` mostra nomes e metadados, sem valores.
- **Efeito declarado.** Tool que grava diz isso na descrição e aceita
  `dryRun` quando couber. Um `confirm: true` vindo do modelo não comprova
  sua aprovação.
- **Anotação não é permissão.** `readOnly()`, `IdempotentHint` e
  `DestructiveHint` informam o cliente e o modo web. A verificação de acesso
  fica no código.
- **Catálogo e descoberta conferidos.** A tool entra em `buildToolDefs`,
  para que `NewServer` e `DescribeServer()` (`mcp --list`) exponham o mesmo
  conjunto.
- **Respostas curtas.** A tool devolve o que o agente precisa para a
  próxima ação, com `limit` e `cursor` quando a lista pode crescer.
- **Registro sem efeito.** Registrar a tool não consulta rede, não exige
  credencial e não inicia timer, porque `mcp --list` monta o catálogo
  sem transporte.
- **Capacidade só com teste.** HTTP, subscriptions, sampling ou elicitation
  só entram com integração e teste próprios.

## O que ela entrega

A skill relata tools, resources e prompts adicionados ou alterados, com
entrada, saída, efeitos, versões conferidas e testes. Separa receita
isolada, integração no produto, binário compilado e cliente real.

| Arquivo | Mudança |
| --- | --- |
| `internal/mcpserver/tools_<grupo>.go` | tools novas ou alteradas |
| `internal/mcpserver/server.go` | inclusão em `buildToolDefs` |
| `internal/mcpserver/resources.go` e `prompts.go` | quando a spec pede |
| `internal/mcpserver/mcpserver_test.go` e `integration_test.go` | descoberta e chamadas pelo `mcp.NewClient` |
| `docs/mcp.md` | tabela de tools |
| `internal/cli/commands/mcp.go` | `LongDescription`, quando citar tools pelo nome |

## Próxima skill

Para ligar o servidor num agente, siga com a skill `termfy-mcp-client`. Se
a tool lê uma credencial nova, declare o nome com
[termfy-config](termfy-config.md).
