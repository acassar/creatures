/**
 * VS Code ne met pas à jour une extension installée depuis un fichier : elle
 * cherche elle-même la version publiée sur GitHub et l'installe.
 */
import * as vscode from 'vscode'

const RELEASES = 'https://github.com/acassar/creatures/releases'

function newer(candidate: string, current: string): boolean {
  return candidate.localeCompare(current, undefined, { numeric: true }) > 0
}

export function watchUpdates(context: vscode.ExtensionContext) {
  if (context.extensionMode !== vscode.ExtensionMode.Production) return
  let installed: string = context.extension.packageJSON.version
  const check = async () => {
    // Plusieurs fenêtres : seule celle qu'on utilise s'en occupe.
    if (!vscode.window.state.focused) return
    try {
      const manifest = await fetch(`${RELEASES}/latest/download/latest.json`)
      if (!manifest.ok) return
      const { version } = (await manifest.json()) as { version: string }
      if (!/^\d+\.\d+\.\d+$/.test(version) || !newer(version, installed)) return
      const download = await fetch(`${RELEASES}/download/v${version}/creature.vsix`)
      if (!download.ok) return
      await vscode.workspace.fs.createDirectory(context.globalStorageUri)
      const file = vscode.Uri.joinPath(context.globalStorageUri, 'creature.vsix')
      await vscode.workspace.fs.writeFile(file, new Uint8Array(await download.arrayBuffer()))
      await vscode.commands.executeCommand('workbench.extensions.installExtension', file)
      installed = version
      const reload = await vscode.window.showInformationMessage(
        `Créature ${version} est installée.`,
        'Recharger',
      )
      if (reload) await vscode.commands.executeCommand('workbench.action.reloadWindow')
    } catch (error) {
      console.error('Créature : mise à jour impossible', error)
    }
  }
  const timer = setInterval(() => void check(), 60 * 60_000)
  context.subscriptions.push({ dispose: () => clearInterval(timer) })
  void check()
}
