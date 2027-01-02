# termfy-api

A skill `termfy-api` liga o seu binário a um serviço HTTP externo. Ela cria
um client único em `internal/api/<service>.go`, usado pelo CLI, pela TUI e
pelo servidor MCP, com a credencial lida do cofre, a URL lida das
preferências, timeout por tentativa e retries limitados. Antes de escrever
do zero, ela confere se o serviço já existe em
`github.com/promovaweb/go-sdk/connectors/`. No fim, você tem funções de
domínio tipadas e um arquivo `internal/api/<service>_test.go` que testa o
client contra um servidor local feito com `net/http/httptest`.

## Quando usar

- Você vai consumir uma API pela primeira vez, como a de WhatsApp da
  uazapi. Ela pede autenticação, URL configurável e tratamento de erro.
- Um command, uma tool ou uma screen precisa de uma operação remota nova.

Não use esta skill para criar a família de commands que consome o client:
para isso use [termfy-command-set](termfy-command-set.md). Para declarar só
uma setting ou credencial nova, sem HTTP, use
[termfy-config](termfy-config.md). Se o contrato do serviço ainda não está
na spec, comece pela skill `termfy-spec`.

## Como pedir

Para uma integração nova:

> Use a skill termfy-api para integrar a API da uazapi: listar instâncias
> com o admintoken e enviar texto pela instância escolhida em `--instance`.

Para o client do domínio padrão do guia:

> Use a skill termfy-api para criar o client da loja com `listOrders`,
> lendo `shop.baseUrl` e a credencial `shop.token`.

Para revisar um client que já existe:

> Use a skill termfy-api para revisar o client da loja: o POST de criação
> de pedido está com retry e pode duplicar pedidos.

## O que a skill faz

1. Roda `git status --short` e lê a spec aberta em `specs/` (status
   `in_progress`): Surface, Behavior, Design e os itens `#termfy-api`.
2. Lê a documentação oficial do serviço para autenticação, endpoints,
   paginação, limites e idempotência. Contrato ausente volta para a spec.
3. Cria `internal/api/<service>.go`, separando montagem da request, execução
   com timeout, retries, validação e normalização.
4. Declara a key `<service>.baseUrl` em `settingsSchema`, no arquivo
   `internal/config/settings.go`, com `Key`, `Type`, `Default` e
   `Description`.
5. Lê a credencial com `config.GetCredential("<service>.token")` a cada
   chamada.
6. Cria `internal/api/<service>_test.go` com um dublê em
   `httptest.NewServer` e uma pasta temporária no lugar de `~/.<bin>/`.
7. Liga o client aos consumidores previstos e atualiza
   `docs/configuration.md`. Roda `make test` e `make vet`. Se a CLI mudou,
   roda `make opencli` antes de `make validate`. Marca `[x]` nos itens
   implementados e testados da spec.

## Exemplo

A uazapi atende em `https://{subdomain}.uazapi.com`. O header `admintoken`
autoriza `GET /instance/all`, que lista as instâncias com `name`, `token` e
`status`. O header `token` opera uma instância: `GET /instance/status`,
`POST /instance/connect` e `POST /send/text` com `number` e `text`. Só o
admintoken vai para o cofre. O token da instância é resolvido em memória
pelo nome recebido em `--instance <nome>`.

A setting entra em `settingsSchema`. Você grava a URL real com
`mycli config set uazapi.baseUrl https://minhaloja.uazapi.com`.

```go
{
    Key:         "uazapi.baseUrl",
    Type:        SettingString,
    Default:     "https://subdomain.uazapi.com",
    Description: "Base URL of the uazapi server.",
},
```

O client fica em `internal/api/uazapi.go`:

```go
package api

import (
    "bytes"
    "context"
    "encoding/json"
    "fmt"
    "io"
    "net/http"
    "net/url"
    "time"

    "github.com/promovaweb/termfy-starter-kit-go/internal/app"
    "github.com/promovaweb/termfy-starter-kit-go/internal/config"
)

type Instance struct {
    Name   string `json:"name"`
    Token  string `json:"token"`
    Status string `json:"status"`
}

func uazapiBaseURL() (*url.URL, error) {
    settings, err := config.ReadSettings()
    if err != nil {
        return nil, err
    }
    raw, _ := config.GetPath(settings, "uazapi.baseUrl")
    parsed, err := url.Parse(fmt.Sprint(raw))
    if err != nil || parsed.Host == "" {
        return nil, app.ErrConfig("uazapi.baseUrl is not a valid URL.", map[string]any{"key": "uazapi.baseUrl"})
    }
    if parsed.Scheme != "https" && parsed.Hostname() != "127.0.0.1" {
        return nil, app.ErrConfig("uazapi.baseUrl must use HTTPS.", map[string]any{"key": "uazapi.baseUrl"})
    }
    return parsed, nil
}

func uazapiCall(ctx context.Context, method, path string, headers map[string]string, body any, retry bool, out any) error {
    base, err := uazapiBaseURL()
    if err != nil {
        return err
    }
    target := base.ResolveReference(&url.URL{Path: path}).String()
    attempts := 1
    if retry {
        attempts = 3
    }
    client := &http.Client{
        CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
    }
    for attempt := 1; attempt <= attempts; attempt++ {
        reqCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
        var reader io.Reader
        if body != nil {
            raw, err := json.Marshal(body)
            if err != nil {
                cancel()
                return err
            }
            reader = bytes.NewReader(raw)
        }
        req, err := http.NewRequestWithContext(reqCtx, method, target, reader)
        if err != nil {
            cancel()
            return err
        }
        req.Header.Set("Content-Type", "application/json")
        for k, v := range headers {
            req.Header.Set(k, v)
        }
        resp, err := client.Do(req)
        if err != nil {
            cancel()
            if attempt < attempts {
                time.Sleep(time.Duration(250<<attempt) * time.Millisecond)
                continue
            }
            return app.ErrNetwork("uazapi request failed.", map[string]any{
                "service": "uazapi", "method": method, "status": nil, "body": nil, "attempts": attempt,
            })
        }
        if resp.StatusCode >= 500 && attempt < attempts {
            resp.Body.Close()
            cancel()
            time.Sleep(time.Duration(250<<attempt) * time.Millisecond)
            continue
        }
        if resp.StatusCode < 200 || resp.StatusCode >= 300 {
            resp.Body.Close()
            cancel()
            return app.ErrNetwork(fmt.Sprintf("uazapi returned HTTP %d.", resp.StatusCode), map[string]any{
                "service": "uazapi", "method": method, "status": resp.StatusCode, "body": "[omitted]", "attempts": attempt,
            })
        }
        if out != nil && resp.StatusCode != http.StatusNoContent {
            err = json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(out)
        }
        resp.Body.Close()
        cancel()
        return err
    }
    return app.ErrNetwork("uazapi request failed.", map[string]any{"service": "uazapi", "method": method, "attempts": attempts})
}

func ListInstances(ctx context.Context) ([]Instance, error) {
    admintoken, err := config.GetCredential("uazapi.admintoken")
    if err != nil {
        return nil, err
    }
    var items []Instance
    if err := uazapiCall(ctx, http.MethodGet, "/instance/all", map[string]string{"admintoken": admintoken}, nil, true, &items); err != nil {
        return nil, err
    }
    return items, nil
}

// SendText sends one text message. No retry: repeating the POST sends it twice.
func SendText(ctx context.Context, instance, number, text string) (map[string]any, error) {
    items, err := ListInstances(ctx)
    if err != nil {
        return nil, err
    }
    var token string
    for _, item := range items {
        if item.Name == instance {
            token = item.Token
            break
        }
    }
    if token == "" {
        return nil, app.ErrNotFound(fmt.Sprintf("Instance %q not found.", instance), map[string]any{"instance": instance})
    }
    payload := map[string]string{"number": number, "text": text}
    if err := uazapiCall(ctx, http.MethodPost, "/send/text", map[string]string{"token": token}, payload, false, nil); err != nil {
        return nil, err
    }
    return map[string]any{"instance": instance, "number": number, "sent": true}, nil
}
```

O command `instances list` projeta só `name` e `status`, sem o token:

```console
$ mycli credentials set uazapi.admintoken
$ mycli instances list
  loja     connected
  suporte  disconnected
$ mycli instances list --json
{
  "ok": true,
  "command": "mycli instances list",
  "data": {
    "count": 2,
    "instances": [
      { "name": "loja", "status": "connected" },
      { "name": "suporte", "status": "disconnected" }
    ]
  }
}
```

Sem o admintoken no cofre, a chamada para antes de qualquer request:

```console
$ mycli send text --instance loja --number 5511999999999 --text "Pedido enviado"
error Credential "uazapi.admintoken" not found. Save it with: mycli credentials set uazapi.admintoken [4 CREDENTIALS]
```

## Regras que a skill segue

- **Um client por serviço.** O `*http.Client` fica no client, que devolve
  structs tipados, sem o envelope `{ ok, command }`. Assim CLI, TUI e MCP
  recebem o mesmo erro e o mesmo retry. Cada camada monta a própria
  apresentação.
- **Token só pelo cofre.** O client chama `config.GetCredential` com o nome
  literal. Token por argument, option ou campo de tool fica no histórico do
  shell e no log do agente.
- **Erro de credencial preservado.** O `*app.Error` de código 4 sobe intacto
  para que você receba a orientação de gravar a credencial ausente.
- **URL validada antes do token.** O protocolo e a origem são conferidos
  antes do envio. HTTP fica restrito ao loopback dos testes, para o token
  não trafegar em texto claro.
- **Timeout novo a cada tentativa.** `context.WithTimeout` é recriado por
  tentativa, porque um contexto já vencido abortaria a tentativa seguinte.
- **Retry só no que pode repetir.** GET ganha até três tentativas em falha
  de rede e 5xx. POST de envio fica com uma: repetir enviaria a mensagem
  duas vezes. 401, 403 e 404 viram código 5 sem retry, pois repetir não
  muda o resultado. O 429 segue `Retry-After` dentro do orçamento.
- **Detalhes sanitizados.** `Details` traz serviço, método, status e corpo
  resumido. Token, cookies e headers de autenticação ficam de fora porque
  `Details` aparece no `--json`.
- **Teste sem rede real.** O dublê roda em `127.0.0.1` com `httptest.NewServer`
  e a pasta de configuração é temporária. O teste não depende da API real
  nem do cofre da pessoa.

## O que ela entrega

A skill relata arquivos, operações, política de retry e timeout, key, nome
da credencial e testes. Pendências aparecem sem valores de credenciais.

| Arquivo | Mudança |
| --- | --- |
| `internal/api/<service>.go` | client novo com as funções de domínio |
| `internal/config/settings.go` | key `<service>.baseUrl` em `settingsSchema` |
| `internal/api/<service>_test.go` | testes com `httptest.NewServer` em loopback |
| `docs/configuration.md` | key e credencial documentadas |
| `specs/<spec>.md` | itens `#termfy-api` marcados com `[x]` |

## Próxima skill

Entregue commands, tools e screen que usam o client com
[termfy-command-set](termfy-command-set.md), ou um command isolado com
[termfy-cli](termfy-cli.md).
