/**
 * VS Code ne met pas à jour une extension installée depuis un fichier : elle
 * cherche elle-même la version publiée sur GitHub et l'installe.
 */
import * as vscode from 'vscode'
import { signedBy } from './verify'

const RELEASES = 'https://github.com/acassar/creatures/releases'

function newer(candidate: string, current: string): boolean {
  return candidate.localeCompare(current, undefined, { numeric: true }) > 0
}

const HOUR = 60 * 60_000
/** La dernière version installée, pour toutes les fenêtres. */
const INSTALLED = 'installedVersion'

export function watchUpdates(context: vscode.ExtensionContext) {
  if (context.extensionMode !== vscode.ExtensionMode.Production) return
  // Posée par la CI ; sans elle, rien ne permet de vérifier un téléchargement.
  const publicKey: string | undefined = context.extension.packageJSON.updaterPublicKey
  if (!publicKey) return
  const current: string = context.extension.packageJSON.version
  let checked = 0
  const check = async () => {
    // Plusieurs fenêtres : seule celle qu'on utilise s'en occupe.
    if (!vscode.window.state.focused || Date.now() - checked < HOUR) return
    checked = Date.now()
    try {
      const manifest = await fetch(`${RELEASES}/latest/download/latest.json`)
      if (!manifest.ok) return
      const { version } = (await manifest.json()) as { version: string }
      const stored = context.globalState.get<string>(INSTALLED)
      const installed = stored && newer(stored, current) ? stored : current
      if (!/^\d+\.\d+\.\d+$/.test(version) || !newer(version, installed)) return
      const base = `${RELEASES}/download/v${version}/creature.vsix`
      const [download, signature] = await Promise.all([fetch(base), fetch(`${base}.sig`)])
      if (!download.ok || !signature.ok) return
      const content = new Uint8Array(await download.arrayBuffer())
      if (!signedBy(content, await signature.text(), publicKey)) {
        throw new Error(`Signature refusée pour la version ${version}`)
      }
      await vscode.workspace.fs.createDirectory(context.globalStorageUri)
      const file = vscode.Uri.joinPath(context.globalStorageUri, 'creature.vsix')
      await vscode.workspace.fs.writeFile(file, content)
      await vscode.commands.executeCommand('workbench.extensions.installExtension', file)
      await context.globalState.update(INSTALLED, version)
      const reload = await vscode.window.showInformationMessage(
        `Créature ${version} est installée.`,
        'Recharger',
      )
      if (reload) await vscode.commands.executeCommand('workbench.action.reloadWindow')
    } catch (error) {
      console.error('Créature : mise à jour impossible', error)
    }
  }
  // Un passage fréquent et au retour sur la fenêtre : `check` garde une heure d'écart.
  const timer = setInterval(() => void check(), 5 * 60_000)
  context.subscriptions.push(
    { dispose: () => clearInterval(timer) },
    vscode.window.onDidChangeWindowState(() => void check()),
  )
  void check()
}
