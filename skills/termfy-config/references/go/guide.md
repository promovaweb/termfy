# termfy-config no kit Go

Complementa o `SKILL.md`, o `settings-keys.md` e o `security-model.md` com
os caminhos, as APIs e os comandos do `termfy-starter-kit-go`. As seções
seguem a ordem da skill.

Para projetos Go fora do starter kit ou bibliotecas compartilhadas que precisem
do mesmo cofre cifrado AES-256-GCM, rotação de chave mestra e `settings.toml`,
use diretamente `github.com/promovaweb/go-sdk/vault`. Dentro do
`termfy-starter-kit-go`, o pacote `internal/sdkbridge` conecta o cofre local de
`internal/config` aos módulos do `promovaweb/go-sdk`.

No kit em Go não existe arquivo de configuração de quem usa o binário. Os
settings ficam na tabela `settings` de `~/.<bin>/data.db` e as credenciais,
cifradas, na tabela `credentials`. Só a chave mestra fica fora, em
`master.key` ou na variável `<BIN>_MASTER_KEY`. O `termfy.toml` da raiz do
projeto descreve o binário no build e continua em TOML.

## Leia antes

- `internal/config/paths.go`, `internal/config/settings.go`,
  `internal/config/crypto.go`, `internal/config/credentials.go` e
  `internal/sdkbridge/bridge.go`.
- `docs/configuration.md`.

## Regras

1. O schema de settings é `settingsSchema`, em `internal/config/settings.go`,
   exposto por `config.SettingsSchema()`. Uma key que está no schema aparece
   sozinha em `config schema`, na TUI, na API e no painel web.
2. A leitura de credencial é `config.GetCredential(name)`, que retorna
   `*app.Error` com `app.ExitCredentials` (código 4) quando o valor não
   existe.
3. Só keys alteradas têm linha no banco. Grave com `config.WriteSetting(key, value)`,
   uma key por vez: ler tudo e regravar tudo apaga o que outro processo mudou
   no meio.
4. Não escreva SQL sobre `settings`, `credentials`, `auth_keys` e
   `vault_meta`. As funções de `internal/config` cuidam da chave mestra, da
   transação e dos padrões.
5. O `serve` em execução percebe a mudança feita pela CLI. Leia o setting na
   hora de usar; não guarde uma cópia em variável global.

## Passos para uma chave de configuração

1. Acrescente a definição em `settingsSchema` (`internal/config/settings.go`).
2. Leia o valor com `config.ReadSettings()` e `config.GetPath(settings, "group.key")`.
3. Teste em `internal/config/config_test.go` (conversão com `ConvertValue` e
   padrão em `DefaultSettings`).
4. Rode `make validate` ao concluir o escopo inteiro.

### Declaração

```go
package config

var extraSettings = []SettingDefinition{
    {
        Key:         "api.timeoutMs",
        Type:        SettingNumber,
        Default:     int64(10000),
        Description: "Maximum API response wait time in milliseconds.",
    },
    {
        Key:         "output.language",
        Type:        SettingEnum,
        Default:     "pt-BR",
        Values:      []string{"pt-BR", "en"},
        Description: "Language of text messages.",
    },
}
```

Acrescente essas definições ao slice `settingsSchema` em
`internal/config/settings.go`. Em `config set`, `ConvertValue` converte
`SettingNumber` com `strconv.ParseFloat` (preservando `int64` para inteiros)
e valida `SettingEnum` contra `Values`.

### Leitura

```go
package example

import "github.com/promovaweb/termfy-starter-kit-go/internal/config"

func readTimeoutMs() int64 {
    settings, err := config.ReadSettings()
    if err != nil {
        return 10000
    }
    if raw, ok := config.GetPath(settings, "api.timeoutMs"); ok {
        switch v := raw.(type) {
        case int64:
            return v
        case float64:
            return int64(v)
        }
    }
    return 10000
}
```

`config.ReadSettings()` mescla as linhas do banco com `DefaultSettings()`.
Sem `data.db`, devolve os padrões e não cria nada.

## Passos para consumir uma credencial

1. Documente o nome na `LongDescription` do comando que a usa.
2. Chame `config.GetCredential(name)` no início de `Run` do comando ou do
   handler da tool MCP, antes de qualquer efeito.
3. No registro do comando, acrescente `app.ExitCredentials` em `ExitCodes`.

## Regras de código

Complementa a seção de mesmo nome de `../security-model.md`:

- Nunca use `fmt.Println(value)` nem `log.Println(value)`, mesmo em debug.
- Use `config.Mask(value)` para qualquer exibição sem `--reveal`.
- `credentials_status` expõe `config.VaultStatus()`, só com nomes e contagem.
- O nome da credencial fica legível no banco. Não coloque nele um dado que
  deva ficar oculto.

## Compatibilidade

Starter kit Go (`termfy-starter-kit-go`), com `internal/sdkbridge/bridge.go`
conectando `internal/config` ao `promovaweb/go-sdk`. Caminhos citados:
`internal/config/paths.go`, `internal/config/settings.go`,
`internal/config/crypto.go`, `internal/config/credentials.go`,
`internal/config/config_test.go`, `internal/sdkbridge/bridge.go` e
`docs/configuration.md`.
