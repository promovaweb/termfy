<p align="center">
  <a href="https://promovaweb.com/termfy/">
    <picture>
      <source type="image/svg+xml" srcset="brand/logo/icon.svg">
      <img alt="Termfy" src="brand/logo/icon.png" width="112" height="112">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://promovaweb.com/termfy/">Site do Termfy</a> ·
  <a href="https://promovaweb.com/docs/termfy/">Documentação</a> ·
  <a href="https://promovaweb.com/harness/">Harness</a> ·
  <a href="https://promovaweb.com/ferramentas/">Ferramentas</a>
</p>

<h1 align="center">Termfy</h1>

<p align="center">
  Skills para construir binários com TUI, CLI, servidor MCP e modo web no mesmo executável.
</p>

<p align="center">Um projeto da <a href="https://promovaweb.com">Promovaweb</a></p>

Framework de skills da Promovaweb para construir ferramentas de terminal em
[Bun](https://bun.sh) com quatro modos no mesmo executável: TUI para pessoas,
CLI com saída em texto ou `--json` para scripts e agentes, servidor
[Model Context Protocol](https://modelcontextprotocol.io) via stdio para
agentes de IA e modo web, com app no navegador, API HTTP e MCP pela rede.

Este repositório guarda o método. O código do binário vive no starter kit
da linguagem que você escolher, Bun ou Go. As skills são as mesmas nos dois.

| Repositório | Conteúdo |
| --- | --- |
| [`promovaweb/termfy`](https://github.com/promovaweb/termfy) (este) | skills `termfy-*`, referências (OpenTUI, OpenCLI, MCP), guia em `docs/user/` e ebook |
| [`promovaweb/termfy-starter-kit-bun`](https://github.com/promovaweb/termfy-starter-kit-bun) | esqueleto em Bun, template do GitHub, com as skills instaladas via `npx skills` |
| [`promovaweb/termfy-starter-kit-go`](https://github.com/promovaweb/termfy-starter-kit-go) | esqueleto em Go, template do GitHub, com TUI, CLI, MCP via stdio e modo web |

## Começar um binário

Crie o repositório com **Use this template** em
`promovaweb/termfy-starter-kit-bun` ou em `promovaweb/termfy-starter-kit-go` e abra o clone no agente. Peça:

> Use termfy-init para fazer o setup deste projeto. O executável será
> mycli e servirá para consultar e atualizar pedidos da loja.

O agente conduz a instalação, a identidade e as verificações. Para seguir
até a implementação do produto, use `termfy` com a descrição da
ferramenta. Para ajustar uma identidade existente, use `termfy-brand`.

<!-- apoio:inicio -->
<!-- markdownlint-capture -->
<!-- markdownlint-disable MD013 MD033 -->

## Apoio

Este projeto é aberto e gratuito. Obrigado às empresas que apoiam o trabalho da Promovaweb e ajudam a manter este repositório.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="https://cart.staycloud.com/aff?aff=343&amp;to=vps-cloud&amp;utm_source=afiliado&amp;utm_campaign=promovaweb&amp;utm_medium=readme&amp;utm_content=termfy" rel="sponsored noopener"><img src="https://media.promovaweb.com/apoiadores/staycloud.png" alt="StayCloud: feche o notebook, seus agentes continuam no servidor. VPS em São Paulo, com acesso root e NVMe."></a><br><br>
      <a href="https://cart.staycloud.com/aff?aff=343&amp;to=vps-cloud&amp;utm_source=afiliado&amp;utm_campaign=promovaweb&amp;utm_medium=readme&amp;utm_content=termfy" rel="sponsored noopener"><strong>StayCloud</strong></a><br>
      VPS no Brasil para aplicações e agentes de código.<br>
      <sub>Link de afiliado: a Promovaweb recebe comissão pelas contratações.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="https://orkesio.com/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=promovaweb&amp;utm_content=termfy"><img src="https://media.promovaweb.com/apoiadores/orkesio.png" alt="Orkesio: uma chamada de API, mensagem entregue no WhatsApp. API de WhatsApp com suporte humano."></a><br><br>
      <a href="https://orkesio.com/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=promovaweb&amp;utm_content=termfy"><strong>Orkesio</strong></a><br>
      API para integrar o seu sistema ao WhatsApp.
    </td>
  </tr>
</table>

<!-- markdownlint-restore -->
<!-- apoio:fim -->

## Criar um binário para uma API

Para ir da documentação de uma API ao binário pronto, chame a skill
`termfy`, que coordena as outras. Abra o terminal na pasta do projeto
criado pelo template e rode o exemplo do seu agente:

### Claude Code

```bash
claude '/termfy Crie o binário mycli a partir do openapi.yaml em docs/api/.
Quero consultar as encomendas da loja pela CLI, pelo MCP e pela API HTTP
do binário, com o token guardado no cofre. Comece pela leitura.'
```

### Codex

```bash
codex '$termfy Crie o binário mycli a partir do openapi.yaml em docs/api/.
Quero consultar as encomendas da loja pela CLI, pelo MCP e pela API HTTP
do binário, com o token guardado no cofre. Comece pela leitura.'
```

### Antigravity

```bash
agy -i '/termfy Crie o binário mycli a partir do openapi.yaml em docs/api/.
Quero consultar as encomendas da loja pela CLI, pelo MCP e pela API HTTP
do binário, com o token guardado no cofre. Comece pela leitura.'
```

### Muse Code

```bash
muse 'Use a skill termfy. Crie o binário mycli a partir do openapi.yaml em docs/api/.
Quero consultar as encomendas da loja pela CLI, pelo MCP e pela API HTTP
do binário, com o token guardado no cofre. Comece pela leitura.'
```

O binário também é uma API HTTP: com `mycli serve`, cada tool responde em
`/api/v1/tools/<nome>`, e você pode pedir rotas suas ao agente.

Peça ao agente para usar `termfy-init` no modo de manutenção das skills.
Ela instala, atualiza ou repara as cópias do Termfy e confere o lock, os
links dos agentes e a compatibilidade, preservando a identidade, o
`CLISPEC.md` e as specs.

## Skills

| Skill | Quando usar |
| --- | --- |
| [`termfy`](skills/termfy/SKILL.md) | porta de entrada do vibecoding: descreva a ferramenta e ela conduz o ciclo |
| [`termfy-init`](skills/termfy-init/SKILL.md) | setup do starter kit e manutenção das skills |
| [`termfy-brand`](skills/termfy-brand/SKILL.md) | nome, título, descrição, autor, links, créditos e paleta |
| [`termfy-clispec`](skills/termfy-clispec/SKILL.md) | entrevista sobre o que o binário precisa fazer e visão macro única em `CLISPEC.md` |
| [`termfy-spec`](skills/termfy-spec/SKILL.md) | uma spec por evolução em `specs/`, com Behavior, Design, Tasks e Tests |
| [`termfy-api-import`](skills/termfy-api-import/SKILL.md) | documentação de uma API convertida em `changes.add` de uma spec |
| [`termfy-api`](skills/termfy-api/SKILL.md) | client HTTP de serviço externo com token do cofre |
| [`termfy-database`](skills/termfy-database/SKILL.md) | SQLite em `~/.<bin>/data.db`, só quando a pessoa pede, com migrations embutidas |
| [`termfy-command-set`](skills/termfy-command-set/SKILL.md) | família `recurso verbo` com tools e screen |
| [`termfy-cli`](skills/termfy-cli/SKILL.md) | comandos, opções, saída texto/JSON, códigos de saída, `--skill` e OpenCLI |
| [`termfy-tui`](skills/termfy-tui/SKILL.md) | telas, componentes, tema modern unix e testes por frame |
| [`termfy-mcp`](skills/termfy-mcp/SKILL.md) | tools, resources, prompts, stdio e testes com o Client do SDK |
| [`termfy-web`](skills/termfy-web/SKILL.md) | páginas do modo web com os dados das tools, permissões e conferência no navegador |
| [`termfy-config`](skills/termfy-config/SKILL.md) | settings.toml, cofre cifrado, chave mestra e variáveis |
| [`termfy-test`](skills/termfy-test/SKILL.md) | testes de CLI, MCP, TUI e config |
| [`termfy-review`](skills/termfy-review/SKILL.md) | auditoria da entrega por gravidade, sem editar |
| [`termfy-docs`](skills/termfy-docs/SKILL.md) | documentação embutida: cobertura, leitura como agente, `docs:check` |
| [`termfy-release`](skills/termfy-release/SKILL.md) | versão, changelog, tag e release com binários |
| [`termfy-mcp-client`](skills/termfy-mcp-client/SKILL.md) | configuração nos clientes de agente |

Em outro projeto, peça ao agente para instalar as skills do repositório
público `https://github.com/promovaweb/termfy` e abrir `termfy-init`.

## Guia e ebook

O guia em [`docs/user/`](docs/user/README.md) tem nove capítulos, da visão
geral à publicação. Ele é compilado em PDF e EPUB em [`ebook/`](ebook/) com o
design system de PDF da Promovaweb:

```bash
bun install
bun run ebook           # gera Termfy-Guia-do-Framework-v<versão>.{pdf,epub}
bun run ebook:verify    # confere sem gerar
```

Requer Pandoc, WeasyPrint, ImageMagick, xmllint, poppler-utils e unzip.

## Validar

```bash
bun run validate    # skills:validate + skills:check-paths + ebook:verify
bun run skills:check-paths ../termfy-starter-kit-bun
```

A checagem de compatibilidade lê os caminhos e os scripts citados em
`skills/*/SKILL.md` e em `skills/*/references/*.md`, apenas no nível raiz
de `references/`. Sem argumento, usa `../termfy-starter-kit-bun`. Caminhos com
`<name>` e globs precisam corresponder a ao menos um caminho existente.
Comandos como `bun run src/main.ts` são conferidos como arquivos.

O job `compatibilidade` do CI usa o secret `STARTER_KIT_TOKEN` para ler o
repositórios dos dois kits. Os checkouts
ficam em pastas irmãs dentro do workspace, conforme o suporte a
[múltiplos repositórios do actions/checkout](https://github.com/actions/checkout#checkout-multiple-repos-side-by-side).
A partir da pasta `termfy`, o comando usa `../termfy-starter-kit-bun` para as
partes comuns e para `references/bun/`, e `../termfy-starter-kit-go` para
`references/go/`.

A checagem não usa exceções para a spec: os caminhos e scripts já existem
no starter kit. Ela confere existência, não assinaturas de funções,
campos de dados nem comportamento; revise esses pontos contra o código.

## Estrutura

```text
skills/        dezenove skills, cada uma com SKILL.md e references/
docs/user/     guia do framework, fonte do ebook
ebook/         PDF, EPUB, aliases, VERSION e build.json
.ebook/        pipeline do ebook (Pandoc + WeasyPrint), CSS e template
scripts/       validate-skills.ts e check-skills-against-starter-kit.ts
brand/         logo, paleta, tokens, fontes e guia visual do Termfy
```

## Marca

O logo, a paleta com o lima do conector MCP, os tokens e as fontes ficam em
[`brand/`](brand/README.md). Use os arquivos de lá sem redesenhá-los.

## Licença

Distribuído sob a [GNU AGPL 3.0](LICENSE). A licença não concede o uso do
nome e do logo do Termfy nem da marca Promovaweb (AGPL 3.0, seção 7, item e).
A documentação copiada de terceiros em `references/` mantém as licenças
originais (MIT).
