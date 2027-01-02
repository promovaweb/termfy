# Modo web

`mycli serve` abre o mesmo binário no navegador. O processo atende três
públicos na mesma porta: você, pelo app web; seus scripts, pela API HTTP; e
o ChatGPT ou o claude.ai, pelo MCP remoto. Este modo faz parte do starter kit
em Go desde a versão 0.2.0.

A CLI, a TUI e o MCP por stdio continuam sem login, porque rodam na sua conta
do sistema. A autenticação vale só para o que chega pela rede.

| Endereço | Quem usa | Autenticação |
| --- | --- | --- |
| `/` | você, no navegador | usuário e senha |
| `/api/v1` | scripts e automações | `Authorization: Bearer <token>` ou a sessão do navegador |
| `/mcp` | ChatGPT, claude.ai e outros clientes MCP | OAuth 2.1 ou token de API |

## Subir e criar o primeiro usuário

```bash
mycli serve
```

O endereço aparece no terminal. Sem usuário cadastrado, o servidor imprime
também um código de setup que vale uma vez. Abra `/setup`, digite o código e
crie a conta. Pelo terminal, um comando resolve a mesma etapa e gera uma
senha forte:

```bash
mycli server user set admin --generate
```

Guarde a senha nesse momento: ela não aparece de novo. O cofre recebe só o
hash, em uma entrada reservada que `credentials list` não mostra.

## Testar a API no navegador

A página **API console**, em `/console`, lista todas as rotas e tools do seu
binário. Escolha uma, preencha os parâmetros e envie: a resposta aparece com
status, tempo, cabeçalhos e corpo. Você pode usar a sessão aberta ou colar um
token de API, e copiar o `curl` equivalente, que sai sem o token. Uma rota ou
tool nova entra na lista sozinha, porque a página lê o OpenAPI do servidor.

## Configurar, guardar cópia e acompanhar o uso

No kit em Go, a partir da 0.7.0, o painel cuida do sistema inteiro:

- **Settings** reúne as preferências em abas e mostra o caminho do banco. O
  que você muda ali vale para a CLI, a TUI e o MCP.
- **Backup**, uma das abas, baixa um arquivo `.tar.gz` com tudo e restaura
  outro. Para trocar de servidor, exporte com senha, instale o binário na
  máquina nova e escolha **Restore a backup instead** na primeira tela. Também
  dá para ligar uma cópia diária.
- **Logs** mostra quem chamou a API e o MCP, quando e com qual status. Vem
  desligado, não guarda o conteúdo das chamadas e apaga o que passar de sete
  dias.
- **Storage** é um gerenciador de arquivos do Cloudflare R2: crie buckets, envie
  pastas, veja prévias e gere links temporários. Conecte a conta na aba
  **Storage**. As mesmas ações existem na CLI, na API e no MCP.

## Criar as suas páginas

O app web é seu: mude o que existe e crie as páginas que quiser. Uma tool
registrada já tem formulário na tela **Tools**. Quando a consulta pedir uma
tabela, um gráfico ou um passo a passo, peça uma página própria à skill
[termfy-web](skills/termfy-web.md).

## Gerenciar o acesso pela TUI

A aba **Access** reúne usuários, tokens de API e conexões OAuth. Nela você
cria um usuário, troca a senha, gera ou rotaciona um token e desconecta um
cliente. Senhas geradas e tokens novos ficam escondidos até você pressionar
`v`, e `c` copia o valor. A aba **Server** mostra o endereço, o estado do
servidor e como conectar os clientes. As duas funcionam com o servidor parado.

## Conectar o ChatGPT ou o claude.ai

Esses clientes chegam pela internet e pedem HTTPS. Publique na porta 443: o
ChatGPT pode recusar portas alternativas. Com o Tailscale Funnel, o caminho
fica assim:

```bash
tailscale funnel --bg --https=443 http://127.0.0.1:<porta>
mycli config set server.public_url https://<sua-maquina>.ts.net
mycli config set server.trust_proxy true
mycli serve
```

O endereço público também pode ser informado no app web, em **Settings**, no
cartão **Public address**. Ali a troca vale na hora, sem reiniciar o servidor.
Quando o `serve` recebe `--public-url`, o valor da linha de comando prevalece e o
cartão fica só para leitura.

Em outro terminal, confira a conexão antes de abrir o cliente:

```bash
mycli server connect
```

O comando testa o HTTPS, a porta, a descoberta do OAuth e a resposta de
`/mcp`, e indica o que corrigir em cada falha. Com tudo verde, cadastre
`https://<sua-maquina>.ts.net/mcp` como conector MCP personalizado. O cliente
abre o navegador, você faz login e escolhe as permissões.

Publicar o servidor deixa a tela de login acessível a qualquer pessoa na
internet. Desligue o Funnel quando terminar de usar.

## Permissões

| Escopo | Permite |
| --- | --- |
| `read` | listar tools e chamar as que só consultam |
| `write` | chamar tools que criam, alteram ou apagam |
| `admin` | gerenciar settings, credenciais e acesso pela API |

O OAuth concede `read` e `write`, nunca `admin`. Uma tool sem
`readOnlyHint: true` exige `write`. Por isso, declare essa anotação ao escrever
uma tool que só consulta; sem ela, um token de leitura não a alcança.

## Tokens para scripts

```bash
mycli server token create ci --scope read --expires 90
mycli server token rotate tok_0123456789
mycli server token revoke tok_0123456789
```

A rotação gera um valor novo e invalida o antigo na mesma gravação. Cada tool
registrada no MCP também responde em `POST /api/v1/tools/<name>`, sem código
adicional no projeto.

## Quando a conexão falha

O log do servidor informa o motivo de cada 401, sem mostrar o token:

| Motivo | O que fazer |
| --- | --- |
| `missing` | envie o token ou conclua o login do OAuth |
| `malformed` | use o formato `Authorization: Bearer <token>` |
| `unknown` | o token não existe mais: crie ou rotacione outro |
| `expired` | rotacione o token ou reconecte o cliente |
| `wrong_resource` | confira `server.public_url` e reconecte o cliente |

A referência completa, com rotas, cabeçalhos e o fluxo do OAuth, acompanha o
binário: `mycli --skill web`.
