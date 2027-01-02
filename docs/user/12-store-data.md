# Guardar dados

Um binário fica mais útil quando lembra do que já fez: as notas que você
escreveu, os pedidos que baixou, o resultado da última consulta. Tudo isso
vai para um banco SQLite, num arquivo só, `~/.<bin>/data.db`, usando
`modernc.org/sqlite` (Go puro) e os stubs de `template/db/`.

## O que guardar e onde

| Você precisa guardar | Onde fica | Skill |
| --- | --- | --- |
| uma preferência (tema, URL, formato) | setting, em `settings.toml` | [termfy-config](skills/termfy-config.md) |
| um token ou senha | credencial cifrada, em `credentials.json` | [termfy-config](skills/termfy-config.md) |
| registros que crescem com o uso | tabela sua, em `data.db` | [termfy-database](skills/termfy-database.md) |

Ao pedir um endpoint, uma tool ou uma opção nova, diga também o que precisa
continuar disponível amanhã. As skills fazem essa pergunta quando você não
diz.

Se a necessidade aparecer no meio do trabalho, volte à spec antes. A
skill de banco recusa criar tabelas que a spec não lista, porque a tabela
faz parte da superfície do binário.

## 1. A spec com a tabela

Na entrevista da [termfy-spec](skills/termfy-spec.md), diga que o binário
precisa guardar os registros. A Surface ganha a tabela com colunas e
tipos:

```markdown
## Surface

- Adiciona a tabela `notes`: `id INTEGER` chave primária,
  `title TEXT NOT NULL`, `body TEXT NOT NULL` (padrão vazio),
  `created_at TEXT NOT NULL`.
- Adiciona o command `notes add`: Save a note; `title`, `--body <text>`;
  `data` `{ id, title, body, createdAt }`; exit codes 2, 3 e 7.

## Tasks

- [ ] Migration `0001-create-notes` e repositório `internal/db/notes.go`
  `#termfy-database`
- [ ] Command `notes add` `#termfy-cli`
```

## 2. Peça a implementação

> Use a skill termfy-database para a spec 0003. Copie os stubs de
> template/db e crie a tabela notes.

A skill copia `database.go` e o registro de migrations para `internal/db/`,
cria a migration da spec e o repositório, liga o repositório aos commands
e escreve os testes.

## 3. A migration

Cada mudança de schema é um arquivo `.sql` novo em `internal/db/migrations/`,
numerado em sequência e embutido no binário via `//go:embed`:

```sql
CREATE TABLE notes (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX notes_created_at ON notes (created_at);
```

O `//go:embed migrations/*.sql` embute cada arquivo no executável compilado:
o binário roda em máquinas onde o repositório não existe.

`CheckMigrations` recusa versão repetida, buraco na sequência e SQL vazio
quando o pacote carrega. Um erro desses quebra os testes na hora,
antes de chegar à release.

O schema evolui com migrations e backup do arquivo existente:

- **Migration publicada não muda.** Precisa de uma coluna nova? Crie a
  `0002` com `ALTER TABLE`.
- **Não há rollback.** Antes de migrar um banco que já tem schema, o
  binário copia o arquivo para `data.db.v<versão>.bak`.
- **Banco mais novo que o binário é recusado** com exit code 3. Um binário
  antigo não grava sobre um schema que ele não conhece.

## 4. O repositório

O SQL fica só no repositório. Commands, tools e telas chamam as funções
dele:

```go
func AddNote(conn *sql.DB, title, body string, now time.Time) (Note, error) {
    var n Note
    err := conn.QueryRow(
        "INSERT INTO notes (title, body, created_at) VALUES (?, ?, ?) RETURNING id, title, body, created_at",
        title, body, now.UTC().Format(time.RFC3339),
    ).Scan(&n.ID, &n.Title, &n.Body, &n.CreatedAt)
    return n, err
}

func GetNote(conn *sql.DB, id int64) (Note, error) {
    var n Note
    err := conn.QueryRow(
        "SELECT id, title, body, created_at FROM notes WHERE id = ?",
        id,
    ).Scan(&n.ID, &n.Title, &n.Body, &n.CreatedAt)
    if err == sql.ErrNoRows {
        return Note{}, app.ErrNotFound(fmt.Sprintf("Note %d not found.", id))
    }
    return n, err
}
```

Os parâmetros usam placeholders `?`, sem concatenar valores no SQL. As
structs serializam em camelCase (`createdAt`), que é a forma que o
`--json` devolve. Linha ausente vira `NOT_FOUND`, exit code 6.

## 5. O command usa o repositório

O command abre o banco no `Run` e fecha com `defer`:

```go
Run: func(ctx cli.Context) (cli.Result, error) {
    conn, err := db.OpenDatabase("", true)
    if err != nil {
        return cli.Result{}, err
    }
    defer conn.Close()
    note, err := db.AddNote(conn, ctx.Args[0], ctx.StringOption("body"), time.Now())
    if err != nil {
        return cli.Result{}, err
    }
    return cli.Result{Data: note, Text: fmt.Sprintf("Saved note %d.", note.ID)}, nil
},
```

`OpenDatabase` abre `~/.<bin>/data.db`, liga foreign keys, usa WAL e
aplica as migrations pendentes. Você não precisa rodar nenhum passo
de instalação: o primeiro command que abre o banco cria o arquivo.

Se a spec pedir, a skill também copia o command `db` (`template/db/command.go`),
com `db status` (versão do schema e migrations pendentes) e `db migrate`.

## 6. Testes em memória

Cada teste abre o seu banco em memória, sem mexer em `~/.<bin>/`:

```go
func TestNotesRepository(t *testing.T) {
    conn, err := OpenDatabase(":memory:", true)
    if err != nil {
        t.Fatal(err)
    }
    defer conn.Close()

    note, err := AddNote(conn, "First", "", time.Date(2026, 11, 10, 12, 0, 0, 0, time.UTC))
    if err != nil {
        t.Fatal(err)
    }
    notes, err := ListNotes(conn)
    if err != nil || len(notes) != 1 || notes[0].ID != note.ID {
        t.Fatalf("unexpected notes: %v %v", notes, err)
    }
}
```

Por fim, a skill roda `make build` e executa o binário de `dist/` numa
pasta vazia, com `<BIN>_HOME` temporário. Se o banco for criado ali, as
migrations estão embutidas.

## Próximo passo

O capítulo [Testar, revisar e publicar](13-test-review-release.md) fecha o
ciclo: testes nos quatro modos, revisão por gravidade e release.
