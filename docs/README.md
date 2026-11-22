# Site do Nexo

Página única de divulgação do Nexo Launcher: o que é, a arena e o bot, os modos, o ranked, os módulos, segurança, perguntas frequentes e download. É um site estático (HTML, CSS e um pouco de JavaScript), sem servidor e sem dependências: as letras e as imagens estão na própria pasta.

## O que está aqui

| Ficheiro | Para que serve |
| --- | --- |
| `index.html` | A página toda, com o texto e as perguntas frequentes |
| `styles.css` | O visual (mesmas cores e letra do launcher 1.8) |
| `config.js` | **A única coisa que tens de preencher:** versão e ligações |
| `site.js` | Lê o `config.js`: põe a versão e os nomes dos ficheiros, desliga os botões sem ligação |
| `img/` | Capturas do launcher (`app-*.webp`), a cena em pixel art (`cena.png`), a imagem de partilha (`og.png`), o ícone e os ícones dos modos |
| `fonts/` | Instrument Sans e JetBrains Mono, com as licenças OFL (têm de ir junto) |

As capturas foram tiradas da pré-visualização do launcher, com dados de exemplo (o site diz isso por baixo da primeira). Se mudares a interface, substitui-as por capturas novas com o mesmo nome.

## Preencher o config.js

```js
window.NEXO_SITE = {
  version: '1.8.1',
  links: {
    instalador: 'https://github.com/TiagoM-inete/Nexo-Launcher/releases/download/v1.8.1/NexoSetup-1.8.1.exe',
    portatil:   'https://github.com/TiagoM-inete/Nexo-Launcher/releases/download/v1.8.1/Nexo-Launcher-1.8.1.exe',
    discord:    'https://discord.gg/<convite>',
    tiktok:     'https://www.tiktok.com/@<conta>',
    loja:       ''
  }
};
```

- Uma ligação vazia não parte nada: os botões de download ficam "Em breve" (com uma nota por baixo) e as ligações do rodapé desaparecem.
- Ao lançar uma versão nova, muda só `version` e as duas ligações de download.
- `loja` fica vazia enquanto não houver licenças à venda. A pergunta "O Nexo é grátis?" e a secção do ranked explicam a licença (só para o top 20 público); se mudares os preços ou o que a licença dá, muda também esse texto no `index.html`.

## Onde pôr os .exe

Nas **Releases** do repositório [TiagoM-inete/Nexo-Launcher](https://github.com/TiagoM-inete/Nexo-Launcher/releases): cada ficheiro tem de ter menos de 2 GiB e não há limite de tamanho total nem de largura de banda. Não ponhas os .exe dentro do repositório em si (o GitHub recusa ficheiros acima de 100 MiB). Depois de criares a release, copia o endereço de cada ficheiro para o `config.js`.

## Onde está online

O site está no repositório [TiagoM-inete/Nexo-Launcher](https://github.com/TiagoM-inete/Nexo-Launcher), na pasta `docs/`, e o GitHub Pages publica-o em https://tiagom-inete.github.io/Nexo-Launcher/ (ramo `main`, pasta `/docs`). Cada alteração enviada para o `main` atualiza o site em um ou dois minutos.

Para mudar uma ligação sem programas: abre `docs/config.js` no GitHub, carrega no lápis (Edit), muda o endereço e faz Commit changes.

A imagem de partilha (o cartão que aparece no Discord, WhatsApp, etc.) já aponta para esse endereço no `index.html` (`og:image` e `og:url`). Se mudares o nome do repositório ou passares a usar um domínio teu, troca esses dois endereços.

## Antes de publicar, confirma

- [ ] As duas ligações de download descarregam a versão certa.
- [ ] O convite do Discord não expira (nas opções do convite, "Nunca").
- [ ] O texto das perguntas frequentes continua certo para a versão que estás a lançar (requisitos, versão do Minecraft da arena, licença).
- [ ] A nota no rodapé ("O Nexo não é um produto oficial do Minecraft...") fica sempre.
