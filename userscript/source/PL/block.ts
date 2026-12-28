import { type MethodCallDetailOf } from '@userscript/event-attacher.js'

const NamuBase64Alphabet = 'LoCpFhMUgtDnQXE6kBz_y-7Hb8SmIjaJO2l30WixfPKV9Auv1Rq4ZY5wdseTNrGc'
const NamuTokenKey = [
  0xa2, 0x93, 0x1e, 0xea, 0xe1, 0x8b, 0xf7, 0xf4,
  0x3e, 0x87, 0xf6, 0x15, 0xb9, 0xa8, 0xa3, 0xa9,
  0x0a, 0xa8, 0x93, 0xa9, 0xd1, 0x83, 0x62, 0xa9,
  0x99, 0x23, 0x4e, 0x7b, 0x67, 0x29, 0x16, 0x47
]
const NamuTokenHeaderLength = 18
const PL2PathPrefix = '/api/pl2/'

function DecodeNamuBase64(Encoded: string): Uint8Array | null {
  const Output: number[] = []
  let Value = 0
  let Bits = 0

  for (const Character of Encoded) {
    if (Character === '=') continue
    const Index = NamuBase64Alphabet.indexOf(Character)
    if (Index === -1) return null
    Value = (Value << 6) | Index
    Bits += 6
    if (Bits >= 8) {
      Bits -= 8
      Output.push((Value >> Bits) & 0xff)
      Value &= (1 << Bits) - 1
    }
  }

  return Uint8Array.from(Output)
}

function DecryptNamuToken(Bytes: Uint8Array): Uint8Array {
  const State = Uint8Array.from({ length: 256 }, (_, Index) => Index)
  let J = 0

  for (let Index = 0; Index < 256; Index++) {
    J = (J + State[Index] + NamuTokenKey[Index % NamuTokenKey.length]) & 0xff
    const Swap = State[Index]
    State[Index] = State[J]
    State[J] = Swap
  }

  const Plain = Bytes.slice(NamuTokenHeaderLength)
  let I = 0
  J = 0

  for (let Index = 0; Index < Plain.length; Index++) {
    I = (I + 1) & 0xff
    J = (J + State[I]) & 0xff
    const Swap = State[I]
    State[I] = State[J]
    State[J] = Swap
    Plain[Index] ^= State[(State[I] + State[J]) & 0xff]
  }

  return Plain
}

export function DecodeNamuPath(Token: string): string | null {
  const Bytes = DecodeNamuBase64(Token)
  if (Bytes === null || Bytes.length < NamuTokenHeaderLength) return null

  const Plain = DecryptNamuToken(Bytes)
  let EncodedPath = ''
  for (const Byte of Plain) EncodedPath += String.fromCharCode(Byte)

  try {
    return decodeURIComponent(EncodedPath)
  } catch {
    return null
  }
}

function GetRequestURL(Input: RequestInfo | URL): string {
  if (typeof Input === 'string') return Input
  if ('url' in Input) return Input.url
  return Input.href
}

export function IsPL2Request(URLText: string, BaseURL: string): boolean {
  let ParsedURL: URL
  try {
    ParsedURL = new URL(URLText, BaseURL)
  } catch {
    return false
  }

  if (ParsedURL.hostname !== 'namu.wiki' && !ParsedURL.hostname.endsWith('.namu.wiki')) return false
  if (ParsedURL.pathname.startsWith(PL2PathPrefix)) return true
  if (!ParsedURL.pathname.startsWith('/i/')) return false

  const Token = ParsedURL.pathname.slice('/i/'.length)
  const DecodedPath = DecodeNamuPath(Token)
  return DecodedPath !== null && DecodedPath.startsWith(PL2PathPrefix)
}

export function PL2BlockHook(Eve: CustomEvent<MethodCallDetailOf<typeof window, 'fetch'>>, GlobalScope: typeof window = window): void {
  const Input = Eve.detail.Args[0]
  if (Input === undefined) return
  if (IsPL2Request(GetRequestURL(Input), GlobalScope.location.href)) Eve.preventDefault()
}

export function HidePL2Skeleton(): void {
  const Style = document.createElement('style')
  Style.textContent = [
    'table.iRcld58c, div:has(> table.iRcld58c) { display: none !important; }',
    '.zq7kre4P { min-height: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }',
    '.YUl6JAHD { height: auto !important; margin-top: 0 !important; margin-bottom: 0 !important; }',
    '.EfL2S43B:empty { min-height: 0 !important; margin-bottom: 0 !important; }',
    '.qURIaMjf.cyPpkMei:has(#_gad_sidebar:empty) { height: auto !important; }'
  ].join('\n')
  document.head.appendChild(Style)
}
