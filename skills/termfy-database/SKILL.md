---
name: termfy-database
description: Guarda dados de um binário Termfy em SQLite, em ~/.<bin>/data.db, com tabelas criadas por migrations embutidas, repositórios compartilhados por CLI, TUI, MCP, API e painel web e testes em memória. Use sempre que um recurso, endpoint, tool ou opção nova precisar lembrar de algo entre execuções.
---

# Guardar dados em SQLite

Use esta skill sempre que um recurso novo precisar lembrar de algo entre
execuções: registros próprios, histórico, cache, fila, preferência por
usuário, resultado de uma chamada. Quem cria um endpoint, uma tool ou um
command costuma pedir só a ação; a pergunta "o que precisa continuar aqui
amanhã?" é sua.

O ponto de partida depende da linguagem:

| O projeto tem | Como reconhecer | O que esta skill acrescenta |
| --- | --- | --- |
| banco pronto | o guide da linguagem diz que ele já vem no kit, com settings, credenciais cifradas, usuários e chaves de API | as tabelas do projeto, os repositórios e os testes |
| banco opcional | só os stubs em `template/db/` | o banco, na primeira spec que guarda dados, e depois as tabelas |

## Linguagem do projeto

Confirme `stack = "go"` em `termfy.toml` ou `go.mod` na raiz do projeto.
Abra `references/go/guide.md` antes de editar: ele traz os caminhos, as APIs
e os comandos do kit em Go (`termfy-starter-kit-go` + `promovaweb/go-sdk`).

## Leia antes

- `AGENTS.md` do repositório.
- A spec aberta em `specs/NNNN-slug.md`, em especial o Design e a seção
  Surface: tabelas, colunas, consultas e a migration nova.
- `template/README.md` e os stubs de `template/db/` listados no guide da
  linguagem.
- `references/migrations.md`: regras de criação e evolução do schema.
- `references/repositories.md`: SQL, tipos, erros e uso nos quatro modos.
- O arquivo de caminhos do kit, para a pasta de dados do app.

## Regras

1. Toda tabela tem uma spec que a pede. Se a necessidade aparecer no meio do
   trabalho, volte à `termfy-spec` para registrar a mudança antes de
   implementar. Um recurso que só consulta um serviço e devolve a resposta
   não precisa de tabela.
2. Um arquivo por binário: `~/.<bin>/data.db`, na pasta de dados do app,
   obtido pela função de caminho do banco. `<BIN>_HOME` redireciona a pasta
   em testes e CI. Não aceite outro caminho por flag ou setting sem a spec
   pedir.
3. O schema muda só por migration. Uma migration por arquivo em
   `db/migrations/NNNN-<name>`, dentro do código do binário, versões a
   partir de 1, em sequência. Quando o kit tem tabelas próprias, elas
   ficam em outra série, que o projeto não edita, com nomes reservados
   listados no guide.
   Migration publicada em release nunca é editada; mudança de tabela é
   migration nova.
4. As migrations ficam embutidas no binário: o binário
   compilado roda onde o repositório não existe. Não leia SQL do disco.
5. A abertura do banco aplica as migrations pendentes ao abrir, liga foreign
   keys e usa WAL. Um banco mais novo que o binário é recusado com exit
   code 3.
6. Use o driver SQLite que o runtime do kit já traz; não acrescente driver
   ou ORM às dependências.
7. SQL só nos repositórios (`db/<resource>` dentro do código do binário),
   com statements preparados e valores sempre vinculados por parâmetro, na
   sintaxe do guide da linguagem. Commands, tools e
   screens chamam as funções do repositório; nenhum deles monta SQL.
8. Segredo nunca entra em tabela do projeto nem em texto puro. Senha de
   serviço, token e chave passam pela `termfy-config`, que os guarda
   cifrados. A sua tabela guarda só o nome da credencial.
9. Erros do SQLite viram erro de aplicação: CONFIG (3) para banco ilegível
   ou schema incompatível, PERMISSION (7) para pasta sem acesso, NOT_FOUND
   (6) para linha ausente. Nenhum stack trace do driver chega à pessoa.
10. Testes abrem o banco em memória (`:memory:`), um banco por teste, sem
    tocar em `~/.<bin>/`.
11. As tabelas fazem parte da superfície. A seção `## Surface` da spec
    lista cada tabela adicionada, alterada ou removida, com colunas, tipo
    (`INTEGER`, `REAL`, `TEXT`, `BLOB`, `ANY`), chave primária e `NOT NULL`.
    Ao fechar a spec, essas linhas vão para `### Storage` do `CLISPEC.md`.
    Nenhum script compara o schema: confira lendo as migrations.
12. Não há rollback. Antes de migrar um banco que já tem schema, a migração
    copia o arquivo para um `.bak` ao lado; preserve esse comportamento.
13. Tabela que só cresce tem prazo de guarda. Histórico, log e cache saem
    com uma forma de limpar: um setting de dias, um command ou os dois.
14. Dados de pessoas ficam no mínimo necessário. Não grave o corpo inteiro
    de uma resposta quando dois campos resolvem.

## Passos

1. Rode `git status --short` e leia a spec aberta em `specs/`. Confirme
   que ela pede armazenamento, que Surface lista as tabelas com as colunas
   e que o Design descreve a migration. Se faltar, volte à `termfy-spec`.
2. Abra o guide da linguagem e confirme se o banco já existe no projeto.
   Existindo, siga para o passo 4.
3. Com banco opcional, na primeira vez, copie para a pasta `db` do código os
   stubs de abertura e de migrations listados no guide. Deixe de fora a
   migration de exemplo de notes: a primeira da lista é a da spec.
4. Crie a migration da spec em `db/migrations/NNNN-<name>`, com a próxima
   versão, e registre-a quando o guide pedir.
5. Crie o repositório de cada tabela em `db/<resource>`, a partir do stub
   de repositório.
6. Com banco pronto, `db status` e `db migrate` já existem. Com banco
   opcional, quando a spec pedir os dois, copie o stub do command
   `db` para a pasta de commands e registre-o no registro de commands. Os
   commands entram em Surface da spec e em `docs/cli.md`.
7. Ligue os repositórios aos commands, tools, rotas da API, páginas e
   screens da spec, com a forma de abrir o banco que o guide indica.
8. Escreva os testes a partir do stub de teste, um arquivo por recurso:
   migrations do zero, operações do repositório, linha ausente e banco mais
   novo que o binário.
9. Documente as tabelas no arquivo que o guide indica (o que guardam, por
   quanto tempo, como limpar) e os commands novos em `docs/cli.md`.
10. Rode o build e o binário gerado numa pasta vazia com `<BIN>_HOME`
    temporário, para comprovar que as migrations estão embutidas.
11. Confira à mão cada tabela de Surface contra as migrations: nome,
    colunas, tipo, chave primária e `NOT NULL` iguais aos do `CREATE TABLE`
    e dos `ALTER TABLE`. Corrija a spec ou a migration até baterem.
12. Rode a validação completa e marque `[x]` nas tarefas
    `#termfy-database` concluídas na spec.

## Marcos

Necessidade e tabelas confirmadas na spec; migration criada; repositórios
ligados aos modos que a spec pede; testes em memória
verdes; binário compilado aplica as migrations fora do repositório;
validação verde.

## Saída

Relate as tabelas criadas, a versão do schema, os arquivos novos, os
commands, tools e screens que usam o banco, o resultado dos testes e do
binário compilado e os itens marcados na spec.

## Compatibilidade

A versão mínima do kit e os caminhos citados de cada linguagem estão em
`references/<stack>/guide.md`. Caminhos comuns citados: `template/db/`,
`template/README.md`, `docs/configuration.md` e `docs/cli.md`.
