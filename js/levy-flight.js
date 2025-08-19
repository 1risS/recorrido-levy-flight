// ===========================================
// LÉVY FLIGHT CALCULATION AND VISUALIZATION
// ===========================================

/**
 * Updates Lévy flight parameters based on audio analysis
 */
function updateLevyParameters () {
  const centroid = parseFloat(document.getElementById('spectralCentroid').value)
  const range = parseFloat(document.getElementById('dynamicRange').value)
  const harmonic = parseFloat(document.getElementById('harmonicContent').value)
  const noise = parseFloat(document.getElementById('noiseFloor').value)
  const maxStep = parseFloat(document.getElementById('maxStepSize').value)

  // Map audio features to Lévy flight parameters
  alpha = 1.2 + (centroid / 8000) * 0.7 // 1.2-1.9 stability parameter
  beta = 20 + (range / 80) * 80 // 20-100 flight scale
  theta = (harmonic / 100) * Math.PI * 2 // 0-2π directional bias
  mu = 0.5 + (Math.abs(noise) / 60) * 0.4 // 0.5-0.9 momentum factor
  maxStepSize = maxStep // user-controlled max step size

  // Update display values
  document.getElementById('centroidValue').textContent = centroid
  document.getElementById('rangeValue').textContent = range
  document.getElementById('harmonicValue').textContent = harmonic
  document.getElementById('noiseValue').textContent = noise
  document.getElementById('maxStepValue').textContent = maxStep

  // Update Lévy parameter displays
  document.getElementById('alphaDisplay').textContent = alpha.toFixed(3)
  document.getElementById('betaDisplay').textContent = beta.toFixed(1)
  document.getElementById('thetaDisplay').textContent = theta.toFixed(2)
  document.getElementById('muDisplay').textContent = mu.toFixed(3)

  document.getElementById('currentCentroid').textContent = centroid
  document.getElementById('currentRange').textContent = range
  document.getElementById('currentHarmonic').textContent = harmonic
  document.getElementById('currentNoise').textContent = noise
}

/**
 * Computes a single step in the Lévy flight
 */
function computeLevyStep () {
  if (!animating) return

  // Generate Lévy-distributed step size
  let stepSize = generateLevyStep(alpha, beta)

  // Clamp step size to maximum
  stepSize = Math.min(stepSize, maxStepSize)

  // Generate random direction with bias
  const randomAngle = Math.random() * 2 * Math.PI
  const biasedAngle = randomAngle + theta

  // Calculate step components
  const stepX = stepSize * Math.cos(biasedAngle)
  const stepY = stepSize * Math.sin(biasedAngle)

  // Apply momentum (blend with previous velocity)
  vx = mu * vx + (1 - mu) * stepX
  vy = mu * vy + (1 - mu) * stepY

  // Update position
  x += vx * 0.02 // Time step scaling
  y += vy * 0.02

  // Check if position is out of bounds and reset to center if needed
  const distanceFromCenter = Math.sqrt(x * x + y * y)
  const maxDistance = neighborhoodRadius / flightScale // Convert pixel radius to flight coordinates

  if (distanceFromCenter > maxDistance) {
    console.log('Lévy flight out of bounds, resetting to center')
    x = 0
    y = 0
    vx = 0
    vy = 0
    // Add a visual indicator point for the reset
    levyPoints.push({ x: x, y: y, stepSize: 0, reset: true })
  }

  levyPoints.push({ x: x, y: y, stepSize: stepSize })

  // Keep only recent points for visualization
  if (levyPoints.length > 1000) {
    levyPoints.shift()
  }

  // Generate real-world walking coordinates every 20 steps
  if (levyPoints.length % 20 === 0 && streetNodes.size > 0) {
    generateWalkingPoint()
  }

  // Map to neighborhood coordinates for visualization
  const mapX = homeX + x * flightScale
  const mapY = homeY + y * flightScale

  // Use the mapped coordinates directly since we're now resetting out-of-bounds positions
  mapPoints.push({ x: mapX, y: mapY })
  if (mapPoints.length > 200) {
    mapPoints.shift()
  }

  // Update coordinate display
  if (currentPath.length > 0) {
    document.getElementById(
      'journeyProgress'
    ).textContent = `Path: ${currentPath.length} points`
  }
}

/**
 * Generate Lévy-distributed step size using stable distribution approximation
 * @param {number} alpha - stability parameter (1-2)
 * @param {number} scale - scale parameter
 * @returns {number} step size
 */
function generateLevyStep (alpha, scale) {
  if (alpha <= 1 || alpha >= 2) alpha = 1.5 // Clamp to valid range

  // Box-Muller for Gaussian components
  const u1 = Math.random()
  const u2 = Math.random()
  const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)

  // Approximation for stable distribution
  const gamma = Math.cos((Math.PI * alpha) / 4) ** (2 / alpha)
  const levy = gamma * Math.abs(z0) ** (2 / alpha)

  return scale * levy
}

/**
 * Renders the Lévy flight visualization on canvas
 */
function drawLevy () {
  levyCtx.fillStyle = 'rgba(0, 0, 0, 0.05)'
  levyCtx.fillRect(0, 0, levyCanvas.width, levyCanvas.height)

  if (levyPoints.length < 2) return

  const centerX = levyCanvas.width / 2
  const centerY = levyCanvas.height / 2

  // Draw trail with varying intensity based on step size
  for (let i = 1; i < levyPoints.length; i++) {
    const alpha = i / levyPoints.length
    const point = levyPoints[i]
    const prevPoint = levyPoints[i - 1]

    const px1 = centerX + prevPoint.x * flightScale * 8
    const py1 = centerY - prevPoint.y * flightScale * 8
    const px2 = centerX + point.x * flightScale * 8
    const py2 = centerY - point.y * flightScale * 8

    // Color intensity based on step size (larger steps = brighter)
    const stepIntensity = Math.min(1.0, point.stepSize / maxStepSize)
    const red = Math.floor(255 * stepIntensity)
    const green = Math.floor(255 * (1 - stepIntensity))

    // Special color for reset points
    if (point.reset) {
      levyCtx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.8})`
      levyCtx.lineWidth = 3
    } else {
      levyCtx.strokeStyle = `rgba(${red}, ${green}, 136, ${alpha * 0.8})`
      levyCtx.lineWidth = 1 + stepIntensity
    }

    levyCtx.beginPath()
    levyCtx.moveTo(px1, py1)
    levyCtx.lineTo(px2, py2)
    levyCtx.stroke()
  }

  // Draw current position
  if (levyPoints.length > 0) {
    const current = levyPoints[levyPoints.length - 1]
    const px = centerX + current.x * flightScale * 8
    const py = centerY - current.y * flightScale * 8

    levyCtx.fillStyle = '#00ffff'
    levyCtx.beginPath()
    levyCtx.arc(px, py, 4, 0, 2 * Math.PI)
    levyCtx.fill()

    // Show step size as outer ring
    if (!current.reset) {
      const stepIntensity = Math.min(1.0, current.stepSize / maxStepSize)
      levyCtx.strokeStyle = `rgba(255, 255, 255, ${stepIntensity})`
      levyCtx.lineWidth = 2
      levyCtx.beginPath()
      levyCtx.arc(px, py, 3 + stepIntensity * 5, 0, 2 * Math.PI)
      levyCtx.stroke()
    }
  }

  // Draw boundary circle for reference
  levyCtx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
  levyCtx.lineWidth = 2
  levyCtx.beginPath()
  levyCtx.arc(
    centerX,
    centerY,
    (neighborhoodRadius / flightScale) * 8,
    0,
    2 * Math.PI
  )
  levyCtx.stroke()

  // Add text labels for clarity
  levyCtx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  levyCtx.font = '12px Courier New'
  levyCtx.fillText('Mathematical Space', 10, 20)
  levyCtx.fillText('(Lévy Flight Algorithm)', 10, 35)
  levyCtx.fillText('White circle = boundary', 10, levyCanvas.height - 20)
}
