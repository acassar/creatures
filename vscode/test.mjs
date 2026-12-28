// Signe un fichier avec le CLI Tauri et une clé jetable, puis le vérifie avec le
// code de l'extension. Se lance après `npm run build`.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import verify from './dist/verify.js'

const cli = fileURLToPath(new URL('../node_modules/@tauri-apps/cli/tauri.js', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'signature-'))
const key = join(dir, 'essai.key')
const file = join(dir, 'fichier')
const env = { ...process.env, TAURI_SIGNING_PRIVATE_KEY: '' }
delete env.TAURI_SIGNING_PRIVATE_KEY
const tauri = (...args) => execFileSync(process.execPath, [cli, 'signer', ...args], { env, stdio: 'pipe' })

writeFileSync(file, 'contenu')
tauri('generate', '--ci', '-p', 'essai', '-w', key)
tauri('sign', '-f', key, '-p', 'essai', file)
const publicKey = readFileSync(`${key}.pub`, 'utf8')
const signature = readFileSync(`${file}.sig`, 'utf8')

assert.equal(verify.signedBy(readFileSync(file), signature, publicKey), true)
assert.equal(verify.signedBy(Buffer.from('contenu modifié'), signature, publicKey), false)
assert.equal(verify.signedBy(readFileSync(file), signature, ''), false)
console.log('signature vérifiée')
