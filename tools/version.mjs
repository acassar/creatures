// Version d'une exécution de la CI : majeur et mineur du dépôt, puis son numéro.
import { readFileSync } from 'node:fs'

const config = new URL('../src-tauri/tauri.conf.json', import.meta.url)
const [major, minor] = JSON.parse(readFileSync(config, 'utf8')).version.split('.')
console.log(`${major}.${minor}.${process.env.GITHUB_RUN_NUMBER ?? 0}`)
