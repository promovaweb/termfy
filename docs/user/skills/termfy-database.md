# termfy-database

A `termfy-database` guarda no SQLite o que o seu binário precisa lembrar
entre execuções. Ela cria as tabelas por migration, escreve um repositório
por tabela e o liga aos commands, tools, rotas da API, páginas e screens. O
banco já existe no kit em Go e a skill acrescenta as suas tabelas. No fim,
você tem o arquivo `~/.<bin>/data.db`, migrations embutidas no executável,
testes com banco em memória verdes e o binário compilado aplicando o schema
fora do repositório.

## Quando usar

Use esta skill quando a spec aberta descrever informações que precisam
sobreviver ao fim do processo:

- um histórico de consultas que você quer rever depois;
- um cache local de pedidos baixados da API da loja;
- uma fila de tarefas que o binário processa aos poucos;
- notas ou registros próprios, criados pelo CLI e lidos pela TUI.

Não use para preferências nem para segredos. Preferência é setting,
declarada pela [termfy-config](termfy-config.md). Token e
senha vão para o cofre, também pela `termfy-config`. Se a necessidade de
guardar registros aparecer no meio de outra tarefa, volte à
[termfy-spec](termfy-spec.md) para registrar a mudança antes de implementar.
As skills que criam commands, tools e endpoints perguntam o que precisa ficar
guardado e chamam esta quando a resposta pede uma tabela.

## Como pedir

Para criar o banco pela primeira vez:

> Use a skill termfy-database para implementar a spec 0003, que guarda
> notas locais na tabela `notes` e expõe os commands `db status` e
> `db migrate`.

Para evoluir uma tabela que já saiu em release:

> Use a skill termfy-database para acrescentar a coluna `pinned` à tabela
> `notes`, conforme a spec 0004, sem editar a migration já publicada.

Para levar o repositório aos quatro modos:

> Use a skill termfy-database para ligar o repositório de notas ao command
> `notes list`, a uma tool MCP e a uma screen da TUI.

## O que a skill faz

1. Roda `git status --short` e lê a spec aberta em `specs/`. Ela confere que
   a seção Surface lista as tabelas com colunas e que o Design descreve a
   migration. Se faltar, ela devolve o trabalho à `termfy-spec`.
2. Se o projeto ainda não ativou o pacote `internal/db/`, copia
   `template/db/database.go` e `template/db/command.go` para o projeto e
   remove a build tag `//go:build termfytemplate`.
3. Cria a migration em `internal/db/migrations/NNNN-<name>.sql`, a partir de
   `template/db/migrations/0001-create-notes.sql`, com a próxima versão. O
   `go:embed` inclui o arquivo novo sozinho, sem índice para editar.
4. Cria o repositório de cada tabela em `internal/db/<resource>.go`, a
   partir de `template/db/repository.go`.
5. Quando a spec pede `db status` e `db migrate`, registra o command `db`
   em `internal/cli/commands/root.go`.
6. Liga o repositório aos commands, tools, rotas e screens: abre o banco na
   operação e usa transação imediata (`BEGIN IMMEDIATE`) nas escritas que
   leem antes de gravar.
7. Escreve os testes em `internal/db/<resource>_test.go`, a partir de
   `template/db/repository_test.go`.
8. Documenta o banco em `docs/configuration.md` e os commands novos em
   `docs/cli.md`.
9. Roda `make build` e executa o binário de `dist/` numa pasta vazia, com
   `<BIN>_HOME` temporário, para provar que as migrations estão embutidas.
10. Confere à mão cada tabela de Surface contra os `CREATE TABLE` e
    `ALTER TABLE` das migrations.
11. Roda `make validate` e marca `[x]` nas tarefas `#termfy-database`
    concluídas na spec.

## Exemplo

A spec pede uma tabela de notas. A migration é o arquivo
`internal/db/migrations/0001-create-notes.sql`:

```sql
CREATE TABLE notes (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX notes_created_at ON notes (created_at);
```

O `go:embed` embute todos os arquivos `.sql` de `internal/db/migrations/` no
executável. `CheckMigrations()` recusa versão fora de sequência, repetida ou
SQL vazio.

O repositório em `internal/db/notes.go` concentra o SQL da tabela. Cada
função recebe `*sql.DB` aberto e usa parâmetros posicionais:

```go
func GetNote(conn *sql.DB, id int64) (Note, error) {
    var n Note
    err := conn.QueryRow(
        "SELECT id, title, body, created_at FROM notes WHERE id = ?",
        id,
    ).Scan(&n.ID, &n.Title, &n.Body, &n.CreatedAt)
    if err == sql.ErrNoRows {
        return Note{}, app.ErrNotFound(fmt.Sprintf("Note %d not found.", id), nil)
    }
    return n, err
}
```

O teste em `internal/db/notes_test.go` abre um banco `:memory:` por caso.
Assim os testes não usam `~/.<bin>/`:

```go
func TestNotesRepository(t *testing.T) {
    conn, err := OpenDatabase(":memory:", true)
    if err != nil {
        t.Fatal(err)
    }
    defer conn.Close()

    note, err := AddNote(conn, "First", "")
    if err != nil {
        t.Fatal(err)
    }
    got, err := GetNote(conn, note.ID)
    if err != nil || got.Title != "First" {
        t.Fatalf("expected First, got %+v (%v)", got, err)
    }
    if err := RemoveNote(conn, note.ID); err != nil {
        t.Fatal(err)
    }
}
```

Meses depois, a spec 0004 pede notas fixadas. A migration 0001 já saiu em
release, então a skill cria `internal/db/migrations/0002-add-notes-pinned.sql`
com `ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0`. Ao
abrir um banco na versão 1, `Migrate()` copia o arquivo para
`data.db.<AAAAMMDD-HHMMSS>.bak` antes de aplicar a 2.

A seção Surface da spec lista a tabela. A linha vai para `### Storage`
do `CLISPEC.md` quando a spec fecha:

```markdown
| Tabela | Coluna | Tipo | Chave primária | Not null |
| --- | --- | --- | --- | --- |
| `notes` | `id` | `INTEGER` | sim | sim |
| `notes` | `title` | `TEXT` | não | sim |
| `notes` | `body` | `TEXT` | não | sim |
| `notes` | `created_at` | `TEXT` | não | sim |
```

## Regras que a skill segue

- **Tabela prevista na spec.** Toda tabela aparece na Surface antes de existir.
  As tabelas reservadas do kit (`settings`, `credentials`, `vault_meta`,
  `schema_migrations`, `call_log`, `auth_*` e `sqlite_*`) não são alteradas
  por migrations do projeto.
- **Um arquivo por binário.** O banco fica em `~/.<bin>/data.db`. Com
  `<BIN>_HOME`, testes e CI usam uma pasta descartável.
- **Schema muda só por migration.** Uma migration por arquivo `.sql`,
  versões a partir de `0001`, em sequência. Migration publicada não é
  editada, porque bancos já instalados aplicaram a versão antiga.
- **Migrations embutidas com `go:embed`.** O compilador embute os arquivos
  `.sql` no executável. O binário compilado roda onde o repositório não
  existe, então ler `.sql` do disco quebraria a instalação.
- **`OpenDatabase()` aplica as pendentes.** Ele liga foreign keys, usa WAL
  e aplica cada migration na sua transação. Um banco mais novo que o
  binário é recusado com exit code 3, para que uma versão antiga não grave
  sobre um schema que ela não conhece.
- **`modernc.org/sqlite`, sem CGO e sem ORM.** O driver Go puro já está em
  `go.mod` e entra no executável compilado com `CGO_ENABLED=0`.
- **SQL só no repositório.** Commands, tools e screens chamam as mesmas
  funções. Os quatro modos leem e gravam do mesmo jeito.
- **Segredo fica no cofre.** Token lido por `config.GetCredential()` não vai
  para tabela sua: só as credenciais do kit são cifradas dentro do `data.db`.
- **Histórico com prazo.** Tabela que só cresce ganha um setting de dias, um
  command de limpeza ou os dois.
- **Erros viram `*app.Error`.** `app.ExitConfig` (3) para banco ilegível ou
  schema incompatível, `app.ExitPermission` (7) para pasta sem acesso,
  `app.ExitNotFound` (6) para linha ausente. Você recebe uma mensagem
  correspondente à falha.
- **Backup no lugar de rollback.** Não há migration de volta. Por isso
  `Migrate()` copia o arquivo com `VACUUM INTO` antes de mudar um schema
  existente. Para voltar, você fecha o binário e troca `data.db` pelo
  backup.
- **Tabelas na superfície.** Nenhum script compara o schema com a spec. A
  skill confere lendo as migrations. A `termfy-review` repete a leitura.

## O que ela entrega

No relatório final, a skill lista:

- as tabelas criadas e a versão do schema;
- os arquivos novos, em geral `internal/db/migrations/NNNN-<name>.sql`,
  `internal/db/<resource>.go` e `internal/db/<resource>_test.go`;
- `internal/cli/commands/db.go` e o registro em
  `internal/cli/commands/root.go`, quando a spec pede `db status` e
  `db migrate`;
- os commands, tools, rotas e screens que usam o banco;
- o resultado dos testes e do binário compilado numa pasta vazia;
- as alterações em `docs/configuration.md` e `docs/cli.md`;
- os itens `#termfy-database` marcados na spec.

## Próxima skill

Com o repositório pronto, siga para a [termfy-cli](termfy-cli.md) ou a
[termfy-command-set](termfy-command-set.md), que criam os commands que
chamam as funções. Depois vêm a [termfy-mcp](termfy-mcp.md), a
[termfy-tui](termfy-tui.md) e a [termfy-test](termfy-test.md).
