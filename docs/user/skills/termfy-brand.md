# termfy-brand

A skill `termfy-brand` ajusta a identidade do binário depois do setup:
nome do executável e os campos que o apresentam no terminal e nos agentes.
Ela também altera os créditos e a aparência da TUI, usando os arquivos
responsáveis por cada campo. A tabela deste guia mostra essas origens. A skill
mantém essa fonte em ordem para que `--version`, `about`, a aba About, o
OpenCLI e o servidor MCP mostrem os mesmos valores. No fim, você tem os
campos novos aplicados, as superfícies conferidas e o `make validate`
verde.

## Quando usar

Use a `termfy-brand` nestas situações:

- A loja mudou de nome e o `mycli` precisa de outro título ou descrição.
- Você quer a cor da marca no destaque da TUI.
- Você quer acrescentar um crédito, um site ou uma licença à aba About.
- Você precisa renomear o executável depois que o projeto já existe.

Prefira outra skill nestes casos:

- O repositório acabou de sair do template e ainda responde `termfy`: use
  [termfy-init](termfy-init.md), que faz o rename inicial.
- Você quer mudar o propósito, os públicos ou os limites do binário: use
  [termfy-clispec](termfy-clispec.md). Identidade é nome e aparência, não
  escopo.
- Você quer uma screen nova ou um layout diferente: use a `termfy-tui`.

## Como pedir

Para trocar a cor e o autor:

> Use a skill termfy-brand para usar a cor #e4572e como destaque da TUI
> do mycli e trocar o autor para Loja Exemplo Ltda.

Para acrescentar um crédito:

> Use a skill termfy-brand para acrescentar aos créditos do mycli a API da
> loja, com o papel "orders and customers API" e o site da loja.

Para renomear o executável:

> Use a skill termfy-brand para renomear o mycli para lojacli, mantendo o
> título My CLI.

## O que a skill faz

1. Lê o estado atual com `git status --short` e
   `go run . about --json`.
2. Mostra cada campo que muda, com o valor atual e o proposto lado a lado.
   Depois, espera a sua confirmação.
3. Aplica os campos no `termfy.toml`. Para créditos, edita
   `internal/app/manifest.go`. Para cores e glifos, edita
   `internal/tui/theme.go`.
4. Se o `bin` mudou, roda `go run ./tools/init --name <bin>` e ajusta o
   título e a linha do `bin` no `CLISPEC.md`.
5. Roda `make opencli` e `make validate`.
6. Confere as superfícies: `go run . --version`,
   `go run . about`, `go run . --help | head`,
   `go run . mcp --list` e a aba About nos testes de
   `internal/tui/shell_test.go` (ou `go run .` em um terminal).
7. Registra a mudança no `CHANGELOG.md` do projeto.

## Exemplo

Cada campo vive em um lugar e alimenta várias superfícies. A skill segue
esta tabela de origens:

| Campo | Onde fica | Onde aparece |
| --- | --- | --- |
| `bin` | `bin` no `termfy.toml` | `~/.<bin>/`, `<BIN>_HOME`, `<bin>://`, `--version`, `--help` |
| `title` | `title` no `termfy.toml` | cabeçalho da TUI, aba About, `about`, OpenCLI |
| `description` | `description` no `termfy.toml` | `--help`, cabeçalho da TUI, OpenCLI, MCP |
| `author`, `site` | `termfy.toml` | `about`, aba About, OpenCLI |
| `license` | `license` no `termfy.toml` | `about`, aba About, OpenCLI |
| créditos | `defaultCredits` em `internal/app/manifest.go` | `about`, aba About, tool MCP `about` |
| paleta | `DefaultTerminalSlots` em `internal/tui/theme.go` | toda a TUI |

Para a cor de marca do primeiro exemplo, a skill altera só os papéis de
destaque. No tema `terminal`, ela escolhe o slot ANSI mais próximo em
`DefaultTerminalSlots`. O terminal define a cor exibida.

O relato chega como uma tabela de antes e depois:

```text
Campo              Antes          Depois
author             Loja Exemplo   Loja Exemplo Ltda
accent (terminal)  ANSI 4         ANSI 1

Arquivos: termfy.toml, internal/tui/theme.go, docs/opencli.json, CHANGELOG.md
Conferido: --version, about, --help, aba About, mcp --list
```

## Regras que a skill segue

- **Uma fonte de identidade.** Os valores ficam no `termfy.toml` na raiz
  (`bin`, `title`, `version`, `description`, `author`, `site`, `repository`,
  `license`, `starter_kit` e `[[links]]`). O `embed.go` embute o arquivo, o
  `internal/app/manifest.go` carrega dali e as superfícies leem do manifest.
  Um valor copiado em outro arquivo fica velho na próxima mudança.
- **Créditos ficam em `defaultCredits`.** Cada crédito tem nome, papel e URL.
  A skill não remove Go, Cobra, Bubble Tea e MCP Go SDK enquanto o binário
  os usa, porque o crédito descreve o que roda de fato.
- **Mudar `bin` é um rename.** A skill usa `go run ./tools/init --name <bin>`,
  que reescreve `termfy.toml`, `go.mod`, imports nos arquivos `.go`,
  `Makefile`, `.goreleaser.yaml`, `.env.example`, `README.md`, `AGENTS.md`,
  `CHANGELOG.md` e workflows. A pasta `~/.<bin>/`, o prefixo `<BIN>_` e o
  esquema `<bin>://` mudam junto. A skill avisa que as configurações e as
  credenciais antigas ficam na pasta antiga.
- **O título fica no rename.** Sem `--title`, o script mantém o título
  atual ("My CLI" continua "My CLI"). Para trocar os dois, passe
  `--name` e `--title` na mesma chamada.
- **`description` em inglês, abaixo de 80 caracteres.** Ela aparece no
  `--help`, no cabeçalho da TUI e no OpenCLI. Acima disso, o cabeçalho
  corta o texto.
- **Cores por papel.** A marca escolhe o slot ANSI em `DefaultTerminalSlots`.
  O tema do terminal determina a cor de cada slot.
- **Contraste mínimo de 4.5:1.** A skill confere `text` sobre `surface` e
  `keyText` sobre `keyBackground`. Abaixo disso, a leitura fica difícil em
  vários terminais.
- **About e `about` mostram o mesmo.** Os dois leem `AboutData()` em
  `internal/cli/commands/about.go`. Um campo novo entra nessa função e
  aparece nas duas superfícies.
- **Sem logo em ASCII.** O cabeçalho da TUI usa o glifo `▌` mais o título.
  Para um glifo próprio, a skill troca `Glyphs` em
  `internal/tui/theme.go`, que ocupa uma célula em vez de várias linhas.
- **OpenCLI regenerado.** Depois de qualquer mudança, a skill roda
  `make opencli`, porque o bloco `info` do `docs/opencli.json` muda junto
  e o `opencli-check` falharia.
- **`CLISPEC.md` alinhado à mão.** O título, o `bin` e a `description` do
  `CLISPEC.md` precisam bater com o `termfy.toml`. A skill não altera a
  Surface nem o índice `## Specs`, porque identidade não muda o que o
  binário faz.

## O que ela entrega

A skill relata:

- os campos alterados, com o valor anterior e o novo;
- os arquivos alterados;
- as superfícies conferidas;
- o aviso do rename da pasta `~/.<bin>/` quando o `bin` mudou.

Arquivos que podem mudar: `termfy.toml`, `internal/app/manifest.go`,
`internal/tui/theme.go`, `internal/tui/screens/about.go` (painel "Standards"),
`internal/cli/commands/about.go`, `docs/opencli.json`, `CLISPEC.md` e
`CHANGELOG.md`. No rename, também `go.mod`, `Makefile`, `.goreleaser.yaml`,
`.env.example`, `README.md`, `AGENTS.md` e os workflows.

## Próxima skill

Se o projeto ainda não tem `CLISPEC.md`, siga para a
[termfy-clispec](termfy-clispec.md). Se ele já tem, volte ao trabalho da
spec aberta com a [termfy-spec](termfy-spec.md) ou deixe a
[termfy](termfy.md) escolher o próximo passo.
