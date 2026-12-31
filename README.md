# Jogo Família

A seleção da Lia e o menu ficam em `jogo/src` (React). O playground e os recursos do Babylon.js ficam em `lia-preview/movimento`.

## Build

Com Node.js 24, execute `npm ci --prefix jogo` e `npm run build` na raiz. Sirva a pasta `dist` com um servidor HTTP para testar a saída publicada.

## Vercel

Importe o repositório e mantenha o diretório raiz em `.`. O `vercel.json` configura a instalação, o build e a saída em `dist`. Esta versão usa apenas arquivos estáticos e não exige variáveis de ambiente. A integração com Supabase fica para uma etapa posterior.

O roteamento usa fragmentos (`#/` e `#/playground`). Recarregar o app volta à seleção da Lia e mantém as cores salvas no navegador.

A Vercel publica `dist/index.html` em `/`. As pastas de código `jogo/` e `lia-preview/` não viram prefixos da URL do jogo. Para notas internas que devem ficar fora do repositório, use `.local/`, já incluída no `.gitignore`.

## Multiplayer

O [Blueprint multiplayer](docs/BLUEPRINT_MULTIPLAYER.md) define a autoridade da partida, os eventos Realtime, a persistência, a reconexão e os testes para a futura integração com Supabase.
