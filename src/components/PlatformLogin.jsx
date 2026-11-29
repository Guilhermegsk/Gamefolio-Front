import { useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import { LoadingState } from './AsyncState'
import { api } from '../lib/api'
import { platformErrorMessage } from '../lib/platformAuthorization'

const active = ['WAITING', 'CONNECTING']
const pause = (time, signal) => new Promise(done => {
  const timer = setTimeout(done, time)
  signal.addEventListener('abort', () => { clearTimeout(timer); done() }, { once: true })
})

export default function PlatformLogin({ platform, onConnected, onClose }) {
  const [status, setStatus] = useState('WAITING')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const connected = useRef(onConnected)
  useEffect(() => { connected.current = onConnected }, [onConnected])

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    let login = null
    // Deferred so React's development double mount does not open two windows.
    const timer = setTimeout(async () => {
      setStatus('WAITING'); setError('')
      let failures = 0
      try {
        login = await api.startPlatformLogin(platform)
        if (signal.aborted) { await api.cancelPlatformLogin(platform, login.id).catch(() => {}); return }
        while (active.includes(login.status)) {
          setStatus(login.status)
          await pause(1500, signal)
          if (signal.aborted) return
          try { login = await api.platformLogin(platform, login.id, { signal }); failures = 0 }
          catch (failure) { if (signal.aborted || ++failures >= 3 || failure.status === 401 || failure.status === 404) throw failure }
        }
        if (login.status !== 'CONNECTED') throw new Error(login.message || 'O login não foi concluído.')
        if (!signal.aborted) connected.current()
      } catch (failure) {
        if (!signal.aborted) { setStatus('FAILED'); setError(platformErrorMessage(failure, platform)) }
      }
    }, 0)
    return () => {
      clearTimeout(timer); controller.abort()
      if (login && active.includes(login.status)) api.cancelPlatformLogin(platform, login.id).catch(() => {})
    }
  }, [platform, attempt])

  return <Modal title={`Entrar com ${platform}`} onClose={onClose}>
    {active.includes(status) ? <>
      <LoadingState message={status === 'CONNECTING' ? 'Login concluído. Conectando sua conta…' : 'Aguardando seu login na janela que foi aberta…'} />
      <ol className="connection-steps"><li>Uma janela separada do navegador foi aberta no site oficial da {platform}.</li><li>Confira o endereço e entre com a sua conta, incluindo a verificação em duas etapas.</li><li>A janela fecha sozinha e seus jogos são importados automaticamente.</li></ol>
      <p className="field-help">O Gamefolio não recebe sua senha. Ele utiliza apenas a sessão criada nessa janela, que fica criptografada no servidor até você desconectar a conta.</p>
    </> : <p className="form-error" role="alert">{error}</p>}
    <div className="modal-footer"><button className="button button-secondary" type="button" onClick={onClose}>{active.includes(status) ? 'Cancelar' : 'Fechar'}</button>{!active.includes(status) && <button className="button button-primary" type="button" onClick={() => { setStatus('WAITING'); setAttempt(value => value + 1) }}>Tentar novamente</button>}</div>
  </Modal>
}
