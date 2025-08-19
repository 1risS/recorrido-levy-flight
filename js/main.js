// ===========================================
// MAIN INITIALIZATION AND EVENT HANDLERS
// ===========================================

/**
 * Main initialization function
 */
function init () {
  console.log('Inicializando Mapeador de Audio de Atractor de Lorenz...')

  // Set up event listeners
  setupEventListeners()

  // Initialize parameters
  updateLevyParameters()

  // Initialize location and start systems
  setTimeout(() => {
    initializeLocation()
  }, 100)

  // Start animation loop
  animate()
}

/**
 * Sets up all event listeners for the application
 */
function setupEventListeners () {
  // Mobile recording button
  const mobileRecordBtn = document.getElementById('mobileRecordBtn')
  if (mobileRecordBtn) {
    mobileRecordBtn.addEventListener('click', handleRecordingFlow)
  }

  // Mobile simulation button
  const mobileSimBtn = document.getElementById('mobileSimulationBtn')
  if (mobileSimBtn) {
    mobileSimBtn.addEventListener('click', toggleSimulation)
  }

  // Desktop recording button
  const recordBtn = document.getElementById('recordBtn')
  if (recordBtn) {
    recordBtn.addEventListener('click', handleRecordingFlow)
  }

  // Desktop simulation button
  const simulationBtn = document.getElementById('simulationBtn')
  if (simulationBtn) {
    simulationBtn.addEventListener('click', toggleSimulation)
  }

  // Simulation speed slider
  const speedSlider = document.getElementById('simulationSpeed')
  if (speedSlider) {
    speedSlider.addEventListener('input', updateSimulationSpeed)
  }

  // Parameter sliders
  const sliders = [
    'spectralCentroid',
    'dynamicRange',
    'harmonicContent',
    'noiseFloor',
    'maxStepSize'
  ]
  sliders.forEach(sliderId => {
    const slider = document.getElementById(sliderId)
    if (slider) {
      slider.addEventListener('input', updateLevyParameters)
    }
  })
}

/**
 * Enables manual mode (legacy feature)
 */
function enableManualMode () {
  manualMode = !manualMode
  console.log('Modo manual:', manualMode ? 'activado' : 'desactivado')

  // Enable/disable audio parameter sliders
  const sliders = [
    'spectralCentroid',
    'dynamicRange',
    'harmonicContent',
    'noiseFloor'
  ]
  sliders.forEach(sliderId => {
    const slider = document.getElementById(sliderId)
    if (slider) {
      slider.disabled = !manualMode
    }
  })
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function () {
  console.log('DOM cargado, iniciando inicialización...')
  init()
})

// Export main functions for global access (if needed)
window.resetAttractor = resetAttractor
window.toggleAnimation = toggleAnimation
window.exportGPX = exportGPX
window.enableManualMode = enableManualMode
window.updateSimulationSpeed = updateSimulationSpeed
