# termfy-tui

A skill `termfy-tui` cria e revisa as screens da TUI do seu binário com
Bubble Tea (`charm.land/bubbletea/v2`) sobre o canvas próprio em
`internal/tui/`. Ela monta o layout em células e trata a navegação por
teclado e por mouse, mantendo o foco no item selecionado. Nas telas que
consultam serviços, também trata o carregamento assíncrono com `ctx.Async`
e libera os recursos ao sair da aba.
No fim, você tem uma screen registrada como aba, com número e ícone, com
estados de carregando, vazio, erro e pronto, testada por teclas, por clique
e por frames nas três faixas de largura. A conferência visual cobre as
paletas clara e escura do terminal.

## Quando usar

- Você quer uma aba nova, como a screen `orders` com a lista de pedidos.
- Uma screen existente precisa de navegação por teclado, mouse, rolagem ou
  um campo de formulário.
- A tela precisa de ícones de papel e de uma barra de ações clicável.
- A tela consulta uma API e você precisa tratar carregamento, erro e
  respostas que chegam fora de ordem.
- Uma screen trava, vaza timers ou deixa o terminal sujo ao sair.

Para entregar a screen junto com o command e a tool do mesmo recurso, use
[termfy-command-set](termfy-command-set.md). A chamada HTTP fica no client
da [termfy-api](termfy-api.md): a screen apresenta o resultado.

## Como pedir

Para uma aba nova:

> Use a skill termfy-tui para criar a screen `orders`, que lista os pedidos
> da loja e mostra o pedido selecionado ao apertar Enter.

Para uma tela que consulta um serviço:

> Use a skill termfy-tui para a screen `orders` carregar ao entrar na aba,
> com `r` para recarregar e mensagem própria quando a API falhar.

Para revisar uma tela existente:

> Use a skill termfy-tui para revisar a screen `orders`: a lista some
> quando troco de aba e volto.

## O que a skill faz

1. Confere o Git e lê a spec aberta em `specs/`: a screen na Surface, o
   Behavior com teclas e estados, o Design e os itens `#termfy-tui`.
2. Confere as versões instaladas de `charm.land/bubbletea/v2`,
   `charm.land/bubbles/v2`, `charm.land/lipgloss/v2` e
   `charm.land/glamour/v2` em `go.mod` antes de usar qualquer API.
3. Lê `internal/tui/screen.go`, `internal/tui/context.go`,
   `internal/tui/components.go`, `internal/tui/canvas.go`,
   `internal/tui/theme.go`, `internal/tui/icons.go`, `internal/tui/shell.go`
   e `internal/tui/screens/registry.go`. Mostra um plano curto com arquivos,
   comportamentos e verificações.
4. Escolhe um dos cinco padrões de `references/screen-patterns.md` e adapta
   só o necessário: lista e detalhe, painel de status, formulário por
   diálogos, visualizador de documento e tela de progresso.
5. Cria `internal/tui/screens/<id>.go` (a partir de
   `template/screen/example.go`), compõe para `LayoutWide`, `LayoutMedium`
   e `LayoutCompact` com `ctx.Layout()`, declara `Icon()` e `Actions()` e
   registra a screen em `All()` e `IDs` de
   `internal/tui/screens/registry.go`. Para abrir direto na aba, acrescenta
   o id em `tui.initialTab` de `internal/config/settings.go`; `--tab` em
   `internal/cli/commands/tui.go` já usa `screens.IDs`.
6. Liga cada comando a uma ação (`tui.Action`), com tecla, clique e entrada
   na paleta na mesma função. Testa a screen com `tui.NewModel` em modo
   `Manual: true` pelo harness de `internal/tui/harness_test.go`, cobrindo
   tecla, clique, `Tab`/`Shift+Tab` e diálogos.
7. Confere as cores do terminal em 60×16, 80×24 e 120×32.
8. Passa a `references/quality-checklist.md` linha a linha, atualiza
   `docs/tui.md`, roda `make validate` e marca `[x]` nos itens.

## Padrões de tela e checklist

`references/screen-patterns.md` traz cinco composições. Cada uma descreve
quando usar, os componentes, as teclas, a composição em `wide`, `medium` e
`compact` e como testar.

| Padrão | Uso |
| --- | --- |
| lista e detalhe | coleção com seleção e painel de leitura, com `table` e `keyValueTable` |
| painel de status | resumo de saúde, versão ou configuração atual |
| formulário por diálogos | poucos campos, editados com `confirm`, `prompt` e `choose` |
| visualizador de documento | aba de documentação com índice e `Markdown` |
| tela de progresso | operação longa com `spinner` e `progressBar` |

`references/quality-checklist.md` é a conferência antes de declarar a tela
pronta: foco visível, estados vazio, carregando e erro, layout a partir de
60×16, ação com tecla, clique e paleta, confirmação antes de apagar, toast
no resultado, resumo em `ctx.Status`, contraste nos temas, glifo só em
`icons.go`, segredo fora do frame, `Watch()` para arquivo lido e timers
parados em `OnLeave` e `OnPause`.

## Exemplo

A screen `orders` recebe a função de carga pelo construtor. Assim cada
instância tem o próprio estado e o teste injeta uma carga local:

```go
package screens

import (
    "context"
    "fmt"

    tea "charm.land/bubbletea/v2"
    "github.com/promovaweb/termfy-starter-kit-go/internal/api"
    "github.com/promovaweb/termfy-starter-kit-go/internal/tui"
)

type ordersLoadedMsg struct {
    items []api.Order
    err   error
}

type OrdersScreen struct {
    tui.BaseScreen
    load    func(context.Context) ([]api.Order, error)
    orders  []api.Order
    loading bool
    errMsg  string
    list    tui.List
}

func NewOrdersScreen(load func(context.Context) ([]api.Order, error)) *OrdersScreen {
    if load == nil {
        load = func(ctx context.Context) ([]api.Order, error) {
            page, err := api.ListOrders(ctx, api.ListOrdersInput{Limit: 50})
            return page.Items, err
        }
    }
    return &OrdersScreen{load: load}
}

func (s *OrdersScreen) ID() string          { return "orders" }
func (s *OrdersScreen) Title() string       { return "Orders" }
func (s *OrdersScreen) Icon() tui.IconRole  { return tui.IconList }
func (s *OrdersScreen) Description() string { return "Shop orders" }

func (s *OrdersScreen) reload(ctx *tui.Context) tea.Cmd {
    s.loading = true
    s.errMsg = ""
    return ctx.Async(func() any {
        items, err := s.load(context.Background())
        return ordersLoadedMsg{items: items, err: err}
    })
}

func (s *OrdersScreen) OnEnter(ctx *tui.Context) tea.Cmd { return s.reload(ctx) }

func (s *OrdersScreen) Update(ctx *tui.Context, msg tea.Msg) tea.Cmd {
    if loaded, ok := msg.(ordersLoadedMsg); ok {
        s.loading = false
        if loaded.err != nil {
            s.errMsg = "Unable to load orders. Press r to retry."
            return nil
        }
        s.orders = loaded.items
        labels := make([]string, len(s.orders))
        for i, o := range s.orders {
            labels[i] = fmt.Sprintf("%s  %s", o.ID, o.Status)
        }
        s.list.SetItems(labels)
    }
    return nil
}

func (s *OrdersScreen) Actions() []tui.Action {
    return []tui.Action{
        {Keys: []string{"r"}, Description: "reload", Icon: tui.IconRefresh, Run: s.reload},
    }
}

func (s *OrdersScreen) Render(ctx *tui.Context, c *tui.Canvas, area tui.Rect) {
    if s.loading {
        tui.StateView(c, area, ctx.Theme(), tui.StateLoading, "Loading orders...", "")
        return
    }
    if s.errMsg != "" {
        tui.StateView(c, area, ctx.Theme(), tui.StateError, s.errMsg, "")
        return
    }
    tui.ListPanel(c, area, ctx.Theme(), "Orders", &s.list)
}
```

O registro entra em `internal/tui/screens/registry.go` em `All()` e `IDs`.
Com `orders` em `tui.initialTab` (`internal/config/settings.go`), a aba
abre direto:

```bash
mycli tui --tab orders
mycli config set tui.initialTab orders
```

Trecho do frame em 80×24, depois da carga e de uma tecla `j`:

```text
╭ Orders ──────────────────────────────────────────╮
│   o1  open                                       │
│ > o7  paid                                       │
╰──────────────────────────────────────────────────╯
Enter selects an order
```

O teste usa o harness de `internal/tui/harness_test.go`, sem pausa fixa:

```go
func TestOrdersScreenNavigation(t *testing.T) {
    h := newHarness(t, 80, 24, NewOrdersScreen(func(context.Context) ([]api.Order, error) {
        return []api.Order{{ID: "o1", Status: "open"}, {ID: "o7", Status: "paid"}}, nil
    }))
    h.drainAsync()
    h.key("j")
    if !strings.Contains(h.text(), "> o7  paid") {
        t.Fatalf("expected o7 selected, got:\n%s", h.text())
    }
    h.checkGeometry(80, 24)
}
```

## Regras que a skill segue

- **Bubble Tea v2 sobre o canvas do kit.** Toda tela implementa `tui.Screen`
  (embutindo `tui.BaseScreen`) e desenha no `*tui.Canvas` em `Render`.
- **Uma screen por arquivo, com construtor.** Estado no escopo do pacote
  vaza seleção entre duas instâncias ou dois testes.
- **Componentes compartilhados.** `tui.Panel`, `tui.Table`, `tui.ListPanel`,
  `tui.StateView`, `tui.Spinner`, `tui.ProgressBar`, `tui.Link`,
  `tui.KeyValueTable`, `tui.Button` e `tui.Split` mantêm o visual igual
  entre abas.
- **Ação única para tecla, clique e paleta.** Cada comando é um
  `tui.Action` retornado por `Actions()`. O botão (`tui.ShortcutBadge`), a
  zona clicável (`c.Zone`) e a entrada da paleta chamam a mesma função.
- **Layout por faixa.** A tela lê `ctx.Layout()` e compõe para `LayoutWide`,
  `LayoutMedium` e `LayoutCompact`.
- **Diálogo no lugar de formulário.** Um ou dois campos usam `ctx.Prompt`,
  `ctx.Choose`, `ctx.Confirm` e `ctx.Secret`. Efeito destrutivo usa
  `Danger`.
- **Resumo e toast.** `ctx.Status` mostra o resumo da tela e `ctx.Notify`
  mostra o resultado de cada ação.
- **Ícones de `internal/tui/icons.go`.** Nenhum glifo de papel fixo na
  screen; a key `tui.icons` troca o conjunto `nerd`, `unicode` ou `ascii`.
- **Mouse e teclado no mesmo efeito.** O clique, o hover e a roda passam
  pela mesma ação da tecla. O teste usa `h.click`, `h.clickText` e `h.wheel`.
- **Cores de `ctx.Theme()`.** Cor fixa no código quebra uma das paletas. No
  tema `terminal`, cada cor sai dos 16 slots ANSI em `DefaultTerminalSlots`
  ou de `DefaultColor`.
- **`Render` sem bloqueio.** `Render` só desenha no canvas. Trabalho ativo
  começa em `OnEnter` com `ctx.Async` e para em `OnLeave`.
- **Arquivo observado.** `Watch()` lista os arquivos que a tela lê. O shell
  recarrega a tela quando outro processo muda um deles e avisa no toast.
- **Pausa no foco.** `OnPause` para timers e `OnResume` retoma.
  `ctx.Animate()` governa animações curtas de diálogos e toasts.
- **Cleanup em `OnLeave`.** O shell chama `OnLeave` na troca de aba e no
  encerramento, então pare timers e estado transitório ali.
- **A aplicação é dona do programa.** A screen sai com `ctx.Quit()`, sem
  `os.Exit()` e sem escrever em stdout.
- **Respostas antigas descartadas.** `ctx.Async` descarta resultados de
  telas já deixadas para uma carga lenta não substituir uma mais nova.
- **Mensagem própria no erro.** A screen não mostra o erro bruto da API,
  que pode trazer detalhes internos do serviço.
- **Serviço compartilhado.** A screen chama o mesmo client do CLI e do MCP,
  sem duplicar autenticação nem HTTP.

## O que ela entrega

A skill relata os arquivos alterados, as versões conferidas, as teclas, as
ações, os estados cobertos, as dimensões ensaiadas e um frame real capturado.
Separa testes executados, exemplos só compilados e comportamentos não
exercitados.

| Arquivo | Mudança |
| --- | --- |
| `internal/tui/screens/<id>.go` | screen nova ou revisada |
| `internal/tui/screens/registry.go` | screen em `All()` e `IDs` |
| `internal/config/settings.go` | id em `tui.initialTab`, quando abre direto |
| `internal/tui/shell_test.go` e `internal/tui/screens/<id>_test.go` | testes no harness com `tui.NewModel` |
| `docs/tui.md` | teclas e uso da aba |

## Próxima skill

Se a screen trouxe uma preferência nova, declare a key com
[termfy-config](termfy-config.md). Para expor o mesmo recurso a agentes,
siga com [termfy-mcp](termfy-mcp.md).
