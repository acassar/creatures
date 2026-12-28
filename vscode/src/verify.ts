/**
 * Vérifie une signature du CLI Tauri (format minisign) avec la clé publique de
 * l'application : la même clé protège le bureau et l'extension.
 */
import { blake2b } from '@noble/hashes/blake2b'
import { createPublicKey, verify } from 'node:crypto'

/** La deuxième ligne d'un fichier minisign, lui-même encodé en base64. */
function payload(encoded: string): Buffer {
  const line = Buffer.from(encoded.trim(), 'base64').toString('utf8').split('\n')[1]
  return Buffer.from(line ?? '', 'base64')
}

export function signedBy(file: Uint8Array, signature: string, publicKey: string): boolean {
  // Deux octets d'algorithme, huit d'identifiant de clé, puis la valeur.
  const key = payload(publicKey)
  const signed = payload(signature)
  if (key.length !== 42 || signed.length !== 74) return false
  if (signed.toString('latin1', 0, 2) !== 'ED') return false
  if (!key.subarray(2, 10).equals(signed.subarray(2, 10))) return false
  const spki = Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), key.subarray(10)])
  return verify(
    null,
    blake2b(file, { dkLen: 64 }),
    createPublicKey({ key: spki, format: 'der', type: 'spki' }),
    signed.subarray(10),
  )
}
