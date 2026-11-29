import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createServer as createTcpServer } from 'node:net'
import { createWriteStream, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'

export async function startTestSystem() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
  const backend = process.env.BACKEND_DIR || resolve(root, '../../TrabalhoFinalBack')
  const fallbackJdk = join(process.env.USERPROFILE || '', '.jdks/openjdk-25.0.2')
  const jdk = process.env.JAVA_HOME || (existsSync(fallbackJdk) ? fallbackJdk : null)
  const java = jdk ? join(jdk, 'bin', process.platform === 'win32' ? 'java.exe' : 'java') : 'java'
  const port = Number(process.env.TEST_API_PORT || 19380)
  const frontPort = Number(process.env.TEST_FRONT_PORT || 19173)
  const services = ['user-service', 'library-service', 'integration-service', 'recommendation-service', 'achievement-service', 'guide-service', 'api-gateway']
  const ports = services.map((_, index) => index === 6 ? port : port + index + 1)
  const work = join(root, '.tools/system-tests')
  mkdirSync(work, { recursive: true })
  const database = join(work, `db-${Date.now()}`).replaceAll('\\', '/')
  const processes = [], logs = []
  const steam = { unlocked: 1, unavailable: false, callbackUrl: null }
  const providerPage = (title, label, destination) => {
    const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1><p>Provedor externo de teste. Nenhuma conta real é acessada.</p><a href="${escape(destination)}">${label}</a><p><a href="http://127.0.0.1:${frontPort}/#/plataformas">Cancelar autorização</a></p></body></html>`
  }
  const fixture = createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json')
    const url = new URL(request.url, 'http://localhost')
    if (steam.unavailable) { response.statusCode = 503; response.end('{}'); return }
    if (url.pathname === '/login/psn') {
      response.setHeader('Content-Type', 'text/html')
      response.end(`<!doctype html><title>Login de teste</title><script>setTimeout(() => { document.cookie = 'npsso=${'a'.repeat(64)}; path=/' }, 1500)</script>`)
      return
    }
    if (url.pathname === '/openid') {
      if (url.searchParams.get('openid.mode') === 'check_authentication') {
        response.setHeader('Content-Type', 'text/plain')
        response.end(`ns:http://specs.openid.net/auth/2.0\nis_valid:${url.searchParams.get('openid.sig') === 'fixture-valid'}\n`)
        return
      }
      const callback = new URL(url.searchParams.get('openid.return_to'))
      const assertion = {
        'openid.ns': 'http://specs.openid.net/auth/2.0', 'openid.mode': 'id_res',
        'openid.op_endpoint': `http://127.0.0.1:${fixture.address().port}/openid`,
        'openid.claimed_id': 'https://steamcommunity.com/openid/id/76561198000000000',
        'openid.identity': 'https://steamcommunity.com/openid/id/76561198000000000',
        'openid.return_to': callback.href, 'openid.response_nonce': `${new Date().toISOString()}fixture`,
        'openid.assoc_handle': 'fixture', 'openid.signed': 'op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',
        'openid.sig': 'fixture-valid',
      }
      Object.entries(assertion).forEach(([key, value]) => callback.searchParams.set(key, value))
      steam.callbackUrl = callback.href
      response.setHeader('Content-Type', 'text/html; charset=utf-8')
      response.end(providerPage('Login Steam de teste', 'Autorizar Steam', callback.href))
    } else if (url.pathname === '/oauth20_authorize.srf') {
      const callback = new URL(`http://127.0.0.1:${port}/api/integrations/auth/xbox/callback`)
      callback.searchParams.set('state', url.searchParams.get('state'))
      callback.searchParams.set('code', 'fixture-code')
      response.setHeader('Content-Type', 'text/html; charset=utf-8')
      response.end(providerPage('Login Microsoft de teste', 'Autorizar Microsoft', callback.href))
    } else if (url.pathname === '/psn/auth/authorize') {
      response.writeHead(302, { Location: 'com.scee.psxandroid.scecompcall://redirect?code=fixture-psn-code' }); response.end()
    } else if (url.pathname === '/psn/auth/token') response.end(JSON.stringify({ access_token: 'psn-test-access', refresh_token: 'psn-test-refresh', expires_in: 3600 }))
    else if (url.pathname.endsWith('/trophySummary')) response.end(JSON.stringify({ accountId: '1234567890' }))
    else if (url.pathname.endsWith('/trophyTitles')) response.end(JSON.stringify({ trophyTitles: [{ npCommunicationId: 'NPWR_TEST', trophyTitleName: 'Troféus do PlayStation Test Game', npServiceName: 'trophy2', definedTrophies: { bronze: 1 }, earnedTrophies: { bronze: 1 } }] }))
    else if (url.pathname.includes('/api/gamelist/')) response.end(JSON.stringify({ titles: [{ titleId: 'PPSA01234_00', name: 'PlayStation Test Game', playDuration: 'PT2H' }] }))
    else if (url.pathname.includes('/api/catalog/')) response.end(JSON.stringify([{ genres: ['ROLE_PLAYING_GAMES', 'ACTION'], localizedGenres: [] }]))
    else if (url.pathname.endsWith('/appdetails')) response.end(JSON.stringify({ 620: { success: true, data: { genres: [] } } }))
    else if (url.pathname.includes('/api/trophy/') && url.pathname.includes('/users/me/')) response.end(JSON.stringify({ trophies: [{ trophyId: 0, earned: true, earnedDateTime: '2026-01-01T00:00:00Z' }] }))
    else if (url.pathname.includes('/api/trophy/')) response.end(JSON.stringify({ trophies: [{ trophyId: 0, trophyName: 'Primeiro troféu PSN', trophyType: 'bronze' }] }))
    else if (url.pathname.endsWith('/oauth20_token.srf')) response.end(JSON.stringify({ access_token: 'msa-test-token', refresh_token: 'msa-test-refresh', expires_in: 3600 }))
    else if (url.pathname === '/xbox/user') response.end(JSON.stringify({ Token: 'xbl-test-token' }))
    else if (url.pathname === '/xbox/xsts') response.end(JSON.stringify({ Token: 'xsts-test-token', NotAfter: '2099-01-01T00:00:00Z', DisplayClaims: { xui: [{ xid: '1234567890123456', uhs: 'fixture-user-hash' }] } }))
    else if (url.pathname.includes('/titles/titlehistory/')) response.end(JSON.stringify({ titles: [{ titleId: '12345', name: 'Xbox Test Game' }] }))
    else if (url.pathname.includes('/achievements') && !url.pathname.includes('GetPlayerAchievements')) response.end(JSON.stringify({ achievements: [{ id: '1', name: 'Xbox conquista', progressState: 'Achieved', progression: { timeUnlocked: '2026-01-01T00:00:00Z' } }] }))
    else if (request.url.includes('GetOwnedGames')) response.end(JSON.stringify({ response: { game_count: 1, games: [{ appid: 620, name: 'Portal 2', playtime_forever: 600 }] } }))
    else if (request.url.includes('GetSchemaForGame')) response.end(JSON.stringify({ game: { gameName: 'Portal 2', availableGameStats: { achievements: [{ name: 'A1', displayName: 'Primeira conquista' }, { name: 'A2', displayName: 'Segunda conquista' }] } } }))
    else if (request.url.includes('GetPlayerAchievements')) response.end(JSON.stringify({ playerstats: { success: true, achievements: [{ apiname: 'A1', achieved: 1, unlocktime: 1700000000 }, { apiname: 'A2', achieved: steam.unlocked === 2 ? 1 : 0, unlocktime: steam.unlocked === 2 ? 1700000001 : 0 }] } }))
    else { response.statusCode = 404; response.end('{}') }
  })
  let closing = false
  const close = async () => {
    if (closing) return
    closing = true
    process.removeListener('SIGINT', interrupt)
    process.removeListener('SIGTERM', interrupt)
    const exits = processes.map(child => child.exitCode === null ? once(child, 'exit').catch(() => {}) : Promise.resolve())
    processes.forEach(child => { if (child.exitCode === null) child.kill() })
    await Promise.all(exits)
    if (fixture.listening) await new Promise(done => fixture.close(done))
    logs.forEach(stream => stream.end())
    for (const suffix of ['.mv.db', '.trace.db', '.lock.db']) rmSync(database + suffix, { force: true, maxRetries: 5, retryDelay: 200 })
  }
  const interrupt = async () => { await close(); process.exit(130) }
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', interrupt)
  async function free(testPort) {
    const server = createTcpServer()
    await new Promise((done, reject) => { server.once('error', () => reject(new Error(`Porta ${testPort} ocupada. Ajuste TEST_API_PORT/TEST_FRONT_PORT.`))); server.listen(testPort, '127.0.0.1', done) })
    await new Promise(done => server.close(done))
  }
  function launch(name, executable, args, env, cwd) {
    const log = createWriteStream(join(work, `${name}.log`))
    logs.push(log)
    const child = spawn(executable, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.pipe(log); child.stderr.pipe(log)
    child.on('error', error => console.error(`${name}: ${error.message}`))
    processes.push(child)
    return child
  }
  async function ready(child, url, name, health = true) {
    const deadline = Date.now() + 150000
    while (Date.now() < deadline) {
      if (closing) throw new Error('Inicialização cancelada.')
      if (child.exitCode !== null || child.signalCode !== null) throw new Error(`${name} encerrou. Consulte ${work}.`)
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(1500) })
        if (response.ok && (!health || (await response.json()).status === 'UP')) return
      } catch {}
      await new Promise(done => setTimeout(done, 600))
    }
    throw new Error(`${name} não iniciou em 150 segundos. Consulte ${work}.`)
  }
  try {
    await Promise.all([...ports, frontPort].map(free))
    for (const name of services) {
      if (!existsSync(join(backend, name, 'target', `${name}-1.0.0-SNAPSHOT.jar`))) throw new Error(`JAR ausente: ${name}. Execute mvnw.cmd verify no backend.`)
    }
    fixture.listen(0, '127.0.0.1')
    await once(fixture, 'listening')
    const env = {
      ...process.env, SPRING_PROFILES_ACTIVE: 'local',
      JWT_SECRET: 'gamefolio-isolated-browser-test-secret-at-least-32-bytes',
      STEAM_API_KEY: 'local-test-fixture-only', STEAM_BASE_URL: `http://127.0.0.1:${fixture.address().port}`,
      STEAM_OPENID_URL: `http://127.0.0.1:${fixture.address().port}/openid`,
      PLATFORM_PUBLIC_BASE_URL: `http://127.0.0.1:${port}`, PLATFORM_FRONTEND_URL: `http://127.0.0.1:${frontPort}/#/plataformas`,
      TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64'),
      PLATFORM_BROWSER_ARGS: '--headless=new', PSN_COOKIE_DOMAIN: '127.0.0.1',
      PSN_LOGIN_URL: `http://127.0.0.1:${fixture.address().port}/login/psn`,
      PSN_AUTH_URL: `http://127.0.0.1:${fixture.address().port}/psn/auth`, PSN_API_URL: `http://127.0.0.1:${fixture.address().port}`,
      PSN_CATALOG_URL: `http://127.0.0.1:${fixture.address().port}`, STEAM_STORE_URL: `http://127.0.0.1:${fixture.address().port}`, PSN_GRAPHQL_URL: `http://127.0.0.1:${fixture.address().port}/psn/graphql`,
      XBOX_CLIENT_ID: 'fixture-application', XBOX_CLIENT_SECRET: 'fixture-application-secret',
      XBOX_LOGIN_URL: `http://127.0.0.1:${fixture.address().port}`, XBOX_USER_AUTH_URL: `http://127.0.0.1:${fixture.address().port}/xbox/user`,
      XBOX_XSTS_URL: `http://127.0.0.1:${fixture.address().port}/xbox/xsts`, XBOX_API_URL: `http://127.0.0.1:${fixture.address().port}`,
      XBOX_ACHIEVEMENTS_URL: `http://127.0.0.1:${fixture.address().port}`,
      CORS_ORIGINS: `http://127.0.0.1:${frontPort}`, API_PROXY_TARGET: `http://127.0.0.1:${port}`, VITE_API_URL: '/api',
      USER_SERVICE_URL: `http://127.0.0.1:${ports[0]}`, LIBRARY_SERVICE_URL: `http://127.0.0.1:${ports[1]}`,
      INTEGRATION_SERVICE_URL: `http://127.0.0.1:${ports[2]}`, RECOMMENDATION_SERVICE_URL: `http://127.0.0.1:${ports[3]}`,
      ACHIEVEMENT_SERVICE_URL: `http://127.0.0.1:${ports[4]}`, GUIDE_SERVICE_URL: `http://127.0.0.1:${ports[5]}`,
    }
    const start = (name, index) => {
      const args = ['-Xms32m', '-Xmx192m', '-jar', join(backend, name, 'target', `${name}-1.0.0-SNAPSHOT.jar`)]
      if (name !== 'api-gateway') args.push('--spring.datasource.url=jdbc:h2:file:' + database + ';MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;AUTO_SERVER=TRUE')
      const child = launch(name, java, args, { ...env, PORT: String(ports[index]) }, work)
      return ready(child, `http://127.0.0.1:${ports[index]}/actuator/health`, name)
    }
    await start(services[0], 0) // aplica as migrações do banco compartilhado
    const waiting = services.slice(1).map((name, index) => start(name, index + 1))
    const vite = launch('frontend', process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(frontPort), '--strictPort', '--bypass-lock'], env, root)
    waiting.push(ready(vite, `http://127.0.0.1:${frontPort}`, 'Frontend', false))
    await Promise.all(waiting)
    console.log('Prontos: frontend + gateway + seis serviços reais. Bancos em memória; provedores externos Steam, Microsoft e PlayStation usam fixtures.')
    return { root, work, baseUrl: `http://127.0.0.1:${frontPort}`, apiUrl: `http://127.0.0.1:${port}/api`, steam, close }
  } catch (error) { await close(); throw error }
}
