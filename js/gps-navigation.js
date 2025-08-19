// ===========================================
// GPS TRACKING AND NAVIGATION FUNCTIONS
// ===========================================

/**
 * Initializes user location and sets up the system
 */
async function initializeLocation () {
  try {
    const position = await getCurrentPosition()
    homeCoordinates.lat = position.coords.latitude
    homeCoordinates.lng = position.coords.longitude
    currentLocation = {
      lat: homeCoordinates.lat,
      lng: homeCoordinates.lng
    }
    await fetchStreetNetwork()
    initializeLeafletMap()
    startGPSTracking()
    updateAppState('ready')
    console.log('Ubicación inicializada:', homeCoordinates)
  } catch (error) {
    console.warn(
      'No se pudo obtener la ubicación, usando coordenadas por defecto'
    )
    await fetchStreetNetwork()
    initializeLeafletMap()
    updateAppState('ready')
  }
}

/**
 * Gets current position using GPS
 * @returns {Promise} Promise that resolves with position
 */
function getCurrentPosition () {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('La geolocalización no está soportada'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      position => resolve(position),
      error => reject(error),
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      }
    )
  })
}

/**
 * Starts GPS tracking for the journey
 */
function startGPSTracking () {
  if (!navigator.geolocation) {
    updateGPSStatus('GPS no soportado')
    return
  }

  gpsWatchId = navigator.geolocation.watchPosition(
    position => {
      const newLocation = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        timestamp: Date.now(),
        accuracy: position.coords.accuracy
      }

      updateCurrentLocation(newLocation)
      updateGPSStatus(
        `GPS: ±${Math.round(position.coords.accuracy)}m precisión`
      )
    },
    error => {
      console.error('Error GPS:', error)
      updateGPSStatus('Error GPS: ' + error.message)
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 5000
    }
  )
}

/**
 * Updates current location and handles proximity detection
 * @param {Object} newLocation - New GPS location
 */
function updateCurrentLocation (newLocation) {
  // Only record points when in walking state and every 2 seconds
  const currentTime = Date.now()
  const shouldRecordPoint =
    appState === 'walking' &&
    currentTime - lastRecordedPointTime >= pointRecordingInterval

  if (currentLocation && shouldRecordPoint) {
    // Add to user's walking path
    userPath.push(currentLocation)
    lastRecordedPointTime = currentTime

    // Update total distance walked
    if (userPath.length > 1) {
      const lastPoint = userPath[userPath.length - 2]
      const segmentDistance = getDistance(
        lastPoint.lat,
        lastPoint.lng,
        newLocation.lat,
        newLocation.lng
      )
      const totalDistance = userPath.reduce((sum, point, i) => {
        if (i === 0) return 0
        return (
          sum +
          getDistance(
            userPath[i - 1].lat,
            userPath[i - 1].lng,
            point.lat,
            point.lng
          )
        )
      }, 0)
      document.getElementById('totalWalked').textContent =
        Math.round(totalDistance)
    }
  }

  currentLocation = newLocation
  updateLocationDisplay()

  // Check if near target
  if (targetLocation && appState === 'walking') {
    const distanceToTarget = getDistance(
      currentLocation.lat,
      currentLocation.lng,
      targetLocation.lat,
      targetLocation.lng
    )

    if (distanceToTarget <= proximityThreshold) {
      // Stop simulation if it was running
      if (simulationMode) {
        stopSimulationWalk()
      }
      updateAppState('nearTarget')
    }
  }

  // Update map
  updateLeafletMap()
}

/**
 * Updates the location display in the UI
 */
function updateLocationDisplay () {
  if (currentLocation) {
    const locationText = `${currentLocation.lat.toFixed(
      6
    )}, ${currentLocation.lng.toFixed(6)}`
    const simText = currentLocation.simulated ? ' (simulado)' : ''
    document.getElementById('currentGPS').textContent = locationText + simText
  }

  if (targetLocation) {
    document.getElementById(
      'targetGPS'
    ).textContent = `${targetLocation.lat.toFixed(
      6
    )}, ${targetLocation.lng.toFixed(6)}`

    const distance = getDistance(
      currentLocation.lat,
      currentLocation.lng,
      targetLocation.lat,
      targetLocation.lng
    )

    document.getElementById('distanceToTarget').textContent = `${Math.round(
      distance
    )}m`

    // Update mobile UI
    const mobileDistanceEl = document.getElementById('targetDistanceMobile')
    if (mobileDistanceEl) {
      document.getElementById('targetDistanceMobile').textContent =
        Math.round(distance)
      document.getElementById('distanceToTargetMobile').style.display = 'block'
    }
  }
}

/**
 * Updates GPS status in the UI
 * @param {string} status - Status message
 */
function updateGPSStatus (status) {
  document.getElementById('gpsStatus').textContent = status
  const mobileGpsEl = document.getElementById('mobileGpsStatus')
  if (mobileGpsEl) {
    mobileGpsEl.textContent = status
  }
}

/**
 * Calculates distance between two GPS coordinates in meters
 * @param {number} lat1 - First latitude
 * @param {number} lng1 - First longitude
 * @param {number} lat2 - Second latitude
 * @param {number} lng2 - Second longitude
 * @returns {number} Distance in meters
 */
function getDistance (lat1, lng1, lat2, lng2) {
  const R = 6371e3 // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180
  const φ2 = (lat2 * Math.PI) / 180
  const Δφ = ((lat2 - lat1) * Math.PI) / 180
  const Δλ = ((lng2 - lng1) * Math.PI) / 180

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}

/**
 * Moves a location by a given distance and bearing
 * @param {number} lat - Starting latitude
 * @param {number} lng - Starting longitude
 * @param {number} bearing - Bearing in radians
 * @param {number} distance - Distance in meters
 * @returns {Object} New location
 */
function moveLocation (lat, lng, bearing, distance) {
  const R = 6371e3 // Earth's radius in meters
  const δ = distance / R // angular distance in radians
  const φ1 = (lat * Math.PI) / 180
  const λ1 = (lng * Math.PI) / 180

  const φ2 = Math.asin(
    Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(bearing)
  )

  const λ2 =
    λ1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(δ) * Math.cos(φ1),
      Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2)
    )

  return {
    lat: (φ2 * 180) / Math.PI,
    lng: (λ2 * 180) / Math.PI
  }
}

/**
 * Main user flow function for handling recording
 */
function handleRecordingFlow () {
  switch (appState) {
    case 'ready':
    case 'nearTarget':
      startAudioRecording()
      break
    case 'recording':
      // Cancel recording if needed
      break
    case 'walking':
      // Mostrar estado actual
      alert(
        `¡Sigue caminando! ${Math.round(
          getDistance(
            currentLocation.lat,
            currentLocation.lng,
            targetLocation.lat,
            targetLocation.lng
          )
        )}m al objetivo.`
      )
      break
  }
}
