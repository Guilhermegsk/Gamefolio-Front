# Como executar e acessar o Gamefolio

Este roteiro usa Windows e PowerShell. O endereço do **sistema no navegador é http://localhost:5173**. A porta 8080 é a entrada das APIs, e não uma página de login.

## 1. Conferir os pré-requisitos

Você precisa de:

- Node.js e npm. A integração foi preparada neste ambiente com Node.js 24.
- JDK **25**, exigido pelo backend.
- PostgreSQL **17**, usado na configuração padrão atual do backend. Neste computador, a conexão já foi preparada no projeto do servidor.
- Os dois projetos nas pastas atuais. O Maven Wrapper já vem no backend; não é necessário instalar Maven separadamente.

Confira o Node em um terminal:

```powershell
node --version
npm.cmd --version
```

O JDK encontrado neste computador fica em `C:\Users\tauru\.jdks\openjdk-25.0.2`. Se usar outro JDK 25, substitua esse caminho nos comandos seguintes.

## 2. Compilar o backend — terminal 1

Abra um PowerShell e execute:

```powershell
Set-Location -LiteralPath 'C:\Users\tauru\Documents\Trabalhos 2026.2\Projeto de Software\TrabalhoFinalBack'
$env:JAVA_HOME = 'C:\Users\tauru\.jdks\openjdk-25.0.2'
& "$env:JAVA_HOME\bin\java.exe" --version
.\mvnw.cmd verify
```

Espere aparecer **BUILD SUCCESS**. Na primeira execução, o Maven precisa de internet para baixar suas dependências.

Se houver serviços anteriores rodando pelo IntelliJ, pare-os no botão Stop antes de recompilar. Um processo Java pode manter seu JAR aberto e impedir a geração da nova versão. O projeto raiz é um agregador: não execute `spring-boot:run` na raiz.

## 3. Iniciar os sete processos — terminal 1

Na mesma pasta e no mesmo terminal:

```powershell
.\scripts\start-local.ps1 -JavaHome $env:JAVA_HOME
```

O script inicia os serviços em segundo plano e grava os logs em `TrabalhoFinalBack\logs`. Aguarde a inicialização. Não execute o script novamente enquanto a primeira execução estiver ativa.

| Processo | Endereço local |
| --- | --- |
| Gateway, entrada usada pelo frontend | http://localhost:8080 |
| Usuários e autenticação | http://localhost:8081 |
| Biblioteca e backlog | http://localhost:8082 |
| Integrações e importação | http://localhost:8083 |
| Recomendações | http://localhost:8084 |
| Conquistas | http://localhost:8085 |
| Guias | http://localhost:8086 |

O perfil padrão atual é **postgres**, com o banco **db_gamefolio** e esquemas separados para os serviços. A configuração do servidor fica em `.local/gamefolio.properties`, fora do Git. Fechar o sistema não apaga as contas e os jogos. Para usar H2 como alternativa explícita, inicie com `scripts/start-local.ps1 -Profile local`; os arquivos desse perfil ficam em `data/`. Não apague dados para corrigir erros de inicialização.

Se o PowerShell bloquear **somente a execução do script**, você pode chamá-lo em um processo com a política aplicada apenas àquela execução:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '.\scripts\start-local.ps1' -JavaHome $env:JAVA_HOME
```

Isso não altera permanentemente a política de execução do computador.

## 4. Preparar o frontend — terminal 2

Abra outro PowerShell:

```powershell
Set-Location -LiteralPath 'C:\Users\tauru\Documents\Trabalhos 2026.2\Projeto de Software\TrabalhoFinalFront\SRGBJD'
npm.cmd ci
```

Os valores padrão já apontam para o gateway local. Opcionalmente, crie uma configuração local, preservando qualquer arquivo que você já tenha:

```powershell
if (-not (Test-Path -LiteralPath '.env.local')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env.local'
}
```

Conteúdo esperado de `.env.local`:

```dotenv
VITE_API_URL=/api
API_PROXY_TARGET=http://127.0.0.1:8080
```

`/api` é encaminhado pelo Vite ao gateway. O navegador não precisa conhecer as portas dos serviços de domínio. Não coloque senhas, JWT_SECRET ou STEAM_API_KEY em variáveis `VITE_*`: elas são incorporadas ao frontend.

## 5. Verificar se o backend está pronto

No terminal do frontend:

```powershell
npm.cmd run check:api
```

Espere ver **OK** para gateway e para os seis serviços. Se algum ainda estiver iniciando, aguarde e repita o comando. O gateway pode estar saudável enquanto um serviço de domínio está indisponível; por isso a verificação local consulta os sete processos.

## 6. Abrir o sistema

Ainda no terminal 2:

```powershell
npm.cmd run dev
```

Mantenha esse terminal aberto. Acesse:

**http://localhost:5173**

Se o frontend já estiver rodando no IntelliJ, VS Code ou em outro terminal, use a instância existente. A porta é fixa: o Vite avisa se ela já estiver ocupada.

## 7. Criar sua conta e entrar

1. Na tela de acesso, clique em **Cadastre-se**.
2. Informe nome, e-mail e uma senha de 8 a 128 caracteres. Confirme a senha.
3. Clique em **Criar conta**. O cadastro é enviado ao backend e já inicia sua sessão. Na tela inicial, use **Conectar minhas contas** para trazer os jogos das suas plataformas.
4. A biblioteca começa vazia. Se a conta já existir, use **Entrar** com o e-mail original e a senha.

Ao entrar novamente no Gamefolio, as plataformas já autorizadas e disponíveis são atualizadas automaticamente. Falhas de uma plataforma são informadas sem impedir o acesso aos jogos já salvos.

As contas e bibliotecas da antiga demonstração em `localStorage` não são contas do backend. Elas não são enviadas ou migradas automaticamente. Use uma conta já cadastrada no servidor ou crie uma nova.

A sessão fica na aba atual e sobrevive ao recarregamento enquanto o JWT for válido. O backend expira o token após aproximadamente uma hora. Quando expirar, entre novamente; os jogos continuam no banco. Em **Perfil e preferências → Sair da conta**, a sessão da aba é descartada.

## 8. Conectar contas e importar seus jogos

O jogador **não cria e não informa API keys**. Chaves de aplicativo pertencem à configuração do servidor, feita uma vez por quem administra o Gamefolio.

### Steam

1. Entre na sua conta Gamefolio.
2. Abra **Plataformas**, ou clique em **Conectar minhas contas** na tela inicial.
3. Clique em **Entrar com Steam**.
4. Você será redirecionado para o login oficial da Steam. Entre e confirme sua conta nesse site; sua senha Steam não passa pelo Gamefolio.
5. A Steam retorna ao backend, que valida a autorização e identifica o SteamID da conta. Você não precisa digitá-lo.
6. O navegador volta ao Gamefolio, e **os jogos são importados automaticamente**.
7. Para buscar alterações depois, use **Atualizar meus jogos** no cartão Steam. Um novo login Gamefolio também atualiza suas contas já autorizadas.

Os detalhes de jogos da Steam precisam permitir a leitura pública. O login confirma a conta; ele não dá acesso à biblioteca privada. Uma configuração ausente no servidor pode permitir conectar a conta, mas impedir a importação; nesse caso, a tela informa indisponibilidade sem pedir uma chave ao jogador.

A sincronização reúne jogos existentes sem perder favorito, backlog, status e prioridade. Avaliações, duração e dificuldade não fornecidas pela origem continuam desconhecidas e podem ser complementadas nos detalhes do jogo.

### Xbox

1. Em **Plataformas**, clique em **Entrar com Microsoft**.
2. Entre e autorize a conta na página da Microsoft.
3. Após o retorno validado pelo backend, o histórico de jogos acessível é importado automaticamente.

O aplicativo Microsoft precisa estar configurado por quem administra o servidor. O jogador apenas autoriza sua própria conta. O conector usa endpoints Xbox comunitários; o histórico acessível pode não representar toda a biblioteca de compras.

### PlayStation

1. Clique em **Entrar com PlayStation**. Uma janela separada do navegador abre no site oficial da Sony.
2. Confira o endereço e entre na sua conta, inclusive com verificação em duas etapas.
3. A janela fecha sozinha e os jogos são importados automaticamente. Não é preciso copiar NPSSO.

O backend precisa rodar no seu computador, com Chrome, Edge, Brave ou Chromium instalado. A senha é informada apenas no site oficial. A Steam usa a mesma janela; a sessão Steam dura cerca de um dia e depois a tela pede um novo login.

### Epic Games e desconexão

Epic Games ainda não tem conector implementado: utilize cadastro manual ou CSV/XLSX. Para desconectar uma plataforma já autorizada, use o botão de desconexão no cartão e confirme; os jogos importados são preservados.

## 9. Editar metadados e organizar a biblioteca — cadastro manual opcional

Se você conectou uma plataforma, seus jogos já estarão na biblioteca. O cadastro manual abaixo é opcional. Para complementar um jogo importado, abra seus detalhes e use **Editar informações**.

1. Para adicionar outro título manualmente, abra **Minha biblioteca → Adicionar jogo**.
2. Informe título e ao menos uma plataforma. Marque **Manter no meu backlog** se quiser organizar esse jogo no quadro.
3. Informe os metadados que souber: gênero, horas, duração, avaliação e dificuldade. Valores desconhecidos podem ficar em branco.
4. Clique em **Adicionar à biblioteca**. O registro só aparece depois de ser confirmado pela API.
5. Abra os detalhes do jogo e use **Editar informações** para complementar seus metadados.
6. Em **Meu backlog**, altere status e prioridade. Retirar um jogo do backlog preserva sua entrada na biblioteca; removê-lo da biblioteca exige outra confirmação.
7. Em **Perfil e preferências**, selecione gêneros e plataformas preferidos e salve. É possível salvar limites de duração, avaliação e dificuldade.
8. Abra **Recomendações**, escolha K de 1 a 20 e clique em **Gerar recomendações**.

**Para o ranking funcionar:** o jogo precisa estar como **Não iniciado** ou **Jogando**, ter avaliação conhecida e satisfazer os filtros. O foco em jogos curtos exige duração; o foco em progresso exige conquistas sincronizadas. Limites numéricos em branco usam os limites salvos no perfil. Se não houver jogos elegíveis, a tela mostra o motivo retornado pelo servidor.

## 10. Importar CSV ou Excel — opcional

1. Abra **Plataformas**.
2. Clique em **Baixar modelo CSV** para obter o arquivo do backend.
3. Preencha sua planilha. A coluna `titulo` é obrigatória; as demais são opcionais.
4. Clique em **Selecionar arquivo** e escolha um `.csv` ou `.xlsx`, até 5 MB e 5.000 jogos.
5. Confira os totais de adicionados, atualizados e rejeitados. O relatório mostra a linha e o motivo de cada rejeição.

Cabeçalhos disponíveis:

```csv
titulo;plataforma;genero;status;horas;duracao;prioridade;avaliacao
Meu jogo;Manual;Aventura;Não iniciado;0;15;Alta;8.5
```

O exemplo é ilustrativo; preencha os valores dos seus jogos. A coluna `avaliacao` permite que jogos importados participem do ranking.

Plataformas: `Steam`, `PlayStation`, `Xbox`, `Epic Games`, `Manual`. Status: `Não iniciado`, `Jogando`, `Concluído`, `Abandonado`. Prioridades: `Alta`, `Média`, `Baixa`.

CSV aceita vírgula ou ponto e vírgula e campos entre aspas. Excel usa a primeira aba; substitua fórmulas por valores. Títulos já cadastrados são rejeitados na importação por planilha, sem impedir a gravação das outras linhas válidas. Os últimos relatórios ficam no seletor **Histórico de importações** e persistem após sair e entrar.

## 11. Conquistas e guias

1. Importe seus jogos de uma conta conectada.
2. Abra os detalhes do jogo e entre em **Conquistas**.
3. Clique em **Sincronizar conquistas** para consultar o progresso pela plataforma correspondente.
4. Steam usa o App ID; PlayStation e Xbox usam os identificadores externos registrados durante a importação.

Dados ainda não consultados aparecem como desconhecidos, sem assumir zero ou 100%. A classificação de conquistas perdíveis permanece não informada quando a origem não a fornece. O selo de platina só aparece quando o serviço confirma esse tipo de troféu.

Para guias, abra a aba **Guias**, informe título, URL HTTP/HTTPS e fonte e clique em **Salvar guia**. Os links ficam na sua conta. Quando o jogo tem App ID, também aparece um acesso separado ao diretório da comunidade Steam.

## 12. Encerrar e iniciar novamente

- **Frontend:** pressione `Ctrl+C` no terminal que executa `npm run dev`.
- **Backend iniciado pelo script:** na pasta do backend, execute `.\scripts\stop-local.ps1`.
- **Backend iniciado pela IDE:** use Stop nas execuções da IDE.

Na próxima vez, não é necessário recompilar tudo se o código e as dependências não mudaram. Execute `start-local.ps1` no backend, `npm run check:api` e `npm run dev` no frontend. Se alterar o backend, pare os processos e gere os JARs novamente antes de iniciar.

## Configuração das integrações — administração do servidor

Esta seção é para quem instala ou administra o sistema, e não uma etapa de acesso de cada jogador. Use `.local/gamefolio.properties` ou variáveis de ambiente do backend. Não exponha segredos em variáveis `VITE_*`.

| Configuração do backend | Finalidade |
| --- | --- |
| `STEAM_API_KEY` | Uma chave de aplicativo no servidor para consultar bibliotecas e conquistas Steam. OpenID funciona sem a chave; a importação precisa dela. |
| `XBOX_CLIENT_ID`, `XBOX_CLIENT_SECRET` | Registro único do aplicativo Microsoft, com o callback do backend. |
| `TOKEN_ENCRYPTION_KEY` | Chave estável para criptografar os tokens externos PlayStation/Xbox. |
| `PLATFORM_PUBLIC_BASE_URL` | URL pública do gateway; por padrão `http://localhost:8080`. |
| `PLATFORM_FRONTEND_URL` | Retorno para o mesmo frontend em que o usuário entrou; por padrão `http://localhost:5173/#/plataformas`. |

Ao testar o preview na porta 4173, ou outro domínio/porta, ajuste o retorno do backend para essa mesma origem. A sessão da aba não é transferida para outro domínio e o JWT Gamefolio nunca é colocado na URL de autorização.

Após alterar configurações, reinicie os serviços correspondentes. Preserve chaves de criptografia existentes para manter acesso aos vínculos salvos. Veja os detalhes, callbacks e limites reais em [Integrações do backend](../../../TrabalhoFinalBack/docs/INTEGRACOES.md).

## Problemas frequentes

| Sintoma | Como verificar |
| --- | --- |
| `java` ou `JAVA_HOME` não encontrado | Configure o JDK 25 no terminal do backend, como no passo 2. Cada terminal tem seu próprio ambiente. |
| `Unable to find a suitable main class` | Use `mvnw.cmd verify` e `scripts/start-local.ps1`; não execute `spring-boot:run` no agregador da raiz. |
| JAR sem `Main-Class`, ou erro para renomear JAR | Pare a execução antiga, recompile e espere `BUILD SUCCESS` com `spring-boot:repackage`. |
| Execução já registrada ou banco H2 bloqueado | Não inicie outra cópia. Pare pelo script ou pela IDE que iniciou os processos. Preserve a pasta `data`. |
| Porta 5173 ocupada ou outro Vite detectado | Use a instância já aberta ou encerre seu terminal anterior com `Ctrl+C`. |
| Login falha com erro de API | Rode `npm run check:api` e consulte `TrabalhoFinalBack/logs`. O gateway sozinho não substitui os seis serviços. |
| Cadastro duplicado | Use Entrar com o e-mail já cadastrado. O e-mail de contato do perfil não altera o e-mail de acesso. |
| Sessão expirada | Entre novamente. As gravações confirmadas continuam no banco. |
| Ranking sem resultados | Confira nota, status, filtros e preferências. Duração, dificuldade ou progresso desconhecidos podem impedir a participação. |
| Conexão/importação indisponível | O jogador não deve criar API keys. Quem administra o servidor deve conferir a configuração do conector; depois, use Atualizar conexões. |
| Steam recusa consulta | Entre novamente pela Steam e confira a visibilidade dos detalhes de jogos. A configuração da chave do aplicativo é responsabilidade do servidor. |
| Alteração de `.env.local` não funciona | Reinicie o Vite. `API_PROXY_TARGET` deve apontar ao gateway; `VITE_API_URL` é o endereço usado pelo navegador. |

## Build, testes e Docker

Na pasta do frontend:

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

O preview do build abre em **http://localhost:4173** e também usa o proxy para o backend local. Em hospedagem definitiva, encaminhe `/api` ao gateway pelo servidor/reverse proxy ou configure `VITE_API_URL` antes do build, com CORS correspondente no backend.

Para o teste completo com os serviços reais:

```powershell
$env:JAVA_HOME = 'C:\Users\tauru\.jdks\openjdk-25.0.2'
npm.cmd run test:integration
```

É necessário ter os JARs do backend compilados e o Chrome instalado. O teste inicia o frontend e os sete processos em portas separadas, usa bancos em memória e encerra apenas os processos que criou. Os provedores externos Steam, Microsoft e PlayStation são substituídos por fontes de teste; nenhuma conta real é acessada. Os callbacks e a persistência dos microserviços são reais. Logs e capturas ficam em `.tools/system-tests`. O teste não modifica o PostgreSQL nem os arquivos H2 de desenvolvimento.

Se as pastas forem diferentes, defina `BACKEND_DIR`; se necessário, defina `CHROME_PATH`. As portas de teste padrão são 19380–19386 e 19173 e podem ser alteradas por `TEST_API_PORT` e `TEST_FRONT_PORT`.

O backend também oferece `compose.yml` para Docker/PostgreSQL. Siga o README dele para criar `.env` e executar `docker compose up --build -d`. O frontend continua acessando o gateway na porta 8080. Nesse modo, apenas o gateway é publicado; use `npm run check:api -- --gateway-only` e `docker compose ps` para consultar o estado dos containers. Docker/PostgreSQL não foi utilizado na validação desta integração local.
