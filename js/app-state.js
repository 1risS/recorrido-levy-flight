// ===========================================
// APP STATE MANAGEMENT AND SIMULATION
// ===========================================

/**
 * Updates the application state and UI accordingly
 * @param {string} newState - New application state
 */
function updateAppState (newState) {
  appState = newState
  console.log('App state changed to:', newState)

  // Update UI elements
  const stateDisplay = document.getElementById('currentState')
  const mobileStateDisplay = document.getElementById('mobileCurrentState')
  const recordBtn = document.getElementById('recordBtn')
  const mobileRecordBtn = document.getElementById('mobileRecordBtn')

  switch (newState) {
    case 'ready':
      if (stateDisplay)
        stateDisplay.textContent = 'Listo para comenzar recorrido'
      if (mobileStateDisplay)
        mobileStateDisplay.textContent = 'Listo para comenzar'

      if (recordBtn) {
        recordBtn.textContent = '🎙️ Iniciar Recorrido'
        recordBtn.style.background = '#ff4444'
        recordBtn.disabled = false
      }
      if (mobileRecordBtn) {
        mobileRecordBtn.textContent = '🎙️ Iniciar Recorrido'
        mobileRecordBtn.style.background = '#ff4444'
        mobileRecordBtn.disabled = false
      }

      // Hide mobile progress and recording elements
      const recordingProgressMobile = document.getElementById(
        'recordingProgressMobile'
      )
      if (recordingProgressMobile)
        recordingProgressMobile.style.display = 'none'

      const recordingStatusMobile = document.getElementById(
        'recordingStatusMobile'
      )
      if (recordingStatusMobile) recordingStatusMobile.textContent = ''

      document.getElementById('journeyProgress').textContent =
        'Listo para comenzar'
      break

    case 'recording':
      if (stateDisplay)
        stateDisplay.textContent = 'Grabando muestra de audio...'
      if (mobileStateDisplay) mobileStateDisplay.textContent = 'Grabando...'

      if (recordBtn) {
        recordBtn.textContent = '🎙️ Grabando...'
        recordBtn.disabled = true
      }
      if (mobileRecordBtn) {
        mobileRecordBtn.textContent = '🎙️ Grabando...'
        mobileRecordBtn.disabled = true
      }

      // Show mobile progress bar
      const recordingProgressMobile2 = document.getElementById(
        'recordingProgressMobile'
      )
      if (recordingProgressMobile2)
        recordingProgressMobile2.style.display = 'block'

      const progressEl = document.getElementById('journeyProgress')
      if (progressEl)
        progressEl.textContent = 'Capturando muestra de audio (5s)'
      break

    case 'processing':
      if (stateDisplay) stateDisplay.textContent = 'Procesando audio...'
      if (mobileStateDisplay) mobileStateDisplay.textContent = 'Procesando...'

      if (recordBtn) {
        recordBtn.textContent = '⚙️ Procesando...'
        recordBtn.disabled = true
      }
      if (mobileRecordBtn) {
        mobileRecordBtn.textContent = '⚙️ Procesando...'
        mobileRecordBtn.disabled = true
      }

      const progressEl2 = document.getElementById('journeyProgress')
      if (progressEl2)
        progressEl2.textContent = 'Analizando características de audio'
      break

    case 'walking':
      if (stateDisplay) stateDisplay.textContent = 'Caminando al objetivo'
      if (mobileStateDisplay) mobileStateDisplay.textContent = 'Caminando...'

      if (recordBtn) {
        recordBtn.textContent = '🚶 Caminando al objetivo'
        recordBtn.style.background = 'rgba(0, 255, 136, 0.2)'
        recordBtn.disabled = false
      }
      if (mobileRecordBtn) {
        mobileRecordBtn.textContent = '🚶 Caminando'
        mobileRecordBtn.style.background = 'rgba(0, 255, 136, 0.2)'
        mobileRecordBtn.disabled = false
      }

      if (targetLocation && currentLocation) {
        const distance = Math.round(
          getDistance(
            currentLocation.lat,
            currentLocation.lng,
            targetLocation.lat,
            targetLocation.lng
          )
        )

        const progressEl3 = document.getElementById('journeyProgress')
        if (progressEl3)
          progressEl3.textContent = `Caminando al objetivo (${distance}m de distancia)`

        const progressEl4 = document.getElementById('journeyProgress')
        if (progressEl4)
          progressEl4.textContent = `Caminando al objetivo (${distance}m de distancia)`
      }
      break

    case 'nearTarget':
      if (stateDisplay)
        stateDisplay.textContent =
          '¡Cerca del objetivo! Graba la siguiente muestra'
      if (mobileStateDisplay)
        mobileStateDisplay.textContent = '¡Cerca del objetivo!'

      if (recordBtn) {
        recordBtn.textContent = '🎯 Grabar Siguiente Muestra'
        recordBtn.style.background = '#ff4444'
      }
      if (mobileRecordBtn) {
        mobileRecordBtn.textContent = '🎯 Grabar Siguiente'
        mobileRecordBtn.style.background = '#ff4444'
      }

      const progressEl5 = document.getElementById('journeyProgress')
      if (progressEl5)
        progressEl5.textContent = 'Listo para la siguiente muestra de audio'
      break
  }
}

// ===========================================
// SIMULATION MODE FUNCTIONS
// ===========================================

/**
 * Toggles simulation mode on/off
 */
function toggleSimulation () {
  simulationMode = !simulationMode
  const btn = document.getElementById('simulationBtn')
  const controls = document.getElementById('simulationControls')

  // Update mobile simulation button if it exists
  const mobileSimBtn = document.getElementById('mobileSimulationBtn')

  if (simulationMode) {
    if (btn) {
      btn.textContent = '🤖 Simulación ACTIVA'
      btn.style.background = 'rgba(0, 136, 255, 0.4)'
    }
    if (mobileSimBtn) {
      mobileSimBtn.textContent = '🤖 Sim ACTIVA'
      mobileSimBtn.style.background = 'rgba(0, 136, 255, 0.4)'
    }
    if (controls) controls.style.display = 'block'

    // Stop real GPS tracking when simulation starts
    if (gpsWatchId) {
      navigator.geolocation.clearWatch(gpsWatchId)
      gpsWatchId = null
    }
    updateGPSStatus('Modo simulación activo')

    // Start simulation if we have a target
    if (targetLocation && appState === 'walking') {
      startSimulationWalk()
    }
  } else {
    if (btn) {
      btn.textContent = '🤖 Modo Simulación'
      btn.style.background = 'rgba(0, 136, 255, 0.2)'
    }
    if (mobileSimBtn) {
      mobileSimBtn.textContent = '🤖 Modo Sim'
      mobileSimBtn.style.background = 'rgba(0, 136, 255, 0.2)'
    }
    if (controls) controls.style.display = 'none'

    // Stop simulation and restart GPS
    stopSimulationWalk()
    startGPSTracking()
  }
}

/**
 * Updates simulation speed based on slider value
 */
function updateSimulationSpeed () {
  simulationSpeed = parseFloat(document.getElementById('simulationSpeed').value)
  document.getElementById('speedValue').textContent = simulationSpeed.toFixed(1)

  // Restart simulation with new speed if currently running
  if (simulationInterval) {
    stopSimulationWalk()
    startSimulationWalk()
  }
}

/**
 * Starts the simulation walking process
 */
function startSimulationWalk () {
  if (!targetLocation || !currentLocation) return

  stopSimulationWalk() // Clear any existing interval

  simulationInterval = setInterval(() => {
    simulateMovementStep()
  }, simulationStepTime)

  updateGPSStatus(`Simulando caminata a ${simulationSpeed} m/s`)
}

/**
 * Stops the simulation walking process
 */
function stopSimulationWalk () {
  if (simulationInterval) {
    clearInterval(simulationInterval)
    simulationInterval = null
  }
}

/**
 * Simulates a single movement step towards the target
 */
function simulateMovementStep () {
  if (!targetLocation || !currentLocation) {
    stopSimulationWalk()
    return
  }

  // Calculate direction to target
  const distanceToTarget = getDistance(
    currentLocation.lat,
    currentLocation.lng,
    targetLocation.lat,
    targetLocation.lng
  )

  // Check if we've reached the target
  if (distanceToTarget <= proximityThreshold) {
    stopSimulationWalk()
    updateAppState('nearTarget')
    return
  }

  // Calculate movement step (1 second at simulationSpeed m/s)
  const stepDistance = simulationSpeed // meters per second

  // Calculate bearing to target
  const bearing = calculateBearing(
    currentLocation.lat,
    currentLocation.lng,
    targetLocation.lat,
    targetLocation.lng
  )

  // Calculate new position
  const newLocation = moveLocation(
    currentLocation.lat,
    currentLocation.lng,
    bearing,
    stepDistance
  )

  // Update location with simulated movement
  const simulatedLocation = {
    lat: newLocation.lat,
    lng: newLocation.lng,
    timestamp: Date.now(),
    accuracy: 5, // Simulated high accuracy
    simulated: true
  }

  updateCurrentLocation(simulatedLocation)
}

/**
 * Calculates bearing between two GPS points
 * @param {number} lat1 - Start latitude
 * @param {number} lng1 - Start longitude
 * @param {number} lat2 - End latitude
 * @param {number} lng2 - End longitude
 * @returns {number} Bearing in radians
 */
function calculateBearing (lat1, lng1, lat2, lng2) {
  const φ1 = (lat1 * Math.PI) / 180
  const φ2 = (lat2 * Math.PI) / 180
  const Δλ = ((lng2 - lng1) * Math.PI) / 180

  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x =
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)

  return Math.atan2(y, x)
}
