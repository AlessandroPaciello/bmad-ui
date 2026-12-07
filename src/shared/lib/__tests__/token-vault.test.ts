import { describe, expect, it } from 'vitest'
import { decryptToken, encryptToken, WrongPassphraseError } from '../token-vault'

// Poche iterazioni per tenere veloci i test; in produzione si usa il default.
const ITER = 1000

describe('tokenVault', () => {
  it('cifra e decifra il token con la passphrase giusta', async () => {
    const v = await encryptToken('github_pat_abc123', 'correct horse', ITER)
    expect(await decryptToken(v, 'correct horse')).toBe('github_pat_abc123')
  })

  it('non contiene il token in chiaro', async () => {
    const v = await encryptToken('github_pat_abc123', 'correct horse', ITER)
    expect(JSON.stringify(v)).not.toContain('github_pat_abc123')
  })

  it('rifiuta una passphrase errata', async () => {
    const v = await encryptToken('github_pat_abc123', 'correct horse', ITER)
    await expect(decryptToken(v, 'wrong')).rejects.toBeInstanceOf(WrongPassphraseError)
  })

  it('usa sale e IV diversi a ogni salvataggio', async () => {
    const a = await encryptToken('t', 'p', ITER)
    const b = await encryptToken('t', 'p', ITER)
    expect(a.salt).not.toBe(b.salt)
    expect(a.iv).not.toBe(b.iv)
    expect(a.ct).not.toBe(b.ct)
  })
})
