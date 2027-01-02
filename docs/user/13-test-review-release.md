# Testar, revisar e publicar

Uma spec só fecha quando os testes de aceite passam. Uma versão só sai
quando as specs dela estão fechadas e a revisão não encontrou problema
grave. Este capítulo mostra as três skills que cuidam disso:
[termfy-test](skills/termfy-test.md),
[termfy-review](skills/termfy-review.md) e
[termfy-release](skills/termfy-release.md).

## 1. Testes nos quatro modos

Peça:

> Use a skill termfy-test para cobrir os testes da spec 0001.

A skill lê a seção `## Tests` da spec e escreve um teste para cada item,
no modo certo. O starter kit já traz um exemplo de cada padrão nos pacotes
de `internal/`.

| Modo | Como o teste roda | Arquivo de referência |
| --- | --- | --- |
| CLI | o binário num subprocesso, com pasta de dados temporária | `internal/cli/commands/cli_test.go` |
| MCP | uma conversa real pelo stdio, com o cliente do SDK Go | `internal/mcpserver/integration_test.go` |
| TUI | a interface no harness de teste do Bubble Tea, conferida pelo frame | `internal/tui/shell_test.go` |
| web | rotas, permissões e login por HTTP, sobre `httptest` | `internal/server/server_test.go` |
| config | settings e cofre numa pasta temporária | `internal/config/config_test.go` |

### CLI num subprocesso

O teste executa o binário compilado para teste e confere exit code,
stdout e stderr. A variável `<BIN>_HOME` aponta para `t.TempDir()`. Assim
o teste não mexe no seu `~/.mycli/`:

```go
func TestConfigGetUnknownKey(t *testing.T) {
    res := runCLI(t, t.TempDir(), "config", "get", "does.not.exist", "--json")
    if res.ExitCode != 3 {
        t.Fatalf("expected exit 3, got %d", res.ExitCode)
    }
}
```

### MCP pelo stdio

O teste abre o servidor como um cliente de agente abriria e chama as
tools pelo protocolo, usando o SDK oficial do MCP em Go:

```go
res, err := session.CallTool(ctx, &mcp.CallToolParams{Name: "credentials_status"})
if err != nil {
    t.Fatal(err)
}
// Confere que nenhum valor secreto foi retornado em structuredContent
```

Esse teste pega um problema comum: um `fmt.Println` esquecido escreve
texto em stdout, quebra o JSON-RPC e a conversa com o agente cai.

### TUI pelo frame

O harness de teste desenha a interface em memória. O teste envia teclas
e confere o texto do frame:

```go
h := newHarness(t, 120, 32)
if !strings.Contains(h.View(), "Overview") {
    t.Fatalf("expected Overview in frame")
}
```

Com cada teste verde, a skill marca `[x]` no item correspondente de
`## Tests`. Um item só é marcado depois que o teste roda.

## 2. Revisão por gravidade

Peça:

> Use a skill termfy-review para revisar a entrega da spec 0001.

A skill lê o diff, a spec e o código e roda as verificações. Ela não
edita nada: relata cada achado com gravidade, arquivo, linha, efeito e
correção sugerida.

| Nível | Quando | Exemplo |
| --- | --- | --- |
| P0 | segredo real exposto ou perda de dados imediata | valor do cofre devolvido por uma tool |
| P1 | fluxo principal quebrado ou proteção essencial ausente | texto em stdout interrompe o JSON-RPC |
| P2 | comportamento errado localizado ou contrato descumprido | exit code errado; option sem description |
| P3 | apresentação ou manutenção, sem mudar o resultado | comentário em português no código |

Um relatório tem esta forma:

```text
1. [P2] internal/cli/commands/orders.go:31 | Sem shop.token, orders list sai com 5 em vez de 4. | Deixar o erro de config.GetCredential subir sem convertê-lo em erro de rede.
2. [P3] internal/api/shop.go:12 | Comentário em português. | Traduzir para inglês.

Testes: make validate passou.
Conferência manual: orders_list está no código e falta na Surface da spec.
```

Você escolhe o que corrigir. Depois das correções, peça uma revisão nova
até não restar P0, P1 nem P2.

## 3. Fechar a spec

Com todas as tarefas e testes marcados, peça à
[termfy-spec](skills/termfy-spec.md) para fechar a spec. O agente aplica
a Surface às tabelas do `CLISPEC.md`, troca o status para `done` e
registra a data. O capítulo
[Descrever e especificar](10-describe-and-specify.md) mostra o ciclo.

## 4. Publicar

Peça:

> Use a skill termfy-release para publicar a versão 0.2.0 do mycli.

A skill segue esta ordem:

1. Confere `git status`, a branch e o índice de specs. Uma spec
   `in_progress` com código no repositório indica entrega incompleta.
2. Atualiza `version` no `termfy.toml` e move as entradas de
   `Unreleased` para a versão nova no `CHANGELOG.md`.
3. Roda `make opencli` se o registry mudou e `make validate`.
4. Faz o commit `release: mycli v0.2.0` e cria a tag `v0.2.0`.
5. Envia a `main` e só essa tag.
6. Acompanha o workflow `release.yml`, que compila os cinco executáveis e
   gera o `SHA256SUMS`.
7. Baixa o executável da sua plataforma, confere o checksum e roda
   `--version`.

O changelog segue o formato Keep a Changelog e pode citar as specs:

```markdown
## [0.2.0] - 2026-11-14

### Adicionado

- Command `orders list` e tool `orders_list` para consultar pedidos
  (spec 0001).
```

Uma tag publicada não se move. Se o workflow falhar, a correção sai numa
versão nova.

## 5. Conectar o agente

Com o binário instalado no `PATH`, a
[termfy-mcp-client](skills/termfy-mcp-client.md) grava a configuração no
cliente de agente que você usa e confere a conexão. A configuração mínima
é a mesma que a aba Overview sugere:

```json
{ "command": "mycli", "args": ["mcp"] }
```

## Próximo passo

A Parte 3 traz a referência completa: [CLI](03-cli.md), [TUI](04-tui.md),
[MCP](05-mcp.md), [configuração](06-configuration-and-credentials.md),
[publicação](08-publishing.md) e uma página por skill.
