/**
 * Fog-of-War overlay using an HTML5 Canvas placed over the Leaflet map.
 * The canvas is filled with a dark color; GPS positions are "erased"
 * by drawing transparent circles with destination-out compositing.
 */
export class FogLayer {
  constructor(map) {
    this._map = map
    this._canvas = document.createElement('canvas')
    this._canvas.id = 'fog-canvas'
    this._ctx = this._canvas.getContext('2d')

    map.getPanes().overlayPane.appendChild(this._canvas)

    map.on('moveend resize', () => this._redraw())
    this._revealedPoints = [] // [{lat, lng, radius}]
    this._resize()
  }

  _resize() {
    const size = this._map.getSize()
    this._canvas.width = size.x
    this._canvas.height = size.y
    this._redraw()
  }

  _redraw() {
    const size = this._map.getSize()
    this._canvas.width = size.x
    this._canvas.height = size.y

    const topLeft = this._map.containerPointToLayerPoint([0, 0])
    this._canvas.style.transform = `translate(${topLeft.x}px, ${topLeft.y}px)`

    const ctx = this._ctx
    ctx.clearRect(0, 0, size.x, size.y)

    // fill with fog
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = 'rgba(20, 20, 50, 0.85)'
    ctx.fillRect(0, 0, size.x, size.y)

    // erase where player has been
    ctx.globalCompositeOperation = 'destination-out'
    for (const { lat, lng, radius } of this._revealedPoints) {
      const point = this._map.latLngToContainerPoint([lat, lng])
      const radiusPx = this._metersToPixels(radius, lat)
      const grad = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radiusPx)
      grad.addColorStop(0, 'rgba(0,0,0,1)')
      grad.addColorStop(0.7, 'rgba(0,0,0,0.9)')
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(point.x, point.y, radiusPx, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.globalCompositeOperation = 'source-over'
  }

  _metersToPixels(meters, lat) {
    const zoom = this._map.getZoom()
    // meters per pixel at given latitude and zoom
    const metersPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom)
    return meters / metersPerPx
  }

  reveal(lat, lng, radiusMeters) {
    this._revealedPoints.push({ lat, lng, radius: radiusMeters })
    this._redraw()
  }

  clear() {
    this._revealedPoints = []
    this._redraw()
  }
}
