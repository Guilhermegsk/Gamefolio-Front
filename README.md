# gamefolio · SRGBJD

Frontend React + Vite do Sistema de Gerenciamento e Recomendação de Bibliotecas de Jogos Digitais, integrado ao backend em microserviços de `TrabalhoFinalBack`.

**Passo a passo para iniciar os serviços, criar conta e acessar o sistema:** [docs/COMO_EXECUTAR.md](docs/COMO_EXECUTAR.md).

**Análise dos contratos e organização da integração:** [docs/INTEGRACAO.md](docs/INTEGRACAO.md).

## Acesso rápido no Windows

### Terminal 1 — backend

```powershell
Set-Location -LiteralPath 'C:\Users\tauru\Documents\Trabalhos 2026.2\Projeto de Software\TrabalhoFinalBack'
$env:JAVA_HOME = 'C:\Users\tauru\.jdks\openjdk-25.0.2'
.\mvnw.cmd verify
.\scripts\start-local.ps1 -JavaHome $env:JAVA_HOME
```

Espere `BUILD SUCCESS` antes de iniciar os serviços. Se já houver uma execução pela IDE ou por script, use-a ou encerre-a antes de recompilar/iniciar outra cópia.

### Terminal 2 — frontend

```powershell
Set-Location -LiteralPath 'C:\Users\tauru\Documents\Trabalhos 2026.2\Projeto de Software\TrabalhoFinalFront\SRGBJD'
npm.cmd ci
npm.cmd run check:api
npm.cmd run dev
```

Abra **http://localhost:5173**. Clique em **Cadastre-se** no primeiro acesso ou entre com uma conta existente do backend. Não há jogos fictícios nem acesso automático à antiga demonstração. As contas locais da versão anterior não são contas do servidor.

A API está em **http://localhost:8080**. Essa porta serve JSON; a interface web está em 5173. Na configuração padrão atual, as contas e os jogos persistem no PostgreSQL, no banco db_gamefolio. O perfil H2 é uma alternativa explícita de desenvolvimento/testes.

## Funcionalidades integradas

| Módulo | Recursos |
| --- | --- |
| Usuário | Cadastro e login JWT, perfil, e-mail de contato, preferências e limites numéricos. |
| Biblioteca | Biblioteca unificada da conta, cadastro e edição de metadados, busca, filtros, favoritos, grade/lista e remoção confirmada. |
| Backlog | Inclusão, retirada sem apagar o jogo, alteração de status e prioridade pelo serviço da biblioteca. |
| Recomendações | Ranking Top-K calculado no backend, critérios, motivos e mensagens para ausência de jogos elegíveis. |
| Integração | Login oficial Steam, autorização Microsoft, sessão PlayStation conforme o backend, importação automática após conexão/login, CSV/XLSX e relatórios. |
| Conquistas | Consulta/sincronização, lista individual, progresso, classificação de perdíveis quando disponível e identificação de 100%. |
| Guias | Consulta, cadastro e remoção de links pessoais; acesso separado à comunidade Steam quando o jogo possui App ID. |

A interface mantém tema escuro, responsividade e navegação por teclado. Gravações são refletidas após confirmação do servidor. Erros de API aparecem nas telas, sem substituição por dados simulados.

## Configuração

Os padrões funcionam com os projetos nas pastas atuais. Para personalizar, copie `.env.example` para `.env.local`, preservando uma configuração já existente:

```dotenv
VITE_API_URL=/api
API_PROXY_TARGET=http://127.0.0.1:8080
```

O Vite encaminha `/api` ao gateway tanto no desenvolvimento quanto no preview. Reinicie o Vite após alterar o ambiente. A sessão JWT fica em `sessionStorage`, com restauração na mesma aba e descarte na saída/expiração; senhas não são armazenadas pelo frontend.

O jogador não cria nem informa API keys. Em **Plataformas**, use **Entrar com Steam**, **Entrar com Microsoft** ou **Conectar PlayStation**. O frontend importa os jogos após a conexão e atualiza as contas já autorizadas ao entrar novamente no Gamefolio. As configurações únicas de aplicativo pertencem à administração do backend; veja a seção de administração no guia.

## Login nas plataformas

- **Steam:** OpenID oficial identifica a conta; o usuário não digita SteamID nem API key. Após o retorno validado, a biblioteca é importada automaticamente. Os detalhes de jogos precisam estar públicos. Uma chave de aplicativo, configurada uma vez no servidor, habilita as consultas; não é uma credencial de cada jogador.
- **Xbox:** o usuário autoriza sua conta Microsoft. O backend usa a aplicação registrada pelo administrador e importa o histórico acessível por seu conector Xbox.
- **PlayStation:** login no site oficial em janela separada, sem copiar NPSSO. O servidor protege a sessão e importa jogos com troféus, jogados e comprados.
- **Epic Games:** ainda não tem conector; use cadastro manual ou planilha.

Contas conectadas precisam estar confirmadas pelo backend (`verified=true`) para participar da atualização automática. Vínculos antigos de consulta pública não são tratados como login confirmado. As configurações do aplicativo e as chaves de servidor não aparecem como tarefa do jogador.

Avaliação, duração e dificuldade desconhecidas continuam desconhecidas. Complete os metadados para satisfazer os critérios de recomendação. A classificação de conquistas perdíveis depende da origem; os guias específicos são links cadastrados na conta.

## Comandos de desenvolvimento

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview
npm.cmd run test:integration
```

- `test`: contratos do cliente HTTP, tratamento de erros e sessão.
- `build`: gera `dist/`.
- `preview`: valida o build em **http://localhost:4173**, com o backend disponível.
- `test:integration`: inicia frontend e sete processos reais em portas próprias, usa bancos em memória e abre Chrome para testar os fluxos. Requer os JARs compilados e JDK 25. Apenas os provedores externos Steam, Microsoft e PlayStation usam dados controlados de teste; os callbacks e serviços do Gamefolio são reais. Não altera os bancos de desenvolvimento.

Logs e capturas do teste completo ficam em `.tools/system-tests/`. O guia explica caminhos alternativos, portas, inicialização pelo IntelliJ, Docker e solução de erros. Os testes do frontend usam bancos H2 em memória; Docker, PostgreSQL e contas pessoais dos provedores não fizeram parte dessa suíte.

## Estrutura

```text
src/
  components/   Componentes, formulários, conquistas e guias
  data/         Opções da interface e associação visual de capas
  lib/          Cliente HTTP, sessão e estado da biblioteca
  pages/        Telas dos módulos
  styles/       Layout, páginas, responsividade e estados da API
scripts/        Verificação da saúde dos serviços
tests/          Testes unitários, navegador e infraestrutura isolada
docs/           Passo a passo de acesso e análise da integração
public/games/   Arte ilustrativa; não cadastra jogos nem fornece metadados
```

As capas locais foram obtidas do CDN da Steam. DM Sans e Manrope são distribuídas pelos pacotes Fontsource, com suas respectivas licenças.
