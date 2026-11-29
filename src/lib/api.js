const gameFields = ['title', 'genres', 'platforms', 'status', 'hours', 'duration', 'rating',
  'difficulty', 'priority', 'backlog', 'favorite', 'description', 'developer', 'color', 'image', 'appId']
const profileFields = ['name', 'email', 'genres', 'platforms', 'maxDuration', 'minRating', 'maxDifficulty']
const pick = (data, fields) => Object.fromEntries(fields.filter(key => data[key] !== undefined).map(key => [key, data[key]]))

export class ApiError extends Error {
  constructor(message, status = 0, fields = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

export function createGamefolioApi(baseUrl = '/api', { onUnauthorized } = {}) {
  let accessToken = null
  const base = baseUrl.replace(/\/+$/, '')

  async function request(path, { method = 'GET', body, signal, publicRequest = false, blob = false } = {}) {
    const multipart = body instanceof FormData
    const token = publicRequest ? null : accessToken
    let response
    try {
      response = await fetch(base + path, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body != null && !multipart ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body == null ? undefined : multipart ? body : JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(70000)]) : AbortSignal.timeout(70000),
      })
    } catch (error) {
      if (signal?.aborted) throw error
      throw new ApiError(error.name === 'TimeoutError'
        ? 'O servidor demorou para responder. Verifique os serviços e tente novamente.'
        : 'Não foi possível acessar a API. Confira se o backend está em execução na porta 8080.')
    }
    if (response.status === 204) return null
    if (response.ok && blob) return response.blob()
    let data = null
    try { data = await response.json() } catch { /* Some authentication/gateway errors have no JSON body. */ }
    if (!response.ok) {
      if (response.status === 401 && token && token === accessToken) {
        accessToken = null
        onUnauthorized?.()
      }
      const defaults = {
        401: publicRequest ? 'E-mail ou senha inválidos.' : 'Sua sessão expirou. Entre novamente.',
        403: 'A API recusou a solicitação. Confira a configuração de acesso e CORS do gateway.',
        409: 'Este registro já existe.',
        413: 'O arquivo deve ter até 5 MB.',
        500: 'O servidor não conseguiu concluir a operação. Confira os serviços do backend e seus logs.',
        501: 'Esta plataforma ainda não tem um conector. Use o cadastro manual ou uma planilha.',
        502: 'Um serviço do backend não respondeu. Confira se os sete processos estão em execução.',
        503: 'O serviço está indisponível. Tente novamente.',
      }
      throw new ApiError(data?.detail || defaults[response.status] || data?.message || 'Não foi possível concluir a operação.', response.status, data?.errors || [])
    }
    return data
  }

  return {
    setAccessToken(value) { accessToken = value },
    logout() { accessToken = null },
    register: values => request('/auth/register', { method: 'POST', body: pick(values, ['name', 'email', 'password']), publicRequest: true }),
    login: values => request('/auth/login', { method: 'POST', body: pick(values, ['email', 'password']), publicRequest: true }),
    profile: options => request('/users/me', options),
    saveProfile: values => request('/users/me', { method: 'PUT', body: pick(values, profileFields) }),
    games: options => request('/library/games', options),
    game: (id, options) => request(`/library/games/${encodeURIComponent(id)}`, options),
    addGame: values => request('/library/games', { method: 'POST', body: pick(values, gameFields) }),
    updateGame: (id, values) => request(`/library/games/${encodeURIComponent(id)}`, { method: 'PATCH', body: pick(values, gameFields) }),
    removeGame: id => request(`/library/games/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    addBacklog: id => request(`/backlog/${encodeURIComponent(id)}`, { method: 'POST' }),
    updateBacklog: (id, values) => request(`/backlog/${encodeURIComponent(id)}`, { method: 'PATCH', body: pick(values, ['status', 'priority']) }),
    removeBacklog: id => request(`/backlog/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    platforms: options => request('/integrations/platforms', options),
    connections: options => request('/integrations', options),
    authorizePlatform: platform => request(`/integrations/${encodeURIComponent(platform)}/authorize`, { method: 'POST' }),
    startPlatformLogin: platform => request(`/integrations/${encodeURIComponent(platform)}/login`, { method: 'POST' }),
    platformLogin: (platform, id, options) => request(`/integrations/${encodeURIComponent(platform)}/login/${encodeURIComponent(id)}`, options),
    cancelPlatformLogin: (platform, id) => request(`/integrations/${encodeURIComponent(platform)}/login/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    syncPlatform: (platform, options = {}) => request(`/integrations/${encodeURIComponent(platform)}/sync`, { ...options, method: 'POST' }),
    unlink: platform => request(`/integrations/${encodeURIComponent(platform)}`, { method: 'DELETE' }),
    importFile: file => {
      const body = new FormData()
      body.append('file', file)
      return request('/imports', { method: 'POST', body })
    },
    importTemplate: () => request('/imports/template', { blob: true }),
    imports: options => request('/imports', options),
    recommendations: async (criteria, options = {}) => {
      const numeric = ['k', 'maxDuration', 'minRating', 'maxDifficulty']
      const body = Object.fromEntries(Object.entries(criteria)
        .filter(([, value]) => value !== '' && value != null)
        .map(([key, value]) => [key, numeric.includes(key) ? Number(value) : value]))
      const ranking = await request('/recommendations', { ...options, method: 'POST', body })
      return { ...ranking, games: ranking.items.map(item => ({ ...item.game, score: item.score, reasons: item.reasons })) }
    },
    achievements: options => request('/achievements', options),
    gameAchievements: (id, options) => request(`/achievements/games/${encodeURIComponent(id)}`, options),
    syncAchievements: id => request(`/achievements/games/${encodeURIComponent(id)}/sync`, { method: 'POST' }),
    syncPendingAchievements: options => request('/achievements/sync', { ...options, method: 'POST' }),
    guides: (id, options) => request(`/guides/games/${encodeURIComponent(id)}`, options),
    addGuide: (id, guide) => request(`/guides/games/${encodeURIComponent(id)}`, { method: 'POST', body: pick(guide, ['title', 'url', 'source']) }),
    removeGuide: id => request(`/guides/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  }
}

export const api = createGamefolioApi(import.meta.env?.VITE_API_URL || '/api', {
  onUnauthorized: () => window.dispatchEvent(new Event('gamefolio:unauthorized')),
})
