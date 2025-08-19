// ===========================================
// MAPPING AND VISUALIZATION FUNCTIONS
// ===========================================

/**
 * Generates a walking point from the current Lévy flight position
 */
function generateWalkingPoint () {
  // Convert current Lévy flight position to real-world target
  const target = levyToRealWorld(x, y)

  // Find nearest walkable point
  const targetNode = findNearestWalkablePoint(target.lat, target.lng)

  if (!targetNode) return

  // If we have a previous point, try to create a path
  if (currentPath.length > 0) {
    const lastPoint = currentPath[currentPath.length - 1]
    const fromNode = findNearestWalkablePoint(lastPoint.lat, lastPoint.lng)

    if (fromNode && fromNode.id !== targetNode.id) {
      const walkPath = findWalkablePath(fromNode, targetNode)

      // Add intermediate points from the path
      walkPath.slice(1).forEach(node => {
        currentPath.push({
          lat: node.lat,
          lng: node.lng,
          isWaypoint: true
        })
      })
    }
  } else {
    // First point
    currentPath.push({
      lat: targetNode.lat,
      lng: targetNode.lng,
      isWaypoint: true
    })
  }

  // Keep path manageable
  if (currentPath.length > 100) {
    currentPath.splice(0, 50)
  }

  // Update Leaflet map with new path (only if map is ready)
  if (leafletMap && pathPolyline) {
    updateLeafletMap()
  }
}

/**
 * Renders the neighborhood mapping visualization
 */
function drawMap () {
  mapCtx.fillStyle = 'rgba(20, 20, 40, 0.1)'
  mapCtx.fillRect(0, 0, mapCanvas.width, mapCanvas.height)

  // Draw neighborhood boundary
  mapCtx.strokeStyle = 'rgba(0, 255, 136, 0.3)'
  mapCtx.lineWidth = 1
  mapCtx.beginPath()
  mapCtx.arc(homeX, homeY, neighborhoodRadius, 0, 2 * Math.PI)
  mapCtx.stroke()

  // Draw home base
  mapCtx.fillStyle = '#ff4444'
  mapCtx.beginPath()
  mapCtx.arc(homeX, homeY, 5, 0, 2 * Math.PI)
  mapCtx.fill()

  // Add text labels for clarity
  mapCtx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  mapCtx.font = '12px Courier New'
  mapCtx.fillText('Real-World Space', 10, 20)
  mapCtx.fillText('(Neighborhood Mapping)', 10, 35)
  mapCtx.fillText(
    'Red dot = home, Green circle = 500m radius',
    10,
    mapCanvas.height - 20
  )

  // Draw path
  if (mapPoints.length > 1) {
    for (let i = 1; i < mapPoints.length; i++) {
      const alpha = i / mapPoints.length
      const point = mapPoints[i]
      const prevPoint = mapPoints[i - 1]

      mapCtx.strokeStyle = `rgba(0, 255, 136, ${alpha})`
      mapCtx.lineWidth = 2
      mapCtx.beginPath()
      mapCtx.moveTo(prevPoint.x, prevPoint.y)
      mapCtx.lineTo(point.x, point.y)
      mapCtx.stroke()
    }
  }

  // Draw current position
  if (mapPoints.length > 0) {
    const current = mapPoints[mapPoints.length - 1]
    mapCtx.fillStyle = '#00ffff'
    mapCtx.beginPath()
    mapCtx.arc(current.x, current.y, 4, 0, 2 * Math.PI)
    mapCtx.fill()

    mapCtx.strokeStyle = '#ffffff'
    mapCtx.lineWidth = 2
    mapCtx.beginPath()
    mapCtx.arc(current.x, current.y, 8, 0, 2 * Math.PI)
    mapCtx.stroke()
  }
}

/**
 * Main animation loop
 */
function animate () {
  updateLevyParameters()
  computeLevyStep()
  drawLevy()
  drawMap()
  requestAnimationFrame(animate)
}

/**
 * Resets the Lévy flight system to initial state
 */
function resetAttractor () {
  x = 0
  y = 0
  vx = 0
  vy = 0
  levyPoints = []
  mapPoints = []
  currentPath = []

  // Stop simulation if running
  stopSimulationWalk()

  // Reset target location
  targetLocation = null

  // Clear user path
  userPath = []

  // Clear Leaflet map path
  if (pathPolyline) {
    pathPolyline.setLatLngs([])
  }
  if (currentPositionMarker && leafletMap) {
    leafletMap.removeLayer(currentPositionMarker)
    currentPositionMarker = null
  }

  // Reset map stats
  document.getElementById('mapWaypoints').textContent = '0'
  document.getElementById('walkTime').textContent = '0'

  console.log('Lévy flight system reset to center')
}

/**
 * Toggles the animation state
 */
function toggleAnimation () {
  animating = !animating
}

/**
 * Exports current path as GPX file for GPS devices
 */
function exportGPX () {
  if (currentPath.length === 0) {
    alert('No path generated yet. Record some audio first!')
    return
  }

  const gpx = generateGPX(currentPath)
  const blob = new Blob([gpx], { type: 'application/gpx+xml' })
  const url = URL.createObjectURL(blob)

  const a = document.createElement('a')
  a.href = url
  a.download = `chaotic-path-${new Date().toISOString().slice(0, 10)}.gpx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Generates GPX XML content from path points
 * @param {Array} pathPoints - Array of lat/lng coordinates
 * @returns {string} GPX XML content
 */
function generateGPX (pathPoints) {
  const header = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Chaotic Path Generator" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>Lévy Flight Neighborhood Walk</name>
    <desc>Walking route generated from audio field recordings via Lévy flight dynamics</desc>
    <time>${new Date().toISOString()}</time>
  </metadata>
  <trk>
    <name>Chaotic Audio Path</name>
    <type>walk</type>
    <trkseg>`

  const points = pathPoints
    .map((point, i) => {
      return `      <trkpt lat="${point.lat}" lon="${point.lng}">
        <time>${new Date(Date.now() + i * 30000).toISOString()}</time>
      </trkpt>`
    })
    .join('\n')

  const footer = `
    </trkseg>
  </trk>
</gpx>`

  return header + '\n' + points + footer
}
