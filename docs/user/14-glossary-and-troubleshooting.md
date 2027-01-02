# Glossário e problemas comuns

## Glossário

| Termo | Significado no Termfy |
| --- | --- |
| binário | o executável único compilado em Go (`CGO_ENABLED=0 go build`), com TUI, CLI, MCP e modo web |
| starter kit | o template em Go de onde sai cada binário: `promovaweb/termfy-starter-kit-go` (apoiado em `promovaweb/go-sdk`) |
| projeto derivado | o repositório criado a partir do starter kit, como o `mycli` |
| skill | pasta com `SKILL.md` e `references/` que ensina o agente a fazer uma etapa |
| `CLISPEC.md` | visão macro única do binário: propósito, públicos, limites, superfície entregue e índice das specs |
| spec | arquivo `specs/NNNN-slug.md` que descreve uma evolução, com tarefas e testes |
| Surface | a superfície do binário: commands, screens, tools, resources, prompts, settings, credenciais e tabelas |
| command | entrada da CLI no registry, como `config get` ou `orders list` |
| registry | a árvore de commands em `internal/cli/commands/root.go`; gera ajuda, OpenCLI, completion e referência |
| envelope | a forma do `--json`: `{ ok, command, data }` ou `{ ok, command, error }` |
| exit code | número com que o processo termina; cada família de falha tem um fixo |
| screen | uma aba da TUI, registrada em `internal/tui/screens/registry.go` |
| action | comando de uma screen, com tecla, descrição, ícone e a função que roda; aparece na barra inferior, no help, na paleta e no clique |
| paleta de comandos | busca de ações de todas as abas, aberta com `Ctrl+K` ou `:`; executa pela tecla ou pelo clique |
| toast | mensagem curta no canto inferior direito, empilhada até três, que some em 4 segundos ou com um clique |
| layout responsivo | composição da tela por faixa de largura: `wide` a partir de 120 colunas, `medium` a partir de 80 e `compact` abaixo de 80 |
| Nerd Font | fonte com glifos de ícone; o conjunto `nerd` da TUI depende dela |
| tool | função que o servidor MCP oferece ao agente, com schema em Go (`jsonschema`) |
| resource | conteúdo que o agente lê pelo MCP sem efeito, como `mycli://skill` |
| prompt | roteiro que o servidor MCP oferece para guiar uma conversa |
| efeito | o que uma tool faz: `read`, `write` ou `network` |
| setting | preferência declarada no schema do kit, guardada em `settings.toml` |
| tema `terminal` | tema padrão da TUI, que herda as cores do terminal |
| cofre | segredos cifrados com AES-256-GCM, em `credentials.json` |
| `data.db` | banco SQLite do binário, em `~/.<bin>/` |
| master key | chave do cofre, em `~/.<bin>/master.key` ou em `<BIN>_MASTER_KEY` |
| OpenCLI | formato JSON que descreve a CLI; o binário gera com `--opencli` |
| documentação embutida | `docs/` dentro do binário, lida com `--skill` ou pela tool `skill` |
| migration | arquivo que muda o schema do SQLite, embutido no binário |

## Problemas comuns

### Instalação e setup

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| `go: command not found` | Go fora do `PATH` | instale Go 1.27 ou superior e abra um terminal novo |
| `init` sai com 2 | nome fora da regra | use letras minúsculas, números e hífen, começando por letra |
| `make skills-check` falha | skill ausente ou alterada à mão | peça a `termfy-init` no modo de manutenção das skills |
| o agente não acha as skills | links dos agentes ausentes | rode a manutenção da `termfy-init`, que confere os links |

### CLI

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| o binário sem argumentos imprime a ajuda e sai com 2 | não há TTY (pipe, CI, agente) | passe um command; a TUI precisa de terminal interativo |
| `mycli tui` sai com 8 | NO_TTY | abra num terminal de verdade |
| `Unknown option` e exit code 2 | option fora do registry daquele command | confira com `mycli <command> --help` |
| `make opencli-check` falha no `make validate` | o registry mudou e `docs/opencli.json` não | rode `make opencli` |
| `make docs-check` falha | command ou key sem documentação embutida | peça a [termfy-docs](skills/termfy-docs.md) |

### Configuração e cofre

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| exit code 3 em `config get` | key inexistente | `mycli config schema` lista as keys válidas |
| exit code 4 com `Credential "x" not found` | o segredo não foi gravado | `mycli credentials set x` |
| exit code 4 ao ler o cofre em outra máquina | master key diferente | defina `<BIN>_MASTER_KEY` com a chave original ou grave os segredos de novo |
| exit code 3 com `Database schema ... is newer` | o banco foi usado por uma versão mais nova do binário | atualize o binário; o banco não foi alterado |
| exit code 7 | pasta `~/.<bin>/` sem permissão | confira o dono da pasta; o binário cria com `0700` |

### MCP

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| o cliente conecta e cai em seguida | texto escrito em stdout durante a conversa | mande diagnóstico para stderr; stdout é só do JSON-RPC |
| o cliente não acha o binário | executável fora do `PATH` do cliente | use o caminho absoluto em `command` |
| a tool nova não aparece | não foi registrada em `buildToolDefs` | confira com `mycli mcp --list` |

Para depurar com uma interface, rode o MCP Inspector:

```bash
npx @modelcontextprotocol/inspector go run . mcp
```

### TUI

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| cores diferentes do esperado | a TUI usa os slots ANSI e as cores padrão | confira a paleta do terminal |
| a aba nova não abre com `tui.initialTab` | o id não está nos valores da key | acrescente o id em `Values` da key no `settingsSchema` |
| a tecla da tela não responde | a ação não está em `actions`, ou `onKey` devolve `false` | declare a ação em `actions` com `run`, ou devolva `true` quando a tela consumir a tecla |
| o ícone aparece como quadrado | a fonte do terminal não tem Nerd Font | use `tui.icons unicode` ou instale uma Nerd Font |
| o mouse não seleciona texto | o mouse da TUI está ligado | use `Shift` e arraste, ou `tui.mouse false` |
| "Terminal too small" aparece | a janela está abaixo de 60×16 | aumente a janela ou reduza o zoom do terminal; a tela volta ao crescer |
| o link não abre ou a cópia da URL falha | o terminal não suporta OSC 8 nem OSC 52 | use o command equivalente no CLI; o link mostra a URL no texto |
| o ponteiro não vira mão sobre o clicável | o terminal não aceita formato de ponteiro | siga pela tecla; a ação funciona igual |
| o toast some antes da leitura | a duração é fixa em 4 segundos | repita a ação; o toast não recebe teclado |
| Tab muda de aba em vez de mudar o foco | a tela está com a versão antiga do shell | atualize o starter kit; `Tab` move o foco entre painéis |

### Release

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| o workflow falha no build | erro de compilação ou `CGO_ENABLED=0` quebrado por dependência nativa | reproduza localmente com `make build-all` e mantenha dependências em Go puro |
| a tag já existe | versão repetida | escolha a próxima versão; tag publicada não se move |
| o binário baixado mostra outra versão | `termfy.toml` não foi atualizado antes da tag | publique uma versão nova com o número certo |
