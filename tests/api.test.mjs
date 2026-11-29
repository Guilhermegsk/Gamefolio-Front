import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { ApiError, createGamefolioApi } from '../src/lib/api.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })
function mockJson(body, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

test('cadastro envia apenas nome, email e senha; não envia confirmação ou campos locais', async () => {
  const client = createGamefolioApi('http://gateway/api/')
  client.setAccessToken('old-token')
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'http://gateway/api/auth/register')
    assert.equal(options.method, 'POST')
    assert.deepEqual(JSON.parse(options.body), { name: 'Teste', email: 'teste@example.com', password: 'senha1234' })
    assert.equal(options.headers.Authorization, undefined)
    return mockJson({ id: 'user-id', accessToken: 'server-token' }, 201)
  }
  assert.equal((await client.register({ name: 'Teste', email: 'teste@example.com', password: 'senha1234', confirm: 'senha1234', id: 'local' })).accessToken, 'server-token')
})

test('jogos descartam IDs, progresso e campos derivados que o backend recusa', async () => {
  const client = createGamefolioApi('/api')
  client.setAccessToken('jwt')
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/library/games')
    assert.equal(options.headers.Authorization, 'Bearer jwt')
    assert.deepEqual(JSON.parse(options.body), { title: 'Meu jogo', platforms: ['Manual'], rating: 0 })
    return mockJson({ id: 'server-id' }, 201)
  }
  assert.equal((await client.addGame({ id: 'fake-id', title: 'Meu jogo', platforms: ['Manual'], rating: 0, achievements: 42, totalAchievements: 42, score: 100, source: 'client' })).id, 'server-id')
})

test('perfil envia preferências nulas explicitamente para remover limites', async () => {
  const client = createGamefolioApi('/api')
  globalThis.fetch = async (_, options) => {
    const body = JSON.parse(options.body)
    assert.equal(body.maxDuration, null)
    assert.equal(body.minRating, 0)
    assert.equal(body.loginEmail, undefined)
    return mockJson(body)
  }
  await client.saveProfile({ name: 'Teste', email: 'contato@example.com', genres: [], platforms: [], maxDuration: null, minRating: 0, maxDifficulty: null, loginEmail: 'preservar@example.com' })
})

test('ranking remove seletores vazios, preserva zero e converte números', async () => {
  const client = createGamefolioApi('/api')
  globalThis.fetch = async (_, options) => {
    assert.deepEqual(JSON.parse(options.body), { k: 2, minRating: 0, maxDuration: 10, focus: 'short' })
    return mockJson({ id: 'ranking', status: 'READY', items: [{ position: 1, game: { id: 'game', title: 'A' }, score: 75, reasons: ['Motivo do servidor'] }] }, 201)
  }
  const result = await client.recommendations({ k: '2', genre: '', platform: '', minRating: '0', maxDuration: '10', maxDifficulty: null, focus: 'short' })
  assert.deepEqual(result.games, [{ id: 'game', title: 'A', score: 75, reasons: ['Motivo do servidor'] }])
})

test('upload usa o arquivo original e deixa o navegador definir o boundary multipart', async () => {
  const client = createGamefolioApi('/api')
  client.setAccessToken('jwt')
  const file = new File(['titulo\nJogo\n'], 'biblioteca.csv', { type: 'text/csv' })
  globalThis.fetch = async (_, options) => {
    assert.ok(options.body instanceof FormData)
    assert.equal(options.headers['Content-Type'], undefined)
    assert.equal(options.headers.Authorization, 'Bearer jwt')
    assert.equal(options.body.get('file').name, file.name)
    assert.equal(await options.body.get('file').text(), await file.text())
    return mockJson({ added: 1, rejected: [] }, 201)
  }
  await client.importFile(file)
})

test('remover backlog não usa a rota que apaga o jogo da biblioteca', async () => {
  const client = createGamefolioApi('/api')
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/backlog/game-id')
    assert.equal(options.method, 'DELETE')
    return mockJson(null, 204)
  }
  assert.equal(await client.removeBacklog('game-id'), null)
})

test('Problem Details preserva mensagem, status e erros de campo', async () => {
  const client = createGamefolioApi('/api')
  globalThis.fetch = async () => mockJson({ detail: 'Confira os campos.', errors: [{ field: 'rating', message: 'deve ser menor ou igual a 10' }] }, 400)
  await assert.rejects(client.addGame({}), error => error instanceof ApiError && error.status === 400 && error.message === 'Confira os campos.' && error.fields[0].field === 'rating')
})

test('401 de sessão remove o token e notifica o aplicativo', async () => {
  let called = 0
  const client = createGamefolioApi('/api', { onUnauthorized: () => called++ })
  client.setAccessToken('expired')
  globalThis.fetch = async () => new Response(null, { status: 401 })
  await assert.rejects(client.games(), error => error.status === 401)
  assert.equal(called, 1)
  globalThis.fetch = async (_, options) => { assert.equal(options.headers.Authorization, undefined); return mockJson([]) }
  await client.games()
})

test('401 de login não dispara expiração de sessão', async () => {
  let called = 0
  const client = createGamefolioApi('/api', { onUnauthorized: () => called++ })
  globalThis.fetch = async () => new Response(null, { status: 401 })
  await assert.rejects(client.login({ email: 'a@example.com', password: 'errada' }), error => error.status === 401)
  assert.equal(called, 0)
})

test('falha de transporte não vira lista vazia nem remove a sessão', async () => {
  let called = 0
  const client = createGamefolioApi('/api', { onUnauthorized: () => called++ })
  globalThis.fetch = async () => { throw new TypeError('fetch failed') }
  await assert.rejects(client.games(), error => error.status === 0 && /backend/.test(error.message))
  assert.equal(called, 0)
})

test('modelo CSV é baixado como Blob em vez de interpretado como JSON', async () => {
  const client = createGamefolioApi('/api')
  globalThis.fetch = async () => new Response('titulo;plataforma\nMeu jogo;Manual\n', { headers: { 'Content-Type': 'text/csv' } })
  assert.match(await (await client.importTemplate()).text(), /Meu jogo/)
})

test('login da plataforma pede URL ao backend usando JWT, sem SteamID, senha ou API key', async () => {
  const client = createGamefolioApi('/api')
  client.setAccessToken('gamefolio-jwt')
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/integrations/Steam/authorize')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Authorization, 'Bearer gamefolio-jwt')
    assert.equal(options.body, undefined)
    return mockJson({ authorizationUrl: 'https://steamcommunity.com/openid/login?state=opaque', expiresAt: '2099-01-01T00:00:00Z' })
  }
  assert.match((await client.authorizePlatform('Steam')).authorizationUrl, /^https:/)
})

test('login em janela separada inicia, consulta e cancela sem enviar credenciais da plataforma', async () => {
  const client = createGamefolioApi('/api')
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push(`${options.method} ${url}`)
    assert.equal(options.body, undefined)
    return options.method === 'DELETE' ? mockJson(null, 204) : mockJson({ id: 'login-1', status: 'WAITING' }, options.method === 'POST' ? 202 : 200)
  }
  const login = await client.startPlatformLogin('PlayStation')
  await client.platformLogin('PlayStation', login.id)
  await client.cancelPlatformLogin('PlayStation', login.id)
  assert.deepEqual(calls, ['POST /api/integrations/PlayStation/login', 'GET /api/integrations/PlayStation/login/login-1', 'DELETE /api/integrations/PlayStation/login/login-1'])
})
test('sincronização usa a plataforma autorizada em vez de ficar fixa na Steam', async () => {
  const client = createGamefolioApi('/api')
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/integrations/Xbox/sync')
    assert.equal(options.method, 'POST')
    assert.equal(options.body, undefined)
    return mockJson({ added: 1, updated: 0 })
  }
  assert.equal((await client.syncPlatform('Xbox')).added, 1)
})
