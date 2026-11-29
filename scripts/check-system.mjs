const gateway = (process.env.API_URL || 'http://localhost:8080').replace(/\/$/, '')
const directServices = ['Usuários', 'Biblioteca', 'Integração', 'Recomendações', 'Conquistas', 'Guias']
let failed = false
const checks = [{ name: 'Gateway', url: `${gateway}/actuator/health`, required: true }]
if (!process.env.API_URL && !process.argv.includes('--gateway-only')) {
  directServices.forEach((name, index) => checks.push({ name, url: `http://localhost:${8081 + index}/actuator/health`, required: true }))
}
for (const check of checks) {
  try {
    const response = await fetch(check.url, { signal: AbortSignal.timeout(4000) })
    const body = await response.json()
    if (!response.ok || body.status !== 'UP') throw new Error(`HTTP ${response.status}, estado ${body.status}`)
    console.log(`OK  ${check.name}: ${check.url}`)
  } catch (error) {
    console.log(`ERRO  ${check.name}: ${check.url} (${error.cause?.code || error.message})`)
    if (check.required) failed = true
  }
}
if (failed) {
  console.log('\nInicie os sete serviços conforme docs/COMO_EXECUTAR.md. Verifique as portas e os logs do backend.')
  process.exitCode = 1
} else {
  console.log('\nVerificações concluídas. Execute npm run dev e abra http://localhost:5173.')
  if (checks.length === 1) console.log('A saúde do gateway não garante que todos os serviços de domínio estejam disponíveis.')
}
