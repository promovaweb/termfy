# termfy-database no kit Go

Complementa o `SKILL.md`, o `migrations.md` e o `repositories.md` com os
caminhos, as APIs e os comandos do `termfy-starter-kit-go`.

No kit em Go o banco já existe e está em uso. O projeto acrescenta tabelas e
repositórios; não copia módulo de abertura nem command `db`.

## Leia antes

- `docs/configuration.md` e `docs/architecture.md`: onde ficam os dados do binário.
- Os stubs `template/db/database.go`, `template/db/command.go`,
  `template/db/migrations/0001-create-notes.sql`,
  `template/db/repository.go`, `template/db/repository_test.go` e
  `template/README.md`.

## Regras

1. As migrations do projeto ficam na pasta de migrations do pacote `db` (a
   partir do stub `template/db/migrations/0001-create-notes.sql`), com nome
   `NNNN-<name>.sql` e número a partir de `0001`. O `go:embed` inclui o arquivo
   novo sozinho: não há índice para editar.
2. As tabelas reservadas do kit não devem ser alteradas por migrations do
   projeto: `settings`, `credentials`, `vault_meta`, `schema_migrations`,
   `call_log` e tudo que começa com `auth_` ou `sqlite_`.
3. Use `modernc.org/sqlite` (Go puro, já em `go.mod`, com `CGO_ENABLED=0`).
   Não acrescente driver com CGO nem ORM.
4. Use uma única abertura migrada por processo para `~/.<bin>/data.db`
   (`OpenDatabase` de `template/db/database.go` ou a conexão central do
   projeto quando já existir).
5. Escrita que lê antes de gravar usa transação imediata (`BEGIN IMMEDIATE`).
   O painel, a CLI e o MCP podem gravar ao mesmo tempo, em processos
   diferentes. Dentro da transação, use só o `tx`.
6. Preferência simples é setting e segredo é credencial: siga a `termfy-config`
   em vez de criar tabela para eles.
7. Erros do SQLite viram `*app.Error` (`app.ClassifyFSError` ou
   `app.NewError`).
8. Testes usam `OpenDatabase(":memory:", true)`.

## Passos

1. Se o projeto ainda não ativou o banco, copie `template/db/database.go` e
   `template/db/command.go` para o pacote `db` do projeto e remova a linha
   `//go:build termfytemplate`.
2. Copie `template/db/migrations/0001-create-notes.sql` como modelo e escreva
   a migration da spec com o próximo número.
3. Copie `template/db/repository.go` e `template/db/repository_test.go` para o
   recurso novo no pacote `db`, removendo `//go:build termfytemplate`.
4. Ligue o repositório aos commands, tools, rotas e telas da spec.
5. Documente a tabela na documentação do projeto.
6. Rode `make build` e, com `<BIN>_HOME` numa pasta temporária, execute
   `<bin> db status` e `<bin> db migrate --json`: as migrations precisam
   chegar à versão nova.
7. Rode `make validate`.

## Migrations

```text
internal/
  db/
    database.go              OpenDatabase(), Migrate(), FileStatus(), WithWriteTx()
    kit/                     série do kit, não editar
    migrations/              série do projeto
      0001-create-orders.sql
      0002-add-orders-status.sql
    orders.go                repositório da tabela orders
    orders_test.go           testes com :memory:
```

Exemplo de `0001-create-orders.sql`:

```sql
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  external_id TEXT NOT NULL UNIQUE,
  total_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX orders_created_at ON orders (created_at);
```

`CheckMigrations()` recusa versão fora de sequência, repetida e SQL vazio. A
tabela `schema_migrations` registra cada migration com a origem (`kit` ou
`project`). Antes de mudar um banco que já tem tabelas, `Migrate()` copia o
arquivo para `data.db.<AAAAMMDD-HHMMSS>.bak`. Um banco mais novo que o
binário é recusado com exit code 3.

## Backup, limpeza diária e registro de chamadas

- `backup export` copia o banco inteiro, com as tabelas do projeto: não há
  nada a registrar. Só `credentials` e `auth_keys` são cifradas de novo na
  restauração, por isso segredo em tabela própria não sobrevive à troca de
  servidor. Arquivo gravado fora do banco também fica de fora.
- Tabela com prazo de guarda ganha uma tarefa de limpeza diária no agendador
  quando o `serve` ou o `mcp` estiver no ar.
- `call_log` já guarda quem chamou a API e o MCP, quando e com qual status,
  quando `logs.enabled` está ligado. Não crie outra tabela para isso.

## Repositórios

```go
package db

import (
    "database/sql"
    "fmt"

    "github.com/promovaweb/termfy-starter-kit-go/internal/app"
)

// Order is one row of the orders table.
type Order struct {
    ID         int64  `json:"id"`
    ExternalID string `json:"externalId"`
    TotalCents int64  `json:"totalCents"`
    CreatedAt  string `json:"createdAt"`
}

// ListOrders lists orders, newest first, up to limit.
func ListOrders(conn *sql.DB, limit int) ([]Order, error) {
    if limit <= 0 {
        limit = 50
    }
    rows, err := conn.Query(
        "SELECT id, external_id, total_cents, created_at FROM orders ORDER BY created_at DESC, id DESC LIMIT ?",
        limit,
    )
    if err != nil {
        return nil, err
    }
    defer rows.Close()
    orders := []Order{}
    for rows.Next() {
        var o Order
        if err := rows.Scan(&o.ID, &o.ExternalID, &o.TotalCents, &o.CreatedAt); err != nil {
            return nil, err
        }
        orders = append(orders, o)
    }
    return orders, rows.Err()
}

// GetOrder returns one order or raises NOT_FOUND.
func GetOrder(conn *sql.DB, id int64) (Order, error) {
    var o Order
    err := conn.QueryRow(
        "SELECT id, external_id, total_cents, created_at FROM orders WHERE id = ?",
        id,
    ).Scan(&o.ID, &o.ExternalID, &o.TotalCents, &o.CreatedAt)
    if err == sql.ErrNoRows {
        return Order{}, app.ErrNotFound(fmt.Sprintf("Order %d not found.", id))
    }
    return o, err
}
```

Command, tool, rota da API ou tela:

```go
conn, err := config.DataDB()
if err != nil {
    return cli.Result{}, err
}
orders, err := db.ListOrders(conn, 50)
if err != nil {
    return cli.Result{}, err
}
return cli.Result{
    Data: map[string]any{"count": len(orders), "orders": orders},
    Text: fmt.Sprintf("%d order(s)", len(orders)),
}, nil
```

`config.DataDB()` cria `data.db` quando ele não existe. Um command que só lê
e pode rodar antes do primeiro uso confere antes com
`config.Exists(config.DatabasePath())` e responde com a lista vazia.

Na tool MCP, converta `*app.Error` esperado em resultado com `IsError: true`
via `errorResult(appErr.Message)`.

Testes:

```go
conn, err := OpenDatabase(":memory:", true)
if err != nil {
    t.Fatal(err)
}
defer conn.Close()
```

## Compatibilidade

Starter kit Go (`termfy-starter-kit-go`), com os stubs em `template/db/`.
Confira com `make validate` e `make test-template`.
