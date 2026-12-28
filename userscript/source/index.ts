/*!
 * @license MPL-2.0
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Contributors:
 *   - See Git history at https://github.com/FilteringDev/NamuLink for detailed authorship information.
 */

type unsafeWindow = typeof window
// oxlint-disable-next-line namulink/pascal-case
declare const unsafeWindow: unsafeWindow

import { PL2AdvertHook } from './PL/advert.js'
import { PL2BlockHook, HidePL2Skeleton } from './PL/block.js'
import { PL2PlaceholderHook } from './PL/placeholder.js'
import { AttachEventListenerToMethod } from './event-attacher.js'

const Win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window

// BUILD:START

function FindPlaceholderOfPL2AdvertContainer(CurrentParent: HTMLElement, Advert: HTMLElement): boolean {
  const CurrentComputedStyle = Win.getComputedStyle(CurrentParent)
  const MarginTopValue = parseFloat(CurrentComputedStyle.getPropertyValue('margin-top'))
  const MarginBottomValue = parseFloat(CurrentComputedStyle.getPropertyValue('margin-bottom'))
  return (MarginTopValue > 10 || MarginBottomValue > 10) && CurrentParent.innerText.trim() === Advert.innerText.trim()
}

AttachEventListenerToMethod(PL2BlockHook, 'fetch', Win)
AttachEventListenerToMethod(PL2PlaceholderHook, 'fetch', Win)

Win.addEventListener('unhandledrejection', (Event) => {
  const Reason = Event.reason as Record<string, unknown> | null
  if (Reason?.['name'] === 'AbortError' && Reason['message'] === 'Canceled by hook') Event.preventDefault()
})

document.addEventListener('DOMContentLoaded', () => {
  HidePL2Skeleton()
  const PL2Observer = new MutationObserver((Muation) => PL2AdvertHook(Win, FindPlaceholderOfPL2AdvertContainer))
  PL2Observer.observe(document.querySelector('#app') ?? document.documentElement, { childList: true, subtree: true, attributes: true })
})