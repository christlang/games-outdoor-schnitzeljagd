const BUFFER = 512 // Pixel-Puffer über den Viewport hinaus (jede Seite)

export class FogLayer {
  constructor(map) {
    this._map = map
    this._canvas = document.createElement('canvas')
    this._canvas.id = 'fog-canvas'
    this._ctx = this._canvas.getContext('2d')

    map.createPane('fog').appendChild(this._canvas)

    map.on('move zoom resize', () => this._redraw())
    this._revealedPoints = []
    this._storageKey = null
    this._redraw()
  }

  load(storageKey) {
    this._storageKey = storageKey
    const raw = localStorage.getItem(storageKey)
    this._revealedPoints = raw ? JSON.parse(raw) : []
    this._redraw()
  }

  _redraw() {
    const size = this._map.getSize()
    const w = size.x + BUFFER * 2
    const h = size.y + BUFFER * 2

    this._canvas.width = w
    this._canvas.height = h
    const origin = this._map.containerPointToLayerPoint([0, 0])
    this._canvas.style.left = `${origin.x - BUFFER}px`
    this._canvas.style.top = `${origin.y - BUFFER}px`

    const ctx = this._ctx
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)

    ctx.globalCompositeOperation = 'destination-out'
    for (const { lat, lng, radius } of this._revealedPoints) {
      const p = this._map.latLngToContainerPoint([lat, lng])
      const cx = p.x + BUFFER
      const cy = p.y + BUFFER
      const r = this._metersToPixels(radius, lat)
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      grad.addColorStop(0, 'rgba(0,0,0,1)')
      grad.addColorStop(0.7, 'rgba(0,0,0,0.9)')
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.globalCompositeOperation = 'source-over'
  }

  _metersToPixels(meters, lat) {
    const zoom = this._map.getZoom()
    const metersPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom)
    return meters / metersPerPx
  }

  reveal(lat, lng, radiusMeters) {
    this._revealedPoints.push({ lat, lng, radius: radiusMeters })
    if (this._storageKey) {
      localStorage.setItem(this._storageKey, JSON.stringify(this._revealedPoints))
    }
    this._redraw()
  }

  clear() {
    if (this._storageKey) {
      localStorage.removeItem(this._storageKey)
    }
    this._revealedPoints = []
    this._redraw()
  }
}
