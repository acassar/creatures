import { describe, expect, it } from 'vitest'
import changelog from '../CHANGELOG.md?raw'
import app from '../package.json'
// En texte : l'image du serveur compile les tests sans le dossier src-tauri.
import config from '../src-tauri/tauri.conf.json?raw'

describe('versions', () => {
  it('[MAJ-02] le changelog décrit la version qui est publiée', () => {
    const released = changelog
      .split('\n')
      .find((line) => line.startsWith('## ') && !line.includes('à venir'))
    const desktop = JSON.parse(config) as { version: string }
    const [major, minor] = desktop.version.split('.')
    expect(released?.split(' ')[1]).toBe(`${major}.${minor}`)
    expect(app.version).toBe(desktop.version)
  })
})
