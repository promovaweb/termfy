# termfy-web

A skill `termfy-web` cria e revisa páginas do modo web do seu binário. A
página mostra os mesmos dados que a CLI, a TUI e o MCP devolvem, porque chama
as mesmas funções. Você recebe a página registrada no menu, testada por HTTP e
conferida no navegador.

O login, os tokens, o API console e a tela Tools já vêm no starter kit. A
skill parte deles e não os refaz.

## Quando usar

- Você quer uma tabela de pedidos com filtro no navegador.
- Um painel precisa reunir números de mais de uma consulta.
- Uma tarefa tem vários passos e o formulário da tela Tools ficou curto.
- Você quer revisar uma página que já existe.

Toda tool registrada já aparece na tela Tools com formulário próprio. Quando
isso basta, você não precisa de página nova. A escolha é sua: a skill propõe,
e você define quais páginas o binário tem e como elas são.

## Como pedir

Para uma página nova:

> Use a skill termfy-web para criar a página Orders, com a tabela de pedidos,
> filtro por status e o detalhe ao lado.

Para revisar:

> Use a skill termfy-web para revisar a página Orders no celular e no tema
> escuro.

## O que a skill faz

1. Lê a spec aberta e lista de onde vem cada dado: qual tool ou rota, e com
   qual permissão.
2. Usa a tool existente. Só cria rota nova quando a tool não atende, como no
   envio de arquivo ou na entrada de um segredo.
3. Escreve a página num arquivo próprio, registra a rota e o item do menu.
4. Trata os cinco estados: carregando, vazio, erro, pronto e enviando.
5. Testa por HTTP o acesso sem login, a permissão insuficiente, a entrada
   inválida e o sucesso.
6. Abre a página no navegador em 360, 768 e 1280 px, nos temas claro e
   escuro, e percorre tudo pelo teclado.
7. Confere a página pelo binário compilado, atualiza `docs/web.md` e roda a
   validação completa.

## Regras que a skill segue

- **Uma só lógica.** Regra de negócio e chamada a serviço externo ficam no
  servidor, na mesma função que o command usa.
- **Permissão no servidor.** Rota nova exige `read`, `write` ou `admin`.
  Esconder um botão não protege a operação.
- **Segredo mascarado.** O valor de uma credencial não chega ao navegador. O
  segredo recém-criado aparece uma única vez.
- **Componentes do kit.** Cores e espaçamentos vêm dos tokens, e nada é
  carregado de outro servidor.
- **Confirmação ao apagar.** O diálogo mostra o nome do item.

## O que ela entrega

| Mudança | Kit em Bun | Kit em Go |
| --- | --- | --- |
| página nova ou alterada | `src/web/pages/<pagina>.tsx` | `web/pages/<pagina>.tsx` |
| rota e item do menu | `src/web/app/app.tsx` e `shell.tsx` | `web/app/app.tsx` e `shell.tsx` |
| rota da API, quando a página precisa | `src/server/api.ts` e `openapi.ts` | `internal/server/api.go` e `openapi.go` |
| testes por HTTP | `tests/` | `internal/server/` |
| descrição da página | `docs/web.md` | `docs/web.md` |

No kit em Go, o painel pronto vai versionado em `internal/web/dist/`. A skill
roda `make web` para regravá-lo, o que pede o Bun só na máquina de quem altera
as páginas.

O relato traz o endereço, as permissões, os estados cobertos e as capturas nas
três larguras.

## Próxima skill

Siga com [termfy-test](termfy-test.md) para os demais testes de aceite da spec
e com [termfy-review](termfy-review.md) antes de fechar. O capítulo
[Modo web](../15-web-mode.md) explica o login, os tokens e a conexão com o
ChatGPT.
