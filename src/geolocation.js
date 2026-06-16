export class GpsTracker {
  constructor({ onPosition, onError }) {
    this._onPosition = onPosition
    this._onError = onError
    this._watchId = null
  }

  start() {
    if (!navigator.geolocation) {
      this._onError('Geolocation wird von diesem Browser nicht unterstützt.')
      return
    }
    this._watchId = navigator.geolocation.watchPosition(
      (pos) => this._onPosition(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
      (err) => this._onError(err.message),
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    )
  }

  stop() {
    if (this._watchId !== null) {
      navigator.geolocation.clearWatch(this._watchId)
      this._watchId = null
    }
  }
}

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
