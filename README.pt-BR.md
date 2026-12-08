<p align="center"><img src="assets/powerblock.svg" width="96" alt="Power Block"></p>

# Power Block

[English](README.md) · **Português (Brasil)** · [简体中文](README.zh-CN.md) · [Site](https://linuxhell.github.io/power-block/)

Bloqueador de conteúdo baseado no **uBlock Origin**, com recursos que o uBO não tem:

- **Detecção de anti-adblock.** O popup mostra o nome do anti-adblock do site (AntiAdBlockCore, Admiral, BlockAdBlock, FuckAdBlock, Google Funding Choices, Sourcepoint, Blockthrough, Ad-Shield e outros) e diz se ele está bloqueando a página naquele momento.
- **Botão "Neutralizar".** Um clique cria uma regra **em Meus filtros**, num bloco marcado que você pode remover quando quiser. Além da regra, ativa nesse site um motor anti-anti-adblock: iscas falsas, requisições-isca "bem-sucedidas", stubs de FuckAdBlock/BlockAdBlock e remoção de paredes. Esse motor funciona até sem a permissão de *user scripts*.
- **Coletor** (o *logger* do uBO, agora também no Lite): mostra tudo o que o site carregou, uma linha por requisição. Bloqueados ficam em **vermelho escuro**, permitidos em verde e redirecionados em âmbar, sempre com **a regra e a lista** que agiram.
- **Regras sem sintaxe.** Cada linha do Coletor tem **"Criar regra"**, com opções em frases simples ("Bloquear tudo de *x* só neste site", "Liberar *x* neste site", "Esconder este elemento"…). O Power Block escreve a regra técnica, mostra uma prévia e a coloca em **Meus filtros** e em **Minhas regras**. Linhas afetadas por uma regra sua ganham **"Desfazer regra"**.
- **Idiomas:** português (Brasil), English e 简体中文 para **toda** a extensão (Power Block e a interface do uBO/uBO Lite). Escolha no popup, no painel ou no Coletor.
- **Diagnóstico do site em um .zip.** O site é recarregado com um gravador que registra iscas checadas, timers e eval anti-adblock, erros de JS e CSP, paredes, bloqueios de rede, estado de todos os filtros, HTML e captura de tela. O arquivo `RESUMO.md` já traz os achados automáticos. Anexe o .zip numa issue para a correção sair numa versão nova.
- **Seletor de elementos reforçado.** Funciona em sites hostis como filecatchers.com e fcportables.com (veja [Correções em relação ao uBO](#correções-em-relação-ao-ubo)).
- **Restaurar clique direito e cópia** por site.
- **Atualização automática** da extensão e dos filtros.
- Os filtros são **os mesmos do uBlock Origin**, atualizados do mesmo jeito.

| Sabor | Navegadores | Base |
|---|---|---|
| **Power Block Lite** (MV3) | Chrome, Edge, Brave, Vivaldi, Opera e outros Chromium | uBO Lite |
| **Power Block** (MV2, completo) | Firefox e derivados | uBlock Origin |

## Instalação

### Power Block Lite (Chromium)

**Opção A: atualização nativa (Linux, recomendado).** O navegador instala e atualiza o .crx sozinho, sem modo desenvolvedor:

```bash
curl -fsSLO https://raw.githubusercontent.com/linuxhell/power-block/main/tools/updater/install-chrome-policy-linux.sh
bash install-chrome-policy-linux.sh
```

**Opção B: sem empacotar + atualizador (Linux, macOS, Windows).**

1. Rode o atualizador uma vez. Ele baixa a versão mais nova para uma pasta fixa:
   - Linux/macOS: `tools/updater/pb-update.sh` (pasta `~/.local/share/power-block-lite`). Depois rode `pb-update.sh --install-timer`.
   - Windows: `powershell -ExecutionPolicy Bypass -File tools\updater\pb-update.ps1`. Depois rode o mesmo comando com `-InstallTask`.
2. Abra `chrome://extensions`, ative o **Modo do desenvolvedor** e use **Carregar sem compactação** apontando para essa pasta.
3. A partir daí o atualizador troca os arquivos e o Power Block percebe a versão nova e **se recarrega sozinho**.

> Para que as regras `##+js(...)` de Meus filtros funcionem no Lite, ative **"Permitir scripts de usuário"** em `chrome://extensions` → Power Block Lite → Detalhes. O neutralizador do Power Block funciona mesmo sem isso.

### Power Block (Firefox)

Instale o `.xpi` assinado da página de [Releases](https://github.com/linuxhell/power-block/releases). Ele traz `update_url`, então o Firefox se atualiza sozinho. As listas de filtros se atualizam como no uBO.

## Como usar o "Neutralizar"

1. Entre no site. Se houver anti-adblock, o ícone fica com o selo vermelho e o popup mostra o nome dele.
2. Clique em **Neutralizar**. A página recarrega já sem a parede.
3. Para desfazer, use o botão no popup ou apague o bloco `! ▶ Power Block · neutralize · …` em **Painel → Meus filtros**. Os seletores cosméticos aparecem na lista por site.
4. Se o site continuar bloqueando, clique em **Diagnosticar**. O .zip gerado mostra exatamente o mecanismo usado.

## Correções em relação ao uBO

| Problema no uBO / uBO Lite | No Power Block |
|---|---|
| O seletor e o zapper **não abrem em sites `http://`**, porque `crypto.randomUUID()` só existe em contexto seguro. Afeta o uBO Lite e o uBO completo. | O identificador é gerado com `getRandomValues`. |
| O seletor seleciona o **overlay transparente de popunder** que cobre a página inteira, ou não seleciona nada. | O teste de clique atravessa esses "pega-cliques". |
| O seletor **ignora elementos com `pointer-events:none`**. | Esses elementos podem ser selecionados. |
| O site **remove ou esconde a interface do seletor**, que fecha ou nunca aparece. | A interface fica no *top layer* (popover), protegida contra remoção e recolocada se o site mexer nela. |
| O site bloqueia o clique direito, então não há como abrir o seletor. | Há atalhos de teclado (Alt+Shift+B, Alt+Shift+Z, Alt+Shift+L), item no menu de contexto e o interruptor "Restaurar clique direito". |
| No uBO Lite, o botão "Relatar" manda o problema para o repositório do uBO. | Abre o diagnóstico .zip do Power Block. |

## Desempenho

O Power Block não deixa nenhum processo rodando em segundo plano:

- O detector faz algumas varreduras nos primeiros segundos da página (cerca de 1 ms cada) e depois fica parado.
- A observação de rede do log só é ligada enquanto a janela do log ou um diagnóstico está aberto.
- O neutralizador só é injetado nos sites que você neutralizou.

## Como o projeto é construído

O Power Block é uma **camada** sobre os builds oficiais:

- `core/pb/`: código do Power Block compartilhado pelos dois sabores (detector, assinaturas, neutralizador, log, diagnóstico, zip, atualizador).
- `targets/lite`, `targets/full`: adaptadores para o uBO Lite e para o uBO.
- `tools/build.mjs`: copia o build upstream intacto, adiciona o Power Block e aplica **patches ancorados**. Se o upstream mudar e um patch não encaixar, o build **falha** em vez de gerar uma versão quebrada.
- `docs/`: o site, servido pelo GitHub Pages.
- `.github/workflows/release.yml`: roda a cada 6 horas. Se houver build novo do upstream, gera o Power Block com os filtros mais recentes, roda os testes num Chromium real, publica a release e atualiza `updates/` (atualização automática). Se quebrar, abre uma issue.

```bash
tools/dev.sh all --test   # build local dos dois sabores + testes E2E
```

Assinaturas novas de anti-adblock vão em `core/pb/signatures.js`.

### Segredos opcionais do repositório

- `CRX_PRIVATE_KEY`: chave PEM que assina o `.crx` e fixa o ID `afjjblfgnlindlmdlmbnkfcjaedgdepl`. Necessária para a opção A.
- `AMO_JWT_ISSUER` e `AMO_JWT_SECRET`: credenciais da API do addons.mozilla.org, para assinar o `.xpi` (canal *unlisted*).

## Apoie o projeto

O Power Block não tem anúncios, rastreadores nem listas de permissão patrocinadas. Se ele te ajuda, você pode doar pelo PayPal para **jv12802@gmail.com** ([doar](https://www.paypal.com/donate/?business=jv12802%40gmail.com&no_recurring=0&currency_code=BRL)).

## Licença e créditos

GPLv3. O Power Block é um derivado do [uBlock Origin e do uBO Lite](https://github.com/gorhill/uBlock), de Raymond Hill e colaboradores. As listas de filtros vêm do uBlock Origin, EasyList, EasyPrivacy, Peter Lowe e outras, com seus respectivos autores. Os problemas do Power Block devem ser relatados **aqui**, não nos repositórios do uBO.
