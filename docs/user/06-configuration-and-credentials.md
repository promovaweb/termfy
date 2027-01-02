# Configuração e credenciais

Tudo que o binário persiste fica em `~/.mycli/`:

| Arquivo | Conteúdo | Permissão |
| --- | --- | --- |
| `settings.toml` | preferências em texto claro | 0600 |
| `credentials.json` | envelope AES-256-GCM com os segredos | 0600 |
| `data.db` | banco SQLite quando o projeto guarda tabelas próprias | 0600 |
| `master.key` | chave mestra em hexadecimal, criada na primeira gravação | 0600 |

A pasta é criada com 0700. `MYCLI_HOME` troca a raiz, o que isola testes e CI.

## Settings

As preferências usam TOML (`settings.toml`). Apenas as keys alteradas
precisam ser gravadas; as demais seguem o padrão. O `serve` lê o estado atual
sem precisar reiniciar o processo.

Chaves em notação de ponto, com esquema tipado em `settingsSchema`
(`internal/config/settings.go`). O starter kit reconhece `output.format`,
`output.colors`, `tui.initialTab`, `tui.theme`, `tui.icons`, `tui.motion`,
`tui.mouse`, `telemetry.enabled` e as keys `server.*` do
[modo web](15-web-mode.md).

`tui.initialTab` aceita `overview` (padrão), `settings`, `credentials`,
`docs`, `about`, `server` ou `access`.

`tui.theme` usa `terminal`. Configurações antigas com `night` ou `day` passam a usar as cores do terminal.

`tui.icons` aceita `auto` (padrão), `nerd`, `unicode` ou `ascii`. O `auto`
usa `nerd` no Ghostty, no Kitty, no WezTerm e no Omarchy, `ascii` no console
Linux e `unicode` nos demais terminais. `tui.mouse` é boolean, com `true`
padrão; `false` devolve a seleção de texto ao terminal. `tui.motion` também
é boolean, com `true` padrão; `false` desliga as animações curtas de
diálogos e toasts.

```bash
mycli config list
mycli config set output.format json
mycli config get tui.theme
mycli config unset telemetry.enabled
mycli config schema
```

`config set` converte o texto para o tipo declarado e recusa valores fora de
um `enum` com código 3. Chaves fora do esquema são aceitas como texto, para
dar espaço a extensões; para ganhar tipo, padrão e documentação, a chave
entra no esquema.

Segredos ficam fora dos settings: o lugar deles é o cofre.

## Editar pela TUI

A aba **Settings** mostra uma tabela com key, valor e padrão e um painel com
a descrição, o tipo e os valores aceitos. `Enter` ou `e` edita a key
selecionada pelo controle do tipo: `enum` abre o diálogo de escolha,
boolean alterna entre os dois valores e texto ou número abre um campo com
validação. `x` ou `Delete` volta ao padrão depois de uma confirmação. `r`
recarrega.

A gravação é a mesma de `config set` e `config unset`. Uma key `tui.*` vale
na próxima abertura da TUI; a tela avisa no toast. `tui.motion` e
`tui.theme` seguem a mesma regra.

A aba **Credentials** lista só os nomes do cofre. Os valores ficam fora da
tela. O painel ao lado mostra o arquivo, a origem da master key e o total
de credenciais. `a` adiciona um nome e depois o valor secreto. `Enter` ou `e` troca o valor. `d` ou
`Delete` remove com confirmação. `r` recarrega. O valor digitado não entra
no frame, no toast nem no resumo da barra.

## Credenciais

O cofre guarda cada segredo cifrado com AES-256-GCM em `credentials.json`:

```json
{ "version": 1, "algorithm": "aes-256-gcm", "iv": "...", "tag": "...", "data": "..." }
```

`data` é o JSON `{ "name": "value" }` cifrado. A tag de autenticação garante
que um arquivo editado ou cifrado com outra chave falhe ao decifrar, com
código 4.

```bash
mycli credentials set shop.token               # digita sem eco
printf '%s' "$TOKEN" | mycli credentials set shop.token --stdin
mycli credentials get shop.token               # mascarado
mycli credentials get shop.token --reveal
mycli credentials list
mycli credentials status
mycli credentials remove shop.token
```

O valor não passa por argumento de linha de comando. Em terminal, a
digitação é oculta; em pipe, vem pela primeira linha do stdin. Assim ele não
entra no histórico do shell nem na lista de processos.

Nomes seguem `service.purpose` em minúsculas: `shop.token`,
`openai.api_key`, `smtp.password`.

## Chave mestra

32 bytes. Fonte, em ordem:

1. `MYCLI_MASTER_KEY`, 64 caracteres hexadecimais (`openssl rand -hex 32`);
2. `~/.mycli/master.key`, gerado na primeira gravação.

Com a variável definida, o arquivo é ignorado. Em CI e em servidores, use a
variável quando não quiser criar uma chave em disco. A rotação é uma
exceção: `mycli credentials rotate-key` exige um cofre existente, gera
uma chave aleatória e a grava em `master.key` com 0600. Depois, remova
a variável antiga do shell, se estava definida.

Com `--from-env`, a chave antiga vem de `master.key` e a nova vem de
`MYCLI_MASTER_KEY`. A nova chave também é gravada em disco. Os dois modos
recifram o cofre.

## O que a cifra protege

Protege contra leitura casual do arquivo, cópia em backup ou sincronização de
pasta e varredura do disco por ferramentas que procuram tokens em texto
claro.

Não protege contra outro processo do mesmo usuário do sistema, que lê
`master.key` e decifra, nem contra um usuário root, nem contra a memória do processo enquanto
o valor está em uso. Para esses casos, injete a chave por variável a partir
de um gerenciador de segredos.

## Usar uma credencial no código

Chame `config.GetCredential("shop.token")`:

```go
token, err := config.GetCredential("shop.token") // Retorna *app.Error com código 4 quando ausente
```

O valor não vai para log, erro, `data` do `--json` sem `--reveal`, resposta
de tool MCP nem frame da TUI. `config.Mask(value)` mascara tudo até oito caracteres;
para valores maiores, mantém quatro iniciais e dois finais.

A skill `termfy-config` detalha o modelo de segurança e o passo a passo para
declarar chaves e consumir credenciais.
