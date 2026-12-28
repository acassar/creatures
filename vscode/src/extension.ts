/**
 * La créature dans une vue de l'explorateur. La vue exécute la même interface que
 * l'application ; l'extension lui fournit l'activité, la sauvegarde, le battement
 * et les réussites (commits, tâches de build ou de test).
 */
import { readFileSync } from 'node:fs'
import * as vscode from 'vscode'

const SAVE = 'save'

export function activate(context: vscode.ExtensionContext) {
  let view: vscode.WebviewView | undefined
  let ready = false
  let lastInput = Date.now()
  const post = (message: unknown) => void view?.webview.postMessage(message)
  const event = (name: string, payload?: unknown) => ready && post({ event: name, payload })
  const touched = () => (lastInput = Date.now())

  function handle(method: string, args: unknown[]): unknown {
    switch (method) {
      case 'version':
        return context.extension.packageJSON.version
      case 'activity': {
        // Fenêtre quittée : on ne sait pas ce qui s'y passe, VS Code se tait.
        const idle = vscode.window.state.focused ? (Date.now() - lastInput) / 1000 : 3600
        return { idleSeconds: Math.floor(idle), category: 'code', music: false, fullscreen: false }
      }
      case 'load':
        return context.globalState.get<string>(SAVE) ?? null
      case 'save':
        return context.globalState.update(SAVE, args[0])
      case 'backup':
        return context.globalState.update(`${SAVE}.${Date.now()}`, context.globalState.get(SAVE))
    }
  }

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'creatures.view',
      {
        resolveWebviewView(resolved) {
          view = resolved
          ready = false
          const root = vscode.Uri.joinPath(context.extensionUri, 'web')
          resolved.webview.options = { enableScripts: true, localResourceRoots: [root] }
          resolved.webview.onDidReceiveMessage(async (m: { id: number; method: string; args: unknown[] }) => {
            ready = true
            post({ id: m.id, result: await handle(m.method, m.args) })
          })
          resolved.onDidDispose(() => (view = undefined))
          resolved.webview.html = html(resolved.webview, root)
        },
      },
      // La créature continue de vivre quand la vue est repliée.
      { webviewOptions: { retainContextWhenHidden: true } },
    ),
    vscode.commands.registerCommand('creatures.settings', () => event('tray', 'settings')),
    vscode.commands.registerCommand('creatures.cheats', () => event('tray', 'cheats')),
    vscode.workspace.onDidChangeTextDocument((e) => e.document.uri.scheme === 'file' && touched()),
    vscode.window.onDidChangeTextEditorSelection(touched),
    vscode.window.onDidChangeActiveTextEditor(touched),
    vscode.window.onDidChangeActiveTerminal(touched),
    vscode.window.onDidChangeWindowState((s) => s.focused && touched()),
    vscode.tasks.onDidEndTaskProcess((e) => {
      const group = e.execution.task.group
      const counts = group === vscode.TaskGroup.Build || group === vscode.TaskGroup.Test
      if (counts && e.exitCode === 0) event('success')
    }),
  )

  const timer = setInterval(() => event('tick'), 1000)
  context.subscriptions.push({ dispose: () => clearInterval(timer) })
  void watchCommits(context, () => event('success'))
}

/** Un commit : la tête avance d'un commit dont le parent était la tête précédente. */
async function watchCommits(context: vscode.ExtensionContext, onCommit: () => void) {
  const git = vscode.extensions.getExtension('vscode.git')
  if (!git) return
  const api = (await git.activate()).getAPI(1)
  const watch = (repository: any) => {
    let head: string | undefined = repository.state.HEAD?.commit
    context.subscriptions.push(
      repository.state.onDidChange(async () => {
        const next: string | undefined = repository.state.HEAD?.commit
        if (!next || next === head) return
        const previous = head
        head = next
        if (!previous) return
        const commit = await repository.getCommit(next)
        // Changer de branche ou tirer celle d'un autre ne compte pas.
        const recent = Date.now() - (commit.commitDate?.getTime() ?? 0) < 60_000
        if (recent && commit.parents[0] === previous) onCommit()
      }),
    )
  }
  api.repositories.forEach(watch)
  context.subscriptions.push(api.onDidOpenRepository(watch))
}

/** La page construite par Vite, avec des adresses que la vue a le droit de lire. */
function html(webview: vscode.Webview, root: vscode.Uri): string {
  const page = readFileSync(vscode.Uri.joinPath(root, 'index.html').fsPath, 'utf8')
  const base = `${webview.asWebviewUri(root)}/`
  const source = webview.cspSource
  const csp = `default-src 'none'; script-src ${source}; style-src ${source} 'unsafe-inline'; img-src ${source} data:; connect-src https: wss:`
  return page
    .replace('<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<base href="${base}">`)
    .replaceAll(' crossorigin', '')
}

export function deactivate() {}
