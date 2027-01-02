# Comandos e arquivos do kit em Go

O Termfy usa o starter kit em Go (`promovaweb/termfy-starter-kit-go` com
`promovaweb/go-sdk`), com TUI, CLI, servidor MCP stdio e modo web no mesmo
executável. As skills dizem o que fazer; esta tabela diz qual comando ou arquivo
faz cada ação no kit em Go. Confirme `stack = "go"` em `termfy.toml` ou a
presença de `go.mod` na raiz do projeto.

As skills que só citam um ou dois comandos apontam para esta tabela em vez de
ganhar um `references/go/guide.md` próprio. As skills com mais conteúdo de
linguagem têm o seu guide e consultam esta tabela para os comandos comuns.

| Ação | Go |
| --- | --- |
| Rodar em desenvolvimento | `go run . <args>` ou `make dev ARGS="<args>"` (sem argumentos abre a TUI; `go run . mcp` sobe o servidor MCP; `go run . serve` sobe o modo web) |
| Rename do kit (nome, título e metadados iniciais) | `go run ./tools/init --name <bin> ...` ou `make init ARGS="--name <bin> ..."` (`tools/init/main.go`) |
| Testes | `make test` (`go test ./...`), ou `go test ./internal/<pacote>/...` para um pacote; `make test-template` para os stubs |
| Conferir tipos | `make vet` (`go vet ./...`) e `make fmt` (`command gofmt -l .`) |
| Validação completa | `make validate` (fmt, vet, test, test-template, docs-check, skills-check, agents-check, opencli-check, web-check e build) |
| Gerar o OpenCLI | `make opencli`, que grava `docs/opencli.json`; `make opencli-check` (`go run ./tools/checkopencli`) confere |
| Conferir docs | `make docs-check` (`go run ./tools/checkdocs`) |
| Conferir skills | `make skills-check` (`go run ./tools/checkskills`) |
| Instalar e atualizar skills | `make skills-install` e `make skills-update` |
| Build | `make build` (`CGO_ENABLED=0 go build -o dist/<bin> .`) e `make build-all` (todas as plataformas), definidos no `Makefile` |
| Metadados e versão | `termfy.toml` na raiz (embutido via `embed.go`); leitura e créditos em `internal/app/manifest.go` |
| Registro de commands | `Root()` em `internal/cli/commands/root.go`, um arquivo por command em `internal/cli/commands/` |
| Registro de telas | `All()` e `IDs` em `internal/tui/screens/registry.go`, um arquivo por tela em `internal/tui/screens/` |
| Registro de páginas web | rotas em `web/app/app.tsx` e menu `NAV` em `web/app/shell.tsx`, um arquivo por página em `web/pages/`; `make web` regrava `internal/web/dist/` |
| Registro de tools | `buildToolDefs` em `internal/mcpserver/server.go`, um grupo de tools por arquivo `internal/mcpserver/tools_<grupo>.go` |
| Tabela de exit codes | `internal/app/exitcodes.go` |
| Schema de settings | `settingsSchema` em `internal/config/settings.go` |
| Leitura de credenciais | `config.GetCredential("<nome>")` de `internal/config/credentials.go` |
| Ler JSON ou YAML de uma documentação | `go run` com `encoding/json` da biblioteca padrão ou `jq` |
| Banco de dados | `template/db/`, com `modernc.org/sqlite`, migrations embutidas e testes em memória para `~/.<bin>/data.db` |
| Distribuição em container | `Dockerfile` multi-stage e `docker-compose.yml` com Cloudflare Tunnel na mesma rede; `make docker-build`, `docker compose up -d`; dados em volume na pasta `<BIN>_HOME` |

## O binário é um sistema com banco

No kit em Go, o banco já vem pronto. Toda evolução que cria um recurso, um
endpoint, uma opção ou uma integração responde a uma pergunta: **o que o
sistema precisa lembrar depois que esta chamada termina?** Use esta tabela:

| O que a evolução precisa lembrar | Onde fica | Skill |
| --- | --- | --- |
| Preferência ajustável por quem usa | setting declarada no schema | `termfy-config` |
| Token, senha ou chave | credencial cifrada | `termfy-config` |
| Registros criados por uma opção, tool ou endpoint | tabela do projeto | `termfy-database` |
| Resposta de API externa consultada muitas vezes | tabela com `fetched_at` e prazo de validade | `termfy-database` |
| Andamento de sincronização, fila ou tarefa longa | tabela com estado e data | `termfy-database` |
| Histórico do que mudou e por quem | tabela própria, sem segredo nem dado que ninguém consulta | `termfy-database` |
| Nada: o dado vive no serviço externo ou só na resposta | não guarde | |

Proponha a tabela junto com o command, a tool e a rota, e deixe a pessoa
aceitar ou recusar. Escreva a escolha na spec, inclusive quando for não
guardar.

## Compatibilidade das skills sem guide

| Skill | Go |
| --- | --- |
| `termfy` | starter kit a partir da v0.1.0: specs em Markdown puro, sem command `spec`; alvos `make dev`, `make skills-check` e `make validate` |
| `termfy-clispec` | starter kit a partir da v0.1.0: specs em Markdown puro, sem command `spec`; identidade lida de `termfy.toml` |
| `termfy-spec` | starter kit a partir da v0.1.0: specs em Markdown puro, sem command `spec`; exit codes em `internal/app/exitcodes.go` |
| `termfy-api-import` | starter kit a partir da v0.1.0: specs em Markdown puro, sem command `spec` |
| `termfy-docs` | starter kit a partir da v0.1.0, com specs em Markdown puro e sem command `spec`; conferência de docs em `tools/checkdocs/main.go` e alvos `make docs-check`, `make opencli` e `make opencli-check` |
| `termfy-release` | starter kit a partir da v0.1.0, com specs em Markdown puro e sem command `spec`; versão e `bin` em `termfy.toml`, build no `Makefile` e `.goreleaser.yaml`, alvos `make validate` e `make opencli` |
