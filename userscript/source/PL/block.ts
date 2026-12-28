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
const PL2SkeletonAttribute = 'data-namulink-pl2-skeleton'
const CollapseStyleProperties = [
  ['height', 'auto'],
  ['min-height', '0'],
  ['padding-top', '0'],
  ['padding-bottom', '0'],
  ['margin-top', '0'],
  ['margin-bottom', '0']
] as const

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

function HasVisibleContent(Element: HTMLElement): boolean {
  if (Element.innerText.trim() !== '') return true
  return Element.querySelector('img, iframe, video, canvas, svg') !== null
}

function SetCollapsedStyle(Element: HTMLElement): void {
  for (const [Property, Value] of CollapseStyleProperties) {
    if (Element.style.getPropertyValue(Property) === Value) continue
    Element.style.setProperty(Property, Value, 'important')
  }
}

function ZeroReservedSpace(Element: HTMLElement): void {
  const Style = getComputedStyle(Element)
  if (parseFloat(Style.minHeight) <= 0) return
  if (Element.style.getPropertyValue('min-height') !== '0') {
    Element.style.setProperty('min-height', '0', 'important')
  }
  if (parseFloat(Style.paddingTop) > 0 && Element.style.getPropertyValue('padding-top') !== '0') {
    Element.style.setProperty('padding-top', '0', 'important')
  }
  if (parseFloat(Style.paddingBottom) > 0 && Element.style.getPropertyValue('padding-bottom') !== '0') {
    Element.style.setProperty('padding-bottom', '0', 'important')
  }
}

function CollapseEmptyAncestors(Start: HTMLElement, ZeroOnFirstNonEmpty: boolean): void {
  let Current: HTMLElement | null = Start
  while (Current !== null && Current.tagName !== 'ARTICLE') {
    if (HasVisibleContent(Current)) {
      if (ZeroOnFirstNonEmpty) ZeroReservedSpace(Current)
      break
    }
    SetCollapsedStyle(Current)
    Current = Current.parentElement
  }
}

function MarkPL2Skeletons(Root: ParentNode): void {
  for (const Table of Root.querySelectorAll('article table')) {
    if (!(Table instanceof HTMLTableElement)) continue
    if (Table.hasAttribute(PL2SkeletonAttribute)) continue
    if (Table.textContent.trim() !== '') continue
    if (Table.querySelector('img, iframe, video, canvas, svg, a') !== null) continue
    if (Table.querySelector('span') === null) continue
    if (Table.querySelector('table') === null) continue
    if (Table.parentElement?.closest('table') !== null) continue

    Table.setAttribute(PL2SkeletonAttribute, '')
    CollapseEmptyAncestors(Table.parentElement ?? Table, true)
  }
}

function CollapseEmptyAdSlots(Root: ParentNode): void {
  for (const Slot of Root.querySelectorAll('[id^="_gad_"]')) {
    if (!(Slot instanceof HTMLElement)) continue
    if (HasVisibleContent(Slot)) continue
    CollapseEmptyAncestors(Slot, false)
  }

  for (const Article of Root.querySelectorAll('article')) {
    for (const Child of Article.querySelectorAll(':scope > div')) {
      if (!(Child instanceof HTMLElement)) continue
      if (HasVisibleContent(Child)) continue
      SetCollapsedStyle(Child)
    }
  }
}

export function CollapseAdWhitespace(): void {
  MarkPL2Skeletons(document)
  CollapseEmptyAdSlots(document)
}

export function HidePL2Skeleton(): void {
  const Style = document.createElement('style')
  Style.textContent = `[${PL2SkeletonAttribute}] { display: none !important; }`
  document.head.appendChild(Style)

  let Scheduled = false
  const Run = (): void => {
    Scheduled = false
    CollapseAdWhitespace()
  }
  const Schedule = (): void => {
    if (Scheduled) return
    Scheduled = true
    requestAnimationFrame(Run)
  }

  Run()
  new MutationObserver(Schedule).observe(document.documentElement, { childList: true, subtree: true })
}
