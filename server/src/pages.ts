/** Les deux petites pages qu'on voit dans le navigateur, au retour de Discord. */
const TEXT = {
  fr: {
    title: 'Ton code',
    enter: 'Tape ce code dans le jeu :',
    warn: "Ne le donne à personne : il ouvre ta partie. Si tu n'as pas demandé cette connexion, ferme cette page.",
    failed: 'La connexion a échoué. Retourne dans le jeu et recommence.',
  },
  en: {
    title: 'Your code',
    enter: 'Type this code in the game:',
    warn: 'Do not give it to anyone: it opens your game. If you did not ask to sign in, close this page.',
    failed: 'Sign-in failed. Go back to the game and try again.',
  },
  de: {
    title: 'Dein Code',
    enter: 'Gib diesen Code im Spiel ein:',
    warn: 'Gib ihn niemandem: Er öffnet dein Spiel. Wenn du dich nicht anmelden wolltest, schließe diese Seite.',
    failed: 'Die Anmeldung ist fehlgeschlagen. Geh zurück ins Spiel und versuche es erneut.',
  },
}

/** `code` absent : la connexion a échoué. Rien venant de la requête n'est recopié. */
export function page(code: string | null, accepted = ''): string {
  const first = accepted.slice(0, 2).toLowerCase()
  const lang = first === 'fr' || first === 'de' ? first : 'en'
  const t = TEXT[lang]
  const body = code
    ? `<p>${t.enter}</p><p class="code">${code}</p><p class="note">${t.warn}</p>`
    : `<p>${t.failed}</p>`
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.title}</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:2rem 1rem;max-width:24rem;margin:auto}.code{font-size:2.5rem;font-weight:700;letter-spacing:.3rem;user-select:all}.note{color:#666;font-size:.9rem}</style><body>${body}</body></html>`
}
