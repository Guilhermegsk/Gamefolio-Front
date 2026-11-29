const key = 'gamefolio:platform-authorization:v1'
const redirectPlatforms = ['Steam', 'Xbox']

export function authorizationTarget(value) {
  let url
  try { url = new URL(value) } catch { throw new Error('A plataforma não retornou um endereço de autorização válido.') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('A plataforma não retornou um endereço de autorização válido.')
  }
  return url.href
}

export function rememberPlatformAuthorization(platform, userId, expiresAt) {
  if (!redirectPlatforms.includes(platform) || !userId) throw new Error('Plataforma de autorização inválida.')
  const expiry = Math.min(Date.parse(expiresAt), Date.now() + 10 * 60 * 1000)
  if (!Number.isFinite(expiry) || expiry <= Date.now()) throw new Error('A autorização expirou. Tente conectar novamente.')
  const pending = { platform, userId, expiresAt: expiry }
  try {
    sessionStorage.setItem(key, JSON.stringify(pending))
    if (!sessionStorage.getItem(key)) throw new Error('Unavailable storage')
  } catch { throw new Error('Permita o armazenamento nesta aba para manter seu acesso ao voltar da plataforma.') }
  return pending
}

export function clearPlatformAuthorization() {
  try { sessionStorage.removeItem(key) } catch { /* No persisted authorization to clear. */ }
}

export function pendingPlatformAuthorization(userId) {
  try {
    const pending = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (pending && pending.userId === userId && redirectPlatforms.includes(pending.platform) && pending.expiresAt > Date.now()) return pending
    clearPlatformAuthorization()
  } catch { clearPlatformAuthorization() }
  return null
}

export function platformErrorMessage(error, platform) {
  const message = error?.message || 'Não foi possível concluir a conexão. Tente novamente.'
  if (/STEAM_API_KEY|TOKEN_ENCRYPTION_KEY|XBOX_CLIENT_ID|XBOX_CLIENT_SECRET|chave.*servidor|configur.*servidor|proteção.*tokens|administrador.*configur/i.test(message)) {
    return `A integração com ${platform} está indisponível no momento. A configuração do serviço é responsabilidade da administração do Gamefolio.`
  }
  return message
}
