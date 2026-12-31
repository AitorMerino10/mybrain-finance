import type { CanvasMarker } from './MapCanvas'
import { BODY } from './ui'

export function markerElement(marker: CanvasMarker): HTMLElement {
  const el = document.createElement('div')
  el.title = marker.title
  if (marker.count != null) {
    const size = Math.round(32 + 9 * Math.sqrt(marker.count))
    el.textContent = String(marker.count)
    el.style.cssText = `width:${size}px;height:${size}px;box-sizing:border-box;border-radius:50%;display:flex;align-items:center;justify-content:center;font:600 16px ${BODY};cursor:pointer;border:2.5px solid ${
      marker.active ? '#5C6630' : '#FBF6EA'
    };background:${marker.active ? '#FBF6EA' : '#5A1620'};color:${marker.active ? '#3E4520' : '#FBF6EA'};box-shadow:0 2px 8px rgba(43,10,14,.35)`
    return el
  }
  el.style.cssText = 'position:relative;width:32px;height:39px;cursor:pointer'
  const pin = document.createElement('div')
  pin.style.cssText = 'position:absolute;top:0;left:0;width:32px;height:32px;box-sizing:border-box;background:#5A1620;border:2.5px solid #FBF6EA;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 3px 8px rgba(43,10,14,.35)'
  const dot = document.createElement('div')
  dot.style.cssText = 'position:absolute;top:11px;left:11px;width:10px;height:10px;border-radius:50%;background:#FBF6EA'
  el.append(pin, dot)
  return el
}
