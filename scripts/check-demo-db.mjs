// Trava do reset da demo. Roda antes do npm ci, então usa só a biblioteca padrão do Node.
// O reset apaga e recria dados: recusa qualquer banco cujo nome não termine em "_demo".
// Não imprime a URL, porque ela tem a senha.

function recusar(motivo) {
  console.error(`Recusado: ${motivo}`)
  process.exit(1)
}

const valor = process.env.DEMO_DATABASE_URL
if (!valor) recusar('DEMO_DATABASE_URL não está definida.')

let url
try {
  url = new URL(valor)
} catch {
  recusar('DEMO_DATABASE_URL não é uma URL válida.')
}

if (!['postgresql:', 'postgres:'].includes(url.protocol)) {
  recusar('DEMO_DATABASE_URL precisa usar o protocolo postgresql://.')
}

const banco = url.pathname.replace(/^\//, '')
if (!banco.endsWith('_demo')) {
  recusar(`o banco da demo precisa terminar em "_demo", mas o nome encontrado é "${banco}".`)
}

console.log(`Trava ok: o reset roda no banco "${banco}".`)
