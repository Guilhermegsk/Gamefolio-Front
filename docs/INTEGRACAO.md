# Integração do frontend com os microserviços

O backend foi analisado em `TrabalhoFinalBack`: controllers, DTOs compartilhados, configuração do gateway, documentação HTTP, scripts de inicialização e JARs executáveis. Os contratos existentes são usados sem alterar código ou bancos de desenvolvimento do backend.

```mermaid
flowchart LR
    Browser[Navegador] --> Vite[Frontend / proxy local]
    Vite --> Gateway[Gateway :8080 / JWT]
    Gateway --> User[Usuários :8081]
    Gateway --> Library[Biblioteca e backlog :8082]
    Gateway --> Integration[Integrações e arquivos :8083]
    Gateway --> Recommendation[Recomendações :8084]
    Gateway --> Achievement[Conquistas :8085]
    Gateway --> Guide[Guias :8086]
```

## Organização do cliente

- `src/lib/api.js`: entrada única para HTTP, Bearer token, `multipart/form-data`, download de CSV, timeout, cancelamento e Problem Details.
- `src/lib/session.js`: guarda o token e a expiração em `sessionStorage`, com fallback em memória quando o armazenamento estiver indisponível. Senhas não são persistidas pelo frontend.
- `src/lib/platformAuthorization.js`: guarda apenas plataforma, usuário Gamefolio e prazo para reconhecer o retorno do login externo na mesma aba. A senha da plataforma, API keys e tokens externos não são guardados nesse registro.
- `src/lib/usePlatformSync.js`: recarrega vínculos confirmados e importa os jogos depois da autorização e nos novos logins Gamefolio. Estados pendentes de outra conta ou expirados não são reaproveitados.
- `src/lib/useLibrary.js`: carrega perfil, biblioteca e progresso; aguarda confirmação de mutações e atualiza os registros com as respostas reais.
- Páginas de recomendações e integração: consultam diretamente seus serviços pelo gateway, com estados de carregamento, falha e resultado vazio.
- `GameActivity.jsx`: consulta/sincronização de conquistas e cadastro/remoção de guias.

Uma resposta 401 de uma requisição autenticada encerra a sessão e leva ao login. Credenciais inválidas no login mostram o erro do formulário. Falhas 5xx e de transporte permanecem erros; não geram bibliotecas vazias, autenticação local ou resultados simulados.

## Operações conectadas

Todos os caminhos abaixo recebem o prefixo `/api` pelo cliente.

| Tela/ação | Serviço e rotas |
| --- | --- |
| Cadastro e acesso | `POST /auth/register`, `POST /auth/login` |
| Perfil e preferências | `GET/PUT /users/me` |
| Biblioteca e detalhes | `GET/POST /library/games`, `GET/PATCH/DELETE /library/games/{id}` |
| Backlog | `POST/PATCH/DELETE /backlog/{id}`; o quadro usa a biblioteca já recebida |
| Capacidades e vínculos | `GET /integrations/platforms`, `GET /integrations`, `DELETE /integrations/{platform}` |
| Login Steam/PlayStation (`authentication=browser`) | `POST /integrations/{platform}/login` abre o site oficial em janela separada; `GET/DELETE /integrations/{platform}/login/{id}` acompanha ou cancela |
| Login Xbox, e Steam sem navegador local (`authentication=openid`) | `POST /integrations/{platform}/authorize`; a aba atual vai para `authorizationUrl`, sem o JWT na URL |
| Retorno Steam OpenID/Xbox | `GET /integrations/auth/steam/callback`, `GET /integrations/auth/xbox/callback`; o backend valida e retorna ao frontend |
| Importação das contas conectadas | `POST /integrations/{platform}/sync`, iniciada automaticamente após o vínculo confirmado |
| Modelo, arquivo e histórico | `GET /imports/template`, `POST /imports`, `GET /imports` |
| Ranking, inclusive sugestões do início | `POST /recommendations` |
| Progresso e conquistas | `GET /achievements`, `GET /achievements/games/{id}`, `POST /achievements/games/{id}/sync` |
| Guias | `GET/POST /guides/games/{id}`, `DELETE /guides/{guideId}` |

Busca, filtros, ordenação e favoritos exibidos são aplicados à biblioteca do usuário retornada pela API. Os favoritos são gravados no servidor. O ranking é calculado e persistido pelo serviço de recomendações, incluindo critérios, pontuação e motivos.

## Compatibilidade de dados

O cliente envia apenas campos graváveis. IDs, `gameId`, `externalIds`, contagens de conquistas, score e outros campos derivados não entram no JSON de criação/atualização. É usado o `id` do vínculo da biblioteca nas rotas, conforme o contrato; `appId` é um identificador distinto da Steam. A sincronização registra os identificadores externos PlayStation/Xbox para a consulta de conquistas correspondente.

Na importação, o navegador envia o arquivo original. O limite de tamanho é conferido antes do envio e novamente pelo backend; parsing, deduplicação, validação das linhas e persistência dos relatórios ficam nos serviços. A dependência de parsing Excel do protótipo foi removida.

`null` em avaliação, duração, dificuldade ou progresso significa informação desconhecida. A interface não preenche esses campos com metadados de exemplo. O usuário pode complementar informações nos detalhes do jogo. Como o PATCH do backend ignora escalares nulos, campos numéricos e URL deixados em branco na edição preservam os valores anteriores. Preferências numéricas do perfil, por outro lado, são removidas por `null` no PUT.

O conjunto de capas locais é apenas um recurso visual. Não cadastra jogos nem fornece notas, duração, dificuldade ou progresso. Imagens inválidas usam um placeholder.

## Limitações confirmadas no backend

- Não há refresh token ou revogação individual no logout. O frontend descarta o JWT e solicita novo login ao expirar.
- Steam, no login em janela separada, usa a sessão do próprio usuário, sem `STEAM_API_KEY`; essa sessão dura cerca de um dia. No OpenID (sem navegador local), a consulta depende da chave do servidor e da visibilidade da biblioteca. O usuário não fornece API key nem SteamID no frontend.
- Xbox oferece autorização Microsoft; a aplicação e a proteção de tokens são configuradas pelo administrador. Os dados representam histórico acessível por endpoints comunitários, sem garantia de toda a biblioteca de compras.
- PlayStation e Steam entram pelo site oficial em janela separada aberta pelo backend local. O front acompanha o login por polling e importa os jogos ao concluir; não recebe a sessão nem a senha.
- Epic Games ainda não tem conector.
- A Steam não classifica conquistas perdíveis. O frontend preserva `missable=null` como desconhecido.
- Guias específicos são links cadastrados pelo usuário. O diretório Steam aparece separado desses links.

## Configuração e validação

Em desenvolvimento e preview, o Vite encaminha `/api` para `API_PROXY_TARGET`. O proxy retira o cabeçalho Origin ao chamar a API interna porque o navegador já está na mesma origem do frontend; o JWT continua obrigatório. A configuração CORS do backend não foi alterada. Se o navegador chamar uma API em outra origem diretamente, configure as origens permitidas no gateway e nos serviços.

Os testes unitários validam payloads, isolamento dos campos graváveis, upload, erros, 401, expiração/restauração de sessão, destino de autorização e correlação de usuário/prazo. O teste de integração abre o navegador e usa gateway e seis serviços reais, com bancos H2 em memória. Os provedores externos Steam, Microsoft e PlayStation, além de cenários explícitos de indisponibilidade, são controlados pelo teste. Os callbacks do Gamefolio, a validação dos vínculos, a importação e a persistência usam o backend real. Docker/PostgreSQL e contas pessoais não fazem parte dessa suíte.

O perfil padrão atual do backend é PostgreSQL (`db_gamefolio`, tabelas de domínio no esquema `public` e dados técnicos no esquema `tecnico`). Usuário, preferências, biblioteca, backlog, contas conectadas, importações, recomendações, conquistas e guias são gravados nesse banco; no navegador ficam apenas a sessão JWT e o registro temporário do login externo. H2 é escolhido explicitamente somente na infraestrutura isolada dos testes ou por quem optar pelo perfil `local`.

O retorno externo deve apontar à mesma origem do frontend em que a sessão foi iniciada (`PLATFORM_FRONTEND_URL`). Não há conversão automática de um login externo em conta Gamefolio: os endpoints implementados exigem primeiro autenticação Gamefolio e depois autorização da plataforma.

Veja o roteiro de acesso em [COMO_EXECUTAR.md](COMO_EXECUTAR.md) e o contrato original em [API do backend](../../../TrabalhoFinalBack/docs/API.md).
