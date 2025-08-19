// ===========================================
// AUDIO RECORDING AND ANALYSIS FUNCTIONS
// ===========================================

/**
 * Starts audio recording for the journey flow
 */
async function startAudioRecording () {
  if (isRecording) return

  updateAppState('recording')

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        sampleRate: 44100
      }
    })

    // Set up audio context for analysis
    audioContext = new (window.AudioContext || window.webkitAudioContext)()
    analyser = audioContext.createAnalyser()
    const source = audioContext.createMediaStreamSource(stream)
    source.connect(analyser)

    analyser.fftSize = 2048
    analyser.smoothingTimeConstant = 0.3

    // Set up media recorder
    mediaRecorder = new MediaRecorder(stream)
    audioChunks = []

    mediaRecorder.ondataavailable = event => {
      audioChunks.push(event.data)
    }

    mediaRecorder.onstop = () => {
      processAudioAndGenerateTarget()
      stream.getTracks().forEach(track => track.stop())
    }

    // Start recording
    mediaRecorder.start()
    isRecording = true

    // Update UI
    document.getElementById('recordingStatus').textContent =
      'Grabando muestra de audio...'
    updateMobileUI('Grabando muestra de audio...')

    // Start progress bar
    let progress = 0
    recordingTimer = setInterval(() => {
      progress += 2 // 100% over 5 seconds
      updateProgressBars(progress)

      if (progress >= 100) {
        stopAudioRecording()
      }
    }, 100)

    // Auto-stop after 5 seconds
    setTimeout(() => {
      if (isRecording) stopAudioRecording()
    }, 5000)
  } catch (error) {
    console.error('Error accessing microphone:', error)
    document.getElementById('recordingStatus').textContent =
      'Error: Acceso al micrófono denegado'
    updateAppState('ready')
  }
}

/**
 * Stops audio recording
 */
function stopAudioRecording () {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop()
  }

  isRecording = false
  clearInterval(recordingTimer)

  // Update UI
  document.getElementById('recordingStatus').textContent = 'Procesando audio...'
  updateMobileUI('Procesando audio...')
  updateProgressBars(100)
}

/**
 * Processes recorded audio and generates target location
 */
async function processAudioAndGenerateTarget () {
  console.log('Processing audio and generating target...')
  updateAppState('processing')

  if (audioChunks.length === 0) {
    console.warn('No audio chunks to process')
    updateAppState('ready')
    return
  }

  try {
    // Create audio blob and decode
    const audioBlob = new Blob(audioChunks, { type: 'audio/wav' })
    console.log('Created audio blob:', audioBlob.size, 'bytes')

    // Download the audio file
    downloadAudioFile(audioBlob)

    const arrayBuffer = await audioBlob.arrayBuffer()
    console.log('Got array buffer:', arrayBuffer.byteLength, 'bytes')

    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
    console.log('Decoded audio buffer successfully')

    // Analyze audio features
    const features = analyzeAudioBuffer(audioBuffer)

    // Update parameters
    updateParametersFromAudio(features)

    // Generate target location using chaos
    generateTargetFromChaos()

    document.getElementById('recordingStatus').textContent =
      '¡Objetivo calculado!'
    updateMobileUI('¡Objetivo calculado!')
    setTimeout(() => {
      document.getElementById('recordingStatus').textContent = ''
      updateProgressBars(0)
    }, 2000)
  } catch (error) {
    console.error('Error processing audio:', error)
    document.getElementById('recordingStatus').textContent =
      'Error de procesamiento: ' + error.message
    updateAppState('ready')
  }
}

/**
 * Analyzes audio buffer and extracts features
 * @param {AudioBuffer} audioBuffer - The audio buffer to analyze
 * @returns {Object} Audio features object
 */
function analyzeAudioBuffer (audioBuffer) {
  console.log(
    'Analyzing audio buffer:',
    audioBuffer.length,
    'samples at',
    audioBuffer.sampleRate,
    'Hz'
  )

  const channelData = audioBuffer.getChannelData(0)
  const sampleRate = audioBuffer.sampleRate
  const length = channelData.length

  // Calculate RMS and dynamic range
  let sumSquares = 0
  let max = 0
  let min = Infinity

  for (let i = 0; i < length; i++) {
    const sample = Math.abs(channelData[i])
    sumSquares += sample * sample
    max = Math.max(max, sample)
    if (sample > 0) {
      // Only consider non-zero samples for min
      min = Math.min(min, sample)
    }
  }

  const rms = Math.sqrt(sumSquares / length)

  // If audio is silent or very quiet, generate some variation based on timestamp
  if (max < 0.001 || rms < 0.0001) {
    console.warn(
      'Audio signal is very quiet or silent, generating variation from timestamp'
    )
    const now = Date.now()
    const timeVariation = (now % 10000) / 10000 // 0-1 based on current time

    // Use time-based variation to create some parameters
    const features = {
      spectralCentroid: 800 + timeVariation * 3000, // 800-3800 Hz
      dynamicRange: 20 + (Math.sin(now / 1000) * 0.5 + 0.5) * 40, // 20-60 dB
      harmonicContent: (Math.cos(now / 1500) * 0.5 + 0.5) * 100, // 0-100%
      noiseFloor: -50 + timeVariation * 20 // -50 to -30 dB
    }

    console.log('Generated time-based features for silent audio:', features)
    return features
  }

  if (min === Infinity) min = 0

  const dynamicRange =
    max > 0 && min > 0 ? 20 * Math.log10(max / (min + 0.0001)) : 20
  const noiseFloor = rms > 0 ? 20 * Math.log10(rms + 0.0001) : -40

  console.log(
    'Audio stats - RMS:',
    rms.toFixed(6),
    'Max:',
    max.toFixed(6),
    'Min:',
    min.toFixed(6)
  )

  // Improved spectral analysis using autocorrelation for pitch detection
  let spectralCentroid = 1000
  let harmonicStrength = 0

  // Simple autocorrelation for fundamental frequency detection
  const maxLag = Math.min(1000, Math.floor(length / 4))
  let maxCorr = 0
  let bestLag = 0

  for (let lag = 20; lag < maxLag; lag++) {
    let correlation = 0
    for (let i = 0; i < length - lag; i++) {
      correlation += channelData[i] * channelData[i + lag]
    }
    correlation /= length - lag

    if (correlation > maxCorr) {
      maxCorr = correlation
      bestLag = lag
    }
  }

  // Convert lag to frequency (fundamental frequency)
  const fundamentalFreq = bestLag > 0 ? sampleRate / bestLag : 1000
  spectralCentroid = Math.max(200, Math.min(8000, fundamentalFreq))
  harmonicStrength = Math.max(0, Math.min(100, maxCorr * 200))

  // Calculate harmonic content based on spectral characteristics
  let harmonicContent = harmonicStrength

  // If we didn't find strong harmonics, use spectral flatness as a measure
  if (harmonicContent < 20) {
    // Calculate spectral flatness (geometric mean / arithmetic mean of spectrum)
    const fftSize = 1024
    const fftData = new Float32Array(fftSize)
    for (let i = 0; i < fftSize && i < length; i++) {
      fftData[i] = channelData[i]
    }

    // Simple spectral analysis - this is a rough approximation
    let spectralSum = 0
    let spectralProduct = 1
    for (let i = 1; i < fftSize / 2; i++) {
      const magnitude = Math.abs(fftData[i])
      if (magnitude > 0.001) {
        spectralSum += magnitude
        spectralProduct *= Math.pow(magnitude, 1 / (fftSize / 2))
      }
    }

    const spectralFlatness = spectralProduct / (spectralSum / (fftSize / 2))
    harmonicContent = Math.max(harmonicContent, (1 - spectralFlatness) * 100)
  }

  console.log(
    'Analysis complete - Centroid:',
    spectralCentroid.toFixed(0),
    'Hz, Harmonic:',
    harmonicContent.toFixed(1),
    '%'
  )

  return {
    spectralCentroid: Math.round(spectralCentroid),
    dynamicRange: Math.round(Math.max(10, Math.min(80, dynamicRange))),
    harmonicContent: Math.round(Math.max(0, Math.min(100, harmonicContent))),
    noiseFloor: Math.round(Math.max(-60, Math.min(-10, noiseFloor)))
  }
}

/**
 * Updates UI parameters from audio analysis
 * @param {Object} features - Audio features object
 */
function updateParametersFromAudio (features) {
  // Update sliders
  document.getElementById('spectralCentroid').value = features.spectralCentroid
  document.getElementById('dynamicRange').value = features.dynamicRange
  document.getElementById('harmonicContent').value = features.harmonicContent
  document.getElementById('noiseFloor').value = features.noiseFloor

  console.log('Updated parameters from audio:', features)
}

/**
 * Downloads the recorded audio file
 * @param {Blob} audioBlob - The audio blob to download
 */
function downloadAudioFile (audioBlob) {
  try {
    // Generate filename with timestamp
    const now = new Date()
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5) // YYYY-MM-DDTHH-MM-SS
    const filename = `recorrido-audio-${timestamp}.wav`

    // Create download link
    const url = URL.createObjectURL(audioBlob)
    const downloadLink = document.createElement('a')
    downloadLink.href = url
    downloadLink.download = filename
    downloadLink.style.display = 'none'

    // Add to document, click, and remove
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)

    // Clean up the URL object
    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)

    console.log(`Audio downloaded as: ${filename}`)

    // Show download confirmation in UI
    const statusElement = document.getElementById('recordingStatus')
    const originalText = statusElement.textContent
    statusElement.textContent = `📁 Audio descargado: ${filename}`

    // Restore original status after 3 seconds
    setTimeout(() => {
      if (statusElement.textContent.includes('📁 Audio descargado:')) {
        statusElement.textContent = originalText
      }
    }, 3000)
  } catch (error) {
    console.error('Error downloading audio file:', error)
    document.getElementById('recordingStatus').textContent =
      'Error descargando audio: ' + error.message
  }
}

/**
 * Legacy function for manual mode
 */
async function toggleRecording () {
  if (!isRecording) {
    await startAudioRecording()
  } else {
    stopAudioRecording()
  }
}
