/**
 * Cassaforte del token GitHub: il token si salva solo cifrato con AES-GCM, con una chiave
 * ricavata dalla passphrase dell'utente (PBKDF2-SHA256). In localStorage finiscono solo
 * sale, IV e testo cifrato: senza passphrase lo storage non rivela il token.
 * La passphrase non viene mai salvata; il token decifrato resta solo in memoria.
 */

export const VAULT_KEY = 'bmad-ui.vault'
const ITERATIONS = 600_000

export interface Vault {
  v: 1
  iter: number
  salt: string
  iv: string
  ct: string
}

export class WrongPassphraseError extends Error {
  constructor() {
    super('Passphrase errata')
  }
}

const enc = new TextEncoder()
const dec = new TextDecoder()

function toB64(b: Uint8Array) {
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s)
}

function fromB64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
}

async function deriveKey(passphrase: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptToken(token: string, passphrase: string, iter = ITERATIONS): Promise<Vault> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt, iter)
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(token)))
  return { v: 1, iter, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) }
}

export async function decryptToken(vault: Vault, passphrase: string): Promise<string> {
  const key = await deriveKey(passphrase, fromB64(vault.salt), vault.iter)
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(vault.iv) as BufferSource }, key, fromB64(vault.ct) as BufferSource)
    return dec.decode(pt)
  } catch {
    // AES-GCM autentica il contenuto: con una chiave sbagliata la decifratura fallisce sempre.
    throw new WrongPassphraseError()
  }
}

function isVault(x: unknown): x is Vault {
  const o = x as Vault
  return !!o && o.v === 1 && typeof o.iter === 'number' && [o.salt, o.iv, o.ct].every((s) => typeof s === 'string')
}

export function readVault(): Vault | undefined {
  try {
    const raw = localStorage.getItem(VAULT_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : undefined
    return isVault(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

export function writeVault(v: Vault) {
  localStorage.setItem(VAULT_KEY, JSON.stringify(v))
}

export function clearVault() {
  try {
    localStorage.removeItem(VAULT_KEY)
  } catch {
    /* storage non disponibile */
  }
}
