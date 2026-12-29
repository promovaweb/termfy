# Visão geral

Você pode usar uma ferramenta de terminal digitando comandos, chamando-a
por um script ou conectando um agente de IA. O script precisa de saída
estruturada e o agente precisa descobrir as funções disponíveis. O Termfy
reúne essas formas de uso no mesmo projeto para compartilhar as funções
entre os quatro modos.

O Termfy resolve isso com um único executável que atende todos:

| Público | Modo | Como entra |
| --- | --- | --- |
| pessoa | TUI | `mycli` sem argumentos, em terminal interativo |
| pessoa, script, agente | CLI | `mycli <comando> [opções]`, texto ou `--json` |
| agente de IA | MCP | `mycli mcp`, servidor Model Context Protocol via stdio |
| pessoa no navegador, automação, ChatGPT e claude.ai | web | `mycli serve`, com login, API HTTP e MCP pela rede |

O [modo web](15-web-mode.md) tem capítulo próprio.

Os modos compartilham a configuração e a identidade do binário.
Também usam o mesmo cofre de credenciais e os mesmos códigos de saída.
Um comando novo aparece no
`--help`, no `--json`, na descrição OpenCLI e na documentação embutida sem
duplicar texto.

## As peças

**Starter kit.** É um template do GitHub com o esqueleto pronto: o código
separado por modo, `docs/` embutida no binário, stubs em `template/`, testes e
workflows de CI e release. Há um por linguagem:
[`promovaweb/termfy-starter-kit-bun`](https://github.com/promovaweb/termfy-starter-kit-bun)
e [`promovaweb/termfy-starter-kit-go`](https://github.com/promovaweb/termfy-starter-kit-go).
Cada um já vem com as skills do
framework instaladas em `.agents/skills/`.

**Framework.** O repositório
[`promovaweb/termfy`](https://github.com/promovaweb/termfy) guarda as
19 skills que ensinam um agente a criar e evoluir um projeto derivado, as
referências que elas usam (documentação do OpenTUI, da OpenCLI, do MCP) e
este guia, publicado em PDF e EPUB.

**Projeto derivado.** É o repositório que você cria a partir do starter kit,
renomeando o executável e acrescentando comandos, telas e tools. As atualizações das
skills chegam pela manutenção conduzida por `termfy-init`.

## Bun ou Go

Os dois kits seguem o mesmo contrato: os mesmos commands, os mesmos códigos de
saída, o mesmo formato de `--json`, a mesma pasta `~/.<bin>/` e as mesmas
skills. O que muda é a linguagem do projeto e o que já vem pronto.

| Se você | Comece pelo kit |
| --- | --- |
| precisa de app no navegador, API HTTP ou conexão com o ChatGPT e o claude.ai | Bun |
| já trabalha com TypeScript ou quer usar pacotes do npm | Bun |
| já trabalha com Go ou quer usar bibliotecas de Go | Go |
| quer um executável menor, sem runtime embutido | Go |

O modo web existe hoje só no kit em Bun. No kit em Go ele está previsto para a
versão 0.2.0. A linguagem fica registrada em `termfy.toml`, e as skills leem
esse arquivo para usar os caminhos e os comandos certos.

Os exemplos deste guia usam o kit em Bun. Num projeto em Go, o agente troca os
comandos pelos equivalentes, como `make validate` no lugar de
`bun run validate`.

## Escolhas que o framework já fez

- **Um executável por plataforma**, sem instalar nada na máquina de quem usa.
  O kit em Bun compila com `bun build --compile`; o kit em Go, com
  `CGO_ENABLED=0 go build`.
- **Biblioteca de terminal** com layout, mouse e testes que capturam a tela:
  OpenTUI (`@opentui/core`) em Bun e Bubble Tea em Go.
- **SDK oficial do MCP** de cada linguagem para o servidor stdio, com schema em
  toda tool.
- **OpenCLI 0.1** como formato de descrição da CLI, gerado do registro de
  comandos.
- **AES-256-GCM** para o cofre de credenciais, com chave mestra em arquivo
  0600 ou em variável de ambiente.
- **Inglês no código** e na interface do binário: arquivos, identificadores,
  comentários, commands, options, keys e campos do `--json`. Documentação,
  guia e skills em português do Brasil, com os termos técnicos em inglês.

## Público do guia

O guia se destina aos desenvolvedores da Promovaweb e aos alunos que
constroem ferramentas internas, integrações com APIs e utilitários para
agentes. Você precisa ter familiaridade com terminal e TypeScript para
acompanhar os exemplos. Para estudar Bun ou MCP do início, consulte a
documentação oficial indicada pelas skills.
