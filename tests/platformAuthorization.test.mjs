import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { authorizationTarget, rememberPlatformAuthorization, pendingPlatformAuthorization, clearPlatformAuthorization, platformErrorMessage } from '../src/lib/platformAuthorization.js'

const original = globalThis.sessionStorage
afterEach(() => { if (original === undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage = original })
function storage() {
  const values = new Map()
  globalThis.sessionStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
  return values
}
test('autorizações só aceitam destinos HTTP/HTTPS, sem credenciais no endereço', () => {
  assert.match(authorizationTarget('https://steamcommunity.com/openid/login'), /^https:/)
  assert.throws(() => authorizationTarget('javascript:alert(1)'))
  assert.throws(() => authorizationTarget('https://user:password@example.com/'))
  assert.throws(() => authorizationTarget('/destino-relativo'))
})
test('retorno da plataforma é correlacionado à conta Gamefolio e não armazena segredos', () => {
  const values = storage()
  rememberPlatformAuthorization('Steam', 'owner-id', new Date(Date.now() + 600000).toISOString())
  assert.equal(pendingPlatformAuthorization('owner-id').platform, 'Steam')
  const saved = JSON.parse([...values.values()][0])
  assert.deepEqual(Object.keys(saved).sort(), ['expiresAt', 'platform', 'userId'])
})
test('outra conta não reaproveita uma autorização pendente', () => {
  const values = storage()
  rememberPlatformAuthorization('Xbox', 'original-owner', new Date(Date.now() + 600000).toISOString())
  assert.equal(pendingPlatformAuthorization('another-owner'), null)
  assert.equal(values.size, 0)
})
test('autorização expirada não dispara sincronização automática', () => {
  const values = storage()
  values.set('gamefolio:platform-authorization:v1', JSON.stringify({ platform: 'Steam', userId: 'owner', expiresAt: Date.now() - 1 }))
  assert.equal(pendingPlatformAuthorization('owner'), null)
  assert.equal(values.size, 0)
})
test('limpeza e JSON inválido não deixam um fluxo antigo ativo', () => {
  const values = storage()
  values.set('gamefolio:platform-authorization:v1', 'invalid')
  assert.equal(pendingPlatformAuthorization('owner'), null)
  rememberPlatformAuthorization('Steam', 'owner', new Date(Date.now() + 600000).toISOString())
  clearPlatformAuthorization()
  assert.equal(values.size, 0)
})
test('storage indisponível impede redirecionar e perder a sessão do usuário', () => {
  globalThis.sessionStorage = { setItem() { throw new Error('disabled') }, getItem() { return null }, removeItem() {} }
  assert.throws(() => rememberPlatformAuthorization('Steam', 'owner', new Date(Date.now() + 600000).toISOString()), /armazenamento/)
})
test('configurações de servidor não são apresentadas como tarefa do jogador', () => {
  for (const variable of ['STEAM_API_KEY', 'TOKEN_ENCRYPTION_KEY', 'XBOX_CLIENT_ID', 'XBOX_CLIENT_SECRET']) {
    const message = platformErrorMessage(new Error(`Configure ${variable} no servidor`), 'Steam')
    assert.doesNotMatch(message, /API_KEY|ENCRYPTION_KEY|CLIENT_ID|CLIENT_SECRET/)
    assert.match(message, /administração/)
  }
  assert.equal(platformErrorMessage(new Error('Os detalhes dos jogos estão privados.'), 'Steam'), 'Os detalhes dos jogos estão privados.')
})
