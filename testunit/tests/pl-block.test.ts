import { expect, test } from 'vitest'
import { DecodeNamuPath, IsPL2Request } from '@userscript/PL/block.js'

test('decodes namu token paths', () => {
  expect(DecodeNamuPath('C_OeSpNdS4ZsE79cSifrSpdeKrKdvOqbARVF')).toBe('/api/nwac')
  expect(DecodeNamuPath('ppZcm_frm3ON6Mdem5Ndm_9cKrKdvOqFfBHQjb1A')).toBe('/api/ranking')
  expect(DecodeNamuPath('ugin5bet5fqglXKE5ruQ5bGnKrKdvOqMVFignAtd-IB5k1RARXTA_7NIWeWW')).toMatch(/^\/api\/pl2\//)
  expect(DecodeNamuPath('not a token')).toBeNull()
})

test('detects PL2 fetch requests', () => {
  expect(IsPL2Request('/i/ugin5bet5fqglXKE5ruQ5bGnKrKdvOqMVFignAtd-IB5k1RARXTA_7NIWeWW', 'https://namu.wiki/')).toBe(true)
  expect(IsPL2Request('https://namu.wiki/i/ugin5bet5fqglXKE5ruQ5bGnKrKdvOqMVFignAtd-IB5k1RARXTA_7NIWeWW?_=1', 'https://namu.wiki/')).toBe(true)
  expect(IsPL2Request('/api/pl2/anything', 'https://namu.wiki/')).toBe(true)
  expect(IsPL2Request('/i/ppZcm_frm3ON6Mdem5Ndm_9cKrKdvOqFfBHQjb1A', 'https://namu.wiki/')).toBe(false)
  expect(IsPL2Request('/i/C_OeSpNdS4ZsE79cSifrSpdeKrKdvOqbARVF', 'https://namu.wiki/')).toBe(false)
  expect(IsPL2Request('https://example.com/i/ugin5bet5fqglXKE5ruQ5bGnKrKdvOqMVFignAtd-IB5k1RARXTA_7NIWeWW', 'https://namu.wiki/')).toBe(false)
})
