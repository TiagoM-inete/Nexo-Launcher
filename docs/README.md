# Site do Nexo

Site estático do Nexo Launcher (HTML, CSS e JavaScript, sem servidor e sem dependências). Funciona a partir de qualquer pasta, incluindo o GitHub Pages.

| Ficheiro | Para que serve |
| --- | --- |
| `config.js` | **A única coisa que tens de preencher:** versão e ligações |
| `index.html` | A página, com o texto e as perguntas frequentes |
| `styles.css` | O visual |
| `js/data.js` | Níveis, kits e módulos. Gerado pelo código do launcher com `node scripts/site-data.js` |
| `js/tiers.js` | As contas do ranked, iguais às do launcher |
| `js/duelo.js` | As regras do duelo e o bot |
| `js/cena.js`, `js/jogo.js`, `js/frames.js` | O desenho, os comandos e os frames do duelo |
| `js/site.js` | As outras interações |
| `launcher/` | A interface verdadeira do launcher, com dados de exemplo. Gerada com `node scripts/build-preview.js` e `node scripts/site-launcher.js` |
| `fonts/` | Instrument Sans e JetBrains Mono, com as licenças (têm de ir junto) |
| `img/` | Os renders e a imagem de partilha (`og.png`) |

## Ligações

Abre o `config.js` e escreve os endereços. Uma ligação vazia não parte nada: os botões de download ficam "Em breve" e as ligações do rodapé desaparecem. Os `.exe` vão para as Releases do repositório, não para esta pasta.

## Renders

Foram feitos no Blender com o modelo do jogador e as texturas do Minecraft 1.21.11. As texturas originais não estão nesta pasta e não devem ser publicadas; aqui só estão as imagens finais. A nota no rodapé ("O Nexo não é um produto oficial do Minecraft...") fica sempre.
