/**
 * L'adresse « à ouvrir sur le téléphone » : celle du serveur suivie de `#code=`.
 * `null` si le texte n'en est pas une.
 */
export function splitSyncLink(text: string): { url: string; key: string } | null {
  const [url, fragment] = text.trim().split('#')
  const key = new URLSearchParams(fragment).get('code')
  return url && key ? { url: url.replace(/\/+$/, ''), key } : null
}

/** Un nouveau code de synchro, impossible à deviner. */
export function newSyncKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
