# termfy-test

A `termfy-test` escreve e mantém os testes Go (`*_test.go`) do binário a
partir dos itens de `## Tests` da spec aberta. Ela cobre os modos do
binário (CLI em subprocesso, MCP por stdio e em memória com o SDK real, TUI
por frame e servidor web por HTTP) e a configuração. No fim, você tem cada
item de aceite ligado a pelo menos um teste verde, `make vet`, `make fmt` e
`make test` passando e os itens cobertos marcados com `[x]` na spec.

## Quando usar

Use esta skill nestas situações:

- a spec 0002 criou o command `orders list` e os itens de `## Tests`
  ainda estão `[ ]`;
- um bug apareceu na tool `orders_list` e você quer reproduzi-lo com uma
  assertion antes de corrigir;
- uma mudança de contrato (campo novo em `data`, exit code diferente)
  deixou assertions antigas desatualizadas;
- a screen `orders` ganhou uma tecla nova e o frame precisa de teste.

Não use para criar funcionalidade. Um comportamento que não está na spec
passa primeiro pela [termfy-spec](termfy-spec.md). Para auditar se os
testes existentes provam a entrega, use a
[termfy-review](termfy-review.md), que relata sem editar. Os testes das
tabelas SQLite saem da [termfy-database](termfy-database.md), que já
traz o stub `template/db/repository_test.go`.

## Como pedir

Para cobrir uma entrega nova:

> Use a skill termfy-test para escrever os testes de aceite da spec 0002:
> `orders list` em texto e em `--json`, a tool `orders_list` e a screen
> `orders`.

Para reproduzir uma falha:

> Use a skill termfy-test para reproduzir o erro: `orders list` sem
> `shop.token` sai com exit code 1 em vez de 4.

Para atualizar depois de uma mudança de contrato:

> Use a skill termfy-test para ajustar os testes de `orders list` ao campo
> `count` que a spec 0005 acrescentou ao `data`.

## O que a skill faz

1. Roda `git status --short` e delimita a entrega pela tarefa da spec com a
   tag `#termfy-test` ou pela tarefa de implementação que pede o teste.
2. Relaciona cada item de `## Tests` a pelo menos um teste. Para cada
   comportamento alterado, escolhe os casos de sucesso, falha e limite que
   se aplicam (command, tool, screen ou configuração).
3. Escreve os testes no pacote da área: `internal/cli/commands/cli_test.go`,
   `internal/mcpserver/mcpserver_test.go`,
   `internal/mcpserver/integration_test.go`, `internal/tui/shell_test.go`,
   `internal/config/config_test.go` ou `internal/server/server_test.go`.
   Para uma correção, reproduz a falha antes com uma assertion observável.
4. Roda o pacote alterado, por exemplo
   `go test -v ./internal/cli/commands/...`. Depois roda `make vet`,
   `make fmt` e `make test`.
5. Roda `make validate` e separa falha da entrega de problema que já
   existia antes.
6. Com a entrega concluída e os testes verdes, troca `[ ]` por `[x]` na
   tarefa e nos itens de `## Tests` cobertos, no arquivo da spec.

## Exemplo

A spec 0002 tem este item de aceite:

```markdown
## Tests

- [ ] `mycli orders list --json` sem `shop.token` sai com 4 e envelope de erro.
```

A skill escreve o teste em `internal/cli/commands/cli_test.go`, no modelo
de subprocesso. `config.HomeVariable()` aponta para `t.TempDir()`, então o
cofre real da máquina fica fora do teste:

```go
func TestOrdersListWithoutShopToken(t *testing.T) {
    bin := buildTestBinary(t)
    home := t.TempDir()
    cmd := exec.Command(bin, "orders", "list", "--json")
    cmd.Env = append(cleanEnv(config.MasterKeyVariable()),
        config.HomeVariable()+"="+home,
        "NO_COLOR=1",
    )
    out, err := cmd.Output()
    var exitErr *exec.ExitError
    if !errors.As(err, &exitErr) || exitErr.ExitCode() != int(app.ExitCredentials) {
        t.Fatalf("expected exit %d, got err=%v", app.ExitCredentials, err)
    }
    var result struct {
        OK      bool   `json:"ok"`
        Command string `json:"command"`
        Error   struct {
            Name string `json:"name"`
        } `json:"error"`
    }
    if err := json.Unmarshal(out, &result); err != nil {
        t.Fatal(err)
    }
    if result.OK || result.Command != app.GetManifest().Bin+" orders list" || result.Error.Name != "CREDENTIALS" {
        t.Fatalf("unexpected envelope: %+v", result)
    }
}
```

Para a tool, o teste usa `mcp.NewClient` com `mcp.NewInMemoryTransports()`
(para catálogo e schemas) e `&mcp.CommandTransport` contra o binário
compilado (para stdio):

```go
session, err := client.Connect(ctx, clientTransport, nil)
if err != nil {
    t.Fatal(err)
}
defer session.Close()
catalog, err := session.ListTools(ctx, nil)
if err != nil || !hasTool(catalog.Tools, "orders_list") {
    t.Fatalf("orders_list not found: %v", err)
}
```

Para a screen, monta a TUI com `tui.NewModel` em modo `Manual: true` pelo
harness de `internal/tui/harness_test.go`, envia teclas com `h.key(...)`,
cliques com `h.click(...)` ou `h.clickText(...)` e confere um trecho de
`h.text()` mais `h.checkGeometry(w, ht)`.

Com os testes verdes, a skill marca o item:

```markdown
- [x] `mycli orders list --json` sem `shop.token` sai com 4 e envelope de erro.
```

## Regras que a skill segue

- **Um arquivo `*_test.go` por pacote, em inglês.** Nomes de arquivo,
  testes, variáveis e mensagens ficam em inglês, como o resto do código do
  kit.
- **CLI em subprocesso.** Compila o binário em `t.TempDir()` com
  `CGO_ENABLED=0`, passa `config.HomeVariable()` para outra pasta
  temporária e `NO_COLOR=1`. O teste vê o binário como a pessoa vê, sem
  cores que atrapalham a comparação.
- **Exit code antes da saída.** Cada chamada, inclusive as de preparo, tem o
  código conferido com `app.ExitCode`, pois um retorno JSON válido também
  precisa informar o código previsto pelo contrato.
- **Contrato público, não implementação.** As assertions conferem `data`,
  `text` e o envelope. Copiar a lógica do command no teste só prova que o
  código é igual a ele mesmo.
- **MCP sem rede.** O teste usa o SDK real, mas tools de rede recebem
  respostas locais controladas. Assim a suíte roda no CI sem cadastro externo.
- **TUI por trecho.** Um trecho do frame e uma transição bastam. Snapshot
  do frame inteiro quebra a cada ajuste de layout.
- **Fixtures sintéticas.** `config.MasterKeyVariable()` sai do ambiente do
  subprocesso. Testes in-process de config e TUI usam `t.Setenv` (sem
  `t.Parallel()`), para que um teste não contamine o próximo.
- **Recursos fechados.** Subprocessos, sessões MCP e bancos fecham com
  `defer` ou `t.Cleanup` mesmo quando uma assertion falha.
- **Assertion não enfraquece.** Se o contrato falha, a skill descreve a
  falha. Ela só mexe no código de produção quando o pedido inclui a
  correção.
- **Marca na spec, não no `CLISPEC.md`.** Fechar a spec e mudar o status
  para `done` é trabalho da `termfy-spec`. Um item sem teste fica `[ ]`.

## O que ela entrega

No relatório final, a skill lista:

- os arquivos `*_test.go` em `internal/` alterados;
- os comportamentos cobertos, com o texto da tarefa e dos itens de
  `## Tests` relacionados;
- os comandos executados (`go test ./internal/<pacote>/...`,
  `make vet && make fmt`, `make test`, `make test-template`,
  `make validate`);
- a quantidade de testes que passaram e falharam;
- as limitações restantes e os casos que não se aplicam, com o motivo.

A spec aberta recebe `[x]` nos itens cobertos. Valores reais de
credenciais não aparecem no relatório. Quando o pedido é só de testes, a
skill relata ao responsável pela implementação o item apto a ser marcado.

## Próxima skill

Com a entrega coberta, siga para a [termfy-review](termfy-review.md), que
confronta o código e os testes com o Behavior e o Design da spec.
