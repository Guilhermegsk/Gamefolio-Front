import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readSession, saveSession, clearSession } from '../src/lib/session.js'

const originalStorage = globalThis.sessionStorage
afterEach(() => {
  if (originalStorage === undefined) delete globalThis.sessionStorage
  else globalThis.sessionStorage = originalStorage
})
function storage() {
  const values = new Map()
  globalThis.sessionStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
  return values
}
test('sessão JWT é restaurada na mesma aba antes de expirar', () => {
  storage()
  const session = saveSession({ id: 'id', name: 'Teste', accessToken: 'jwt', expiresIn: 3600 })
  assert.ok(session.expiresAt > Date.now())
  assert.equal(readSession().accessToken, 'jwt')
})
test('sessão expirada é descartada antes de montar as telas protegidas', () => {
  const values = storage()
  values.set('gamefolio:server-session:v1', JSON.stringify({ id: 'id', accessToken: 'old', expiresAt: Date.now() - 1 }))
  assert.equal(readSession(), null)
  assert.equal(values.size, 0)
})
test('JSON inválido não impede abrir a tela de login', () => {
  const values = storage()
  values.set('gamefolio:server-session:v1', '{invalid')
  assert.equal(readSession(), null)
})
test('sair remove a sessão armazenada', () => {
  storage()
  saveSession({ id: 'id', accessToken: 'jwt', expiresIn: 3600 })
  clearSession()
  assert.equal(readSession(), null)
})
test('armazenamento indisponível permite sessão em memória e saída', () => {
  globalThis.sessionStorage = { getItem() { throw new Error('disabled') }, setItem() { throw new Error('disabled') }, removeItem() { throw new Error('disabled') } }
  assert.equal(readSession(), null)
  assert.equal(saveSession({ id: 'id', accessToken: 'jwt', expiresIn: 3600 }).accessToken, 'jwt')
  assert.doesNotThrow(clearSession)
})
