# termfy-config

A skill `termfy-config` cuida das preferências, dos segredos cifrados, da
master key e das variáveis de ambiente que mudam esse comportamento.
Preferências e segredos ficam em `~/.<bin>/data.db`, com a chave mestra em
`master.key` ou em `<BIN>_MASTER_KEY`. Ela acrescenta keys ao schema e liga
credenciais aos commands e às tools que as consomem. No fim, você tem a key
visível em `config schema`, a credencial lida com segurança e testes isolados
da sua pasta pessoal.

## Quando usar

- Você precisa de uma preferência nova, como `shop.baseUrl` ou o tamanho de
  página de `orders list`.
- Um command ou uma tool vai ler a credencial `shop.token`.
- Você quer mudar a política da master key, por exemplo para CI.
- O cofre não abre e você quer entender a pasta `~/.mycli/`.

Para o client HTTP que usa a URL e o token, use
[termfy-api](termfy-api.md): ela chama esta skill para declarar a key. Para
um command que só lê uma setting já existente, use
[termfy-cli](termfy-cli.md).

## Como pedir

Para uma key nova:

> Use a skill termfy-config para acrescentar `shop.baseUrl` e
> `shop.pageSize` ao schema, com tipo, padrão e descrição.

Para consumir uma credencial:

> Use a skill termfy-config para o command `orders list` e a tool
> `orders_list` lerem a credencial `shop.token` do cofre.

Para preparar o CI:

> Use a skill termfy-config para documentar como rodar o `mycli` no CI com
> `MYCLI_MASTER_KEY`, sem gravar `master.key` em disco.

## O que a skill faz

1. Lê a spec aberta em `specs/`: as settings e credenciais da Surface, o
   Behavior, o Design e os itens `#termfy-config`. Sem spec que cubra o
   pedido, chama a skill `termfy-spec` antes.
2. Lê `docs/configuration.md` e os arquivos de `internal/config/`:
   `paths.go`, `settings.go`, `crypto.go` e `credentials.go`.
3. Para uma key: acrescenta a definição em `settingsSchema`, lê o valor com
   `config.ReadSettings()` e `config.GetPath(settings, "group.key")`, e
   testa em `internal/config/config_test.go` a conversão e o padrão.
4. Para uma credencial: chama `config.GetCredential(name)` no início de
   `Run` ou do handler da tool, antes de qualquer efeito. Acrescenta
   `app.ExitCredentials` em `ExitCodes` do command.
5. Documenta a key ou a credencial em `docs/configuration.md` e na
   `LongDescription` do command que a usa.
6. Roda `make validate` ao concluir o escopo e marca `[x]` nos itens.

## Exemplo

Duas keys novas entram em `settingsSchema`, em `internal/config/settings.go`:

```go
{
    Key:         "shop.baseUrl",
    Type:        SettingString,
    Default:     "https://api.example.com",
    Description: "Base URL for the shop API.",
},
{
    Key:         "shop.pageSize",
    Type:        SettingNumber,
    Default:     int64(10),
    Description: "Default number of orders returned by orders list.",
},
```

O command lê os dois valores e a credencial em tempo de chamada:

```go
settings, err := config.ReadSettings()
if err != nil {
    return cli.Result{}, err
}
baseURL, _ := config.GetPath(settings, "shop.baseUrl")
pageSize := int64(10)
if raw, ok := config.GetPath(settings, "shop.pageSize"); ok {
    if v, ok := raw.(int64); ok {
        pageSize = v
    }
}
token, err := config.GetCredential("shop.token")
if err != nil {
    return cli.Result{}, err
}
```

O `config schema` já mostra as keys. O `config set` converte o texto para
o tipo declarado:

```console
$ mycli config schema
Known keys

  output.format      Default CLI output format when --json is not given. [enum: text|json; default "text"]
  ...
  shop.baseUrl       Base URL for the shop API. [string; default "https://api.example.com"]
  shop.pageSize      Default number of orders returned by orders list. [number; default 10]
$ mycli config set shop.pageSize ten
error "shop.pageSize" expects a number; got "ten". [3 CONFIG]
$ mycli config set shop.pageSize 25
✓ shop.pageSize = 25
```

A credencial entra pelo prompt ou por `--stdin`, sem argument. A
leitura mascara o valor por padrão:

```console
$ printf '%s\n' "$SHOP_TOKEN" | mycli credentials set shop.token --stdin
✓ credential "shop.token" saved to /home/ana/.mycli/data.db
$ mycli credentials get shop.token
shp_************op
$ mycli credentials get shop.token --json
{
  "ok": true,
  "command": "mycli credentials get",
  "data": { "name": "shop.token", "masked": "shp_************op", "length": 20 }
}
```

No CI, a master key vem da variável de ambiente, em 64 caracteres hex. O
nome da variável sai do nome do binário em maiúsculas:

```bash
export MYCLI_MASTER_KEY="$(cat /run/secrets/mycli-master-key)"
mycli orders list --json
```

## Regras que a skill segue

- **Preferência em settings, segredo no cofre.** O que dá acesso a um
  serviço vai para o cofre, porque o setting fica em texto claro.
- **Key nova no schema.** Com `key`, `type`, `default` e `description`, a key
  ganha conversão, padrão e linha em `config schema`. Fora do schema ela é
  aceita como texto livre, sem validação.
- **Nome de credencial em `service.purpose`.** Minúsculas, como
  `shop.token` ou `openai.api_key`. O cofre rejeita outro formato com
  código 2.
- **`config.GetCredential` sem desvio.** A função devolve `*app.Error` com
  código 4 quando o valor falta. Capturar esse erro para seguir sem o valor
  esconde da pessoa o passo que falta.
- **Segredo fora de saída.** O valor não aparece em argument, log, mensagem
  de erro, `--json` sem `--reveal`, resposta de tool ou frame da TUI.
  `config.Mask()` cobre qualquer exibição.
- **Permissões 0600 e 0700.** Arquivos e pasta mantêm esses modos para
  outros usuários da máquina não lerem o cofre.
- **Variável antes do arquivo.** `<BIN>_MASTER_KEY` tem prioridade sobre
  `master.key`. Em CI e servidores, a variável evita gravar a chave em
  disco.
- **Rotação sem apagar o cofre.** `credentials rotate-key` decifra com a
  chave atual e grava uma nova em `master.key`. Com `--from-env`, a chave
  antiga vem de `master.key` e a nova vem da variável.
- **Testes isolados.** `<BIN>_HOME` aponta para uma pasta temporária, como
  em `internal/config/config_test.go`, para o teste não ler o cofre da
  pessoa.

O cofre protege contra leitura casual, backup e varredura de disco. Ele não
protege contra outro processo do mesmo usuário do sistema, que lê
`master.key`. Para esse cenário, injete a variável a partir de um
gerenciador de segredos.

## O que ela entrega

A skill lista as keys ou credenciais adicionadas, os arquivos alterados e
os testes executados. Valores de credenciais ficam fora da resposta.

| Arquivo | Mudança |
| --- | --- |
| `internal/config/settings.go` | keys novas em `settingsSchema` |
| `internal/config/config_test.go` | conversão e padrão das keys |
| `docs/configuration.md` | tabela de keys e nomes de credenciais |
| `internal/cli/commands/<nome>.go` | `config.GetCredential` e `app.ExitCredentials` |
| `internal/mcpserver/tools_<grupo>.go` | leitura da credencial e `IsError` |
| `specs/<spec>.md` | itens `#termfy-config` marcados com `[x]` |

## Próxima skill

Com a key e a credencial no lugar, implemente o acesso ao serviço com
[termfy-api](termfy-api.md). Para expor a leitura a agentes, siga com
[termfy-mcp](termfy-mcp.md).
