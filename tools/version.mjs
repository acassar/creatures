// Version de l'application PC : celle écrite dans tauri.conf.json. Une version qui
// n'a pas encore de publication est à construire puis publier (MAJ-01).
import { readFileSync } from 'node:fs'

const config = new URL('../src-tauri/tauri.conf.json', import.meta.url)
console.log(JSON.parse(readFileSync(config, 'utf8')).version)
