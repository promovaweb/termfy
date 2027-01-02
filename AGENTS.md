# Instruções para agentes

Este repositório é o framework Termfy: as skills que ensinam um agente a
criar e evoluir binários de terminal em Go com TUI, CLI, servidor MCP stdio
e modo web no mesmo executável, as referências que elas usam e o guia do método em
`docs/user/`, publicado em PDF e EPUB em `ebook/`.

O código do binário não vive aqui. Ele vive no starter kit
[`promovaweb/termfy-starter-kit-go`](https://github.com/promovaweb/termfy-starter-kit-go)
(apoiado em [`promovaweb/go-sdk`](https://github.com/promovaweb/go-sdk)),
template do GitHub que já traz estas skills instaladas em `.agents/skills/`.

## Idioma

Português do Brasil em skills, referências escritas aqui, guia e respostas,
com os termos técnicos em inglês preservados. Scripts do framework usam
código, comentários e mensagens em inglês. Todo código do starter kit e
dos projetos derivados é em inglês (arquivos, identificadores, comentários,
mensagens, commands, options, keys e campos do `--json`), e as skills citam
esses nomes em inglês. Documentação copiada de outros projetos (pastas com o
marcador `.terceiros`) permanece no idioma original.

## Ordem de leitura

1. Este arquivo.
2. `docs/user/README.md` e o capítulo do guia ligado à tarefa.
3. A skill que será alterada e suas `references/`.
4. `skills/README.md` para a forma comum das skills.

## Regras

- Use a sintaxe TOML e a extensão `.toml` em todo arquivo de configuração
  próprio do framework, do starter kit e dos binários derivados. Aplique a
  regra às specs, aos exemplos e à revisão das skills.
- Uma skill tem `SKILL.md` com frontmatter `name` (igual ao nome da pasta) e
  `description`, mais `references/` com ao menos um arquivo. Seções: leitura
  prévia, regras, passos, marcos e saída.
- O `SKILL.md` e os arquivos da raiz de `references/` são comuns a toda
  linguagem: não citam Bun, bunx, OpenTUI, Zod, TypeScript, `package.json`,
  caminhos `src/`, arquivos `.ts` nem nomes de funções do kit. Caminhos
  comuns permitidos: `AGENTS.md`, `CLISPEC.md`, `specs/`, `docs/`,
  `README.md`, `CHANGELOG.md`, `termfy.toml`, `.agents/skills/`,
  `skills-lock.json` e `docs/opencli.json`.
- O que é próprio da linguagem fica em `references/go/`, com um
  `guide.md` obrigatório que segue a ordem de seções do `SKILL.md`. A
  linguagem aceita é `go`. Toda skill com essa pasta traz a
  seção `## Linguagem do projeto` logo depois da introdução. As skills sem
  guide apontam para `skills/termfy/references/stacks.md`, a tabela de
  comandos do kit em Go, único arquivo comum que cita comandos da linguagem.
- Texto de instrução em prosa direta, verbos no imperativo, sem travessão
  como pontuação, sem clichês de abertura ou fechamento. Evite as famílias
  léxicas vetadas em `PROHIBITED-TERMOS-ABSOLUTOS.md` do Hub da Promovaweb;
  nomeie a consequência, a escolha, a comprovação ou a regra em vez do termo
  genérico.
- Documentação copiada de terceiros fica em subpasta própria dentro de
  `references/`, com a licença original e um arquivo `.terceiros`. Não a
  edite; substitua pela versão nova quando a fonte mudar.
- Caminhos citados nos guides apontam para o starter kit da linguagem.
  Quando ele mudar a estrutura, atualize o guide e a seção
  "Compatibilidade" dele na mesma janela.
- O guia em `docs/user/` explica o método; não repita nele a referência de
  comandos do binário, que vive no starter kit e sai pelo `--skill`.
- Quando `docs/user/` mudar, avance `ebook/VERSION`, rode `bun run ebook` e
  faça commit dos artefatos em `ebook/`.
- Scripts em Bun. Node e npm não entram, exceto o `npx skills` citado como
  ferramenta de distribuição.

## Validação antes de concluir

```bash
bun run validate
```

Encadeia `skills:validate` (estrutura, frontmatter e links das skills),
`skills:check-paths` (caminhos e scripts do starter kit em pasta irmã) e
`ebook:verify` (manifesto, hashes, XML, links e fontes do ebook). Confira
`git status --short` ao final e preserve mudanças que já existiam.

## Interface do Starter Kit

Use os slots ANSI e as cores padrão do terminal. Tab e Shift+Tab percorrem toda a interface. Mostre atalhos na linha do rótulo, em tamanho normal, com negrito e contraste invertido.

## Publicação

Versão em `package.json`, entrada em `CHANGELOG.md`, tag `vX.Y.Z` e GitHub
Release com o PDF e o EPUB. O fluxo está em `docs/user/08-publishing.md`.

## Status das tarefas no ClickUp

Após cada commit bem-sucedido, marque como `pronto` a tarefa ou subtarefa vinculada à entrega. Após o push bem-sucedido desse commit, marque-a como `publicado`. Registre repositório, SHA e destino do push na tarefa e confirme o status pelo ClickUpfy.

| Status | Quando usar |
| --- | --- |
| `nao iniciado` | Demanda registrada que ainda não foi priorizada. |
| `triagem` | Esclareça o pedido, confira duplicidades e identifique o responsável. |
| `proxima etapa` | Trabalho priorizado que já tem próxima ação e condição de aceite. |
| `em andamento` | Há alguém executando a tarefa, com plano e cronômetro. |
| `refazer` | A revisão pediu ajustes. Registre o que corrigir e retome em `em andamento` ao começar. |
| `revisar` | A entrega está disponível e validada para revisão. Registre como conferi-la. |
| `pronto` | O commit da entrega foi criado. Registre o repositório e o SHA. |
| `publicado` | O push do commit foi confirmado. Registre remoto, branch e versão ou release quando aplicável. |
| `concluido` | Encerramento por orientação do usuário após conferir a entrega em produção ou o aceite da entrega interna. |
