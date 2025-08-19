// ===========================================
// TARGET GENERATION FROM CHAOS
// ===========================================

/**
 * Generates target location using chaotic Lévy flight dynamics
 */
function generateTargetFromChaos () {
  console.log('Generating target from chaos with parameters:', {
    alpha,
    beta,
    theta,
    mu,
    maxStepSize
  })

  // Generate multiple potential targets and pick closest one within maxStepSize
  let bestTarget = null
  let bestDistance = Infinity

  for (let attempt = 0; attempt < 10; attempt++) {
    // Save current position
    const savedX = x,
      savedY = y,
      savedVx = vx,
      savedVy = vy

    // Run Lévy flight for several steps to get target coordinates
    for (let i = 0; i < 20; i++) {
      const stepSize = generateLevyStep(alpha, beta)
      const randomAngle = Math.random() * 2 * Math.PI
      const biasedAngle = randomAngle + theta

      const stepX = stepSize * Math.cos(biasedAngle)
      const stepY = stepSize * Math.sin(biasedAngle)

      vx = mu * vx + (1 - mu) * stepX
      vy = mu * vy + (1 - mu) * stepY

      x += vx * 0.02
      y += vy * 0.02
    }

    // Convert Lévy flight coordinates to real-world target
    const target = levyToRealWorld(x, y)

    // Calculate distance from current location
    if (currentLocation) {
      const distance = getDistance(
        currentLocation.lat,
        currentLocation.lng,
        target.lat,
        target.lng
      )
      console.log(
        `Intento ${attempt}: objetivo generado a ${distance.toFixed(
          0
        )}m de distancia (máx: ${maxStepSize}m)`
      )

      // Check if within max step size and better than previous attempts
      if (distance <= maxStepSize && distance < bestDistance) {
        bestTarget = target
        bestDistance = distance
      }
    }

    // Restore position for next attempt
    x = savedX
    y = savedY
    vx = savedVx
    vy = savedVy
  }

  // If no target found within max step size, generate one at max distance in random direction
  if (!bestTarget && currentLocation) {
    const randomAngle = Math.random() * 2 * Math.PI + theta
    const targetDistance = maxStepSize * 0.8 // Use 80% of max to be safe

    bestTarget = moveLocation(
      currentLocation.lat,
      currentLocation.lng,
      randomAngle,
      targetDistance
    )
    console.log(
      `Respaldo: objetivo generado a ${targetDistance.toFixed(
        0
      )}m en dirección ${((randomAngle * 180) / Math.PI).toFixed(0)}°`
    )
  }

  if (!bestTarget) {
    console.error('No se pudo generar el objetivo - no hay ubicación actual')
    updateAppState('ready')
    return
  }

  // Find nearest walkable point
  const targetNode = findNearestWalkablePoint(bestTarget.lat, bestTarget.lng)

  if (targetNode) {
    targetLocation = {
      lat: targetNode.lat,
      lng: targetNode.lng
    }

    const finalDistance = getDistance(
      currentLocation.lat,
      currentLocation.lng,
      targetLocation.lat,
      targetLocation.lng
    )
    console.log(
      `Objetivo final: ${finalDistance.toFixed(
        0
      )}m de distancia en ${targetLocation.lat.toFixed(
        6
      )}, ${targetLocation.lng.toFixed(6)}`
    )

    updateLocationDisplay()
    updateTargetMarker()
    updateAppState('walking')

    // Fit map to show both current position and target
    fitMapToCurrentAndTarget()

    // Reset point recording timer and record starting point
    lastRecordedPointTime = 0 // This will force recording the next point
    if (currentLocation) {
      userPath.push(currentLocation)
      lastRecordedPointTime = Date.now()
    }

    // Start simulation if simulation mode is active
    if (simulationMode) {
      startSimulationWalk()
    }
  } else {
    console.error('No se pudo encontrar objetivo caminable')
    updateAppState('ready')
  }
}
