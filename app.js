// CuteBooth ✨ - Application Logic

// DOM Elements
const video = document.getElementById('webcam');
const frameOverlay = document.getElementById('frame-overlay');
const cameraFlash = document.getElementById('camera-flash');
const countdownOverlay = document.getElementById('countdown-overlay');
const countdownNumber = document.getElementById('countdown-number');
const cameraPlaceholder = document.getElementById('camera-placeholder');
const btnEnableCamera = document.getElementById('btn-enable-camera');
const btnStart = document.getElementById('btn-start');
const btnRetakeAll = document.getElementById('btn-retake-all');
const progressText = document.getElementById('progress-text');
const progressDots = document.querySelectorAll('.dot');
const photoSlots = document.querySelectorAll('.photo-slot');
const collageGrid = document.getElementById('collage-grid');
const stripCaption = document.getElementById('strip-caption');
const frameSelector = document.getElementById('frame-selector');
const filterSelector = document.getElementById('filter-selector');
const actionButtonsContainer = document.getElementById('action-buttons-container');
const btnDownload = document.getElementById('btn-download');
const btnPrint = document.getElementById('btn-print');
const collageCanvas = document.getElementById('collage-canvas');

// App State
let stream = null;
let capturedPhotos = [null, null, null, null, null, null];
let currentSlotIndex = 0;
let isCapturing = false;
let selectedFrame = 'classic';
let selectedFilter = 'none';

// Audio Context for sound synthesis (no external MP3 files needed!)
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// Play a cute electronic beep sound for countdown
function playBeep(freq, duration) {
  try {
    initAudio();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    console.warn('Audio play failed:', e);
  }
}

// Synthesize a camera shutter click & white noise sound
function playShutterSound() {
  try {
    initAudio();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    
    const bufferSize = audioCtx.sampleRate * 0.15; // 0.15 seconds
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Generate white noise for the shutter rush
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noiseNode = audioCtx.createBufferSource();
    noiseNode.buffer = buffer;
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
    
    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    
    // Also add a high-pitch click
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1500, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.05);
    oscGain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
    
    osc.connect(oscGain);
    oscGain.connect(audioCtx.destination);
    
    noiseNode.start();
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch (e) {
    console.warn('Audio play failed:', e);
  }
}

// Frame Definitions
const framesList = [
  { id: 'classic', name: 'Classic White', class: 'frame-classic' },
  { id: 'hearts', name: 'Pastel Hearts', class: 'frame-hearts' },
  { id: 'daisy', name: 'Retro Daisy', class: 'frame-daisy' },
  { id: 'clouds', name: 'Lilac Clouds', class: 'frame-clouds' },
  { id: 'stars', name: 'Y2K Stars', class: 'frame-stars' },
  { id: 'strawberry', name: 'Sweet Berry', class: 'frame-strawberry' },
  { id: 'bear', name: 'Cute Bear', class: 'frame-bear' },
  { id: 'neon', name: 'Neon Cyber', class: 'frame-neon' }
];

// Initialize Frame Selector UI
function initFrameSelector() {
  frameSelector.innerHTML = '';
  framesList.forEach(frame => {
    const frameBtn = document.createElement('button');
    frameBtn.className = `frame-item ${frame.id === selectedFrame ? 'active' : ''}`;
    frameBtn.dataset.frame = frame.id;
    
    // Create a mini preview of the frame background
    const thumb = document.createElement('div');
    thumb.className = `frame-thumb ${frame.class}`;
    
    const label = document.createElement('span');
    label.textContent = frame.name;
    
    frameBtn.appendChild(thumb);
    frameBtn.appendChild(label);
    
    frameBtn.addEventListener('click', () => {
      selectFrame(frame.id);
    });
    
    frameSelector.appendChild(frameBtn);
  });
}

// Change the active frame
function selectFrame(frameId) {
  selectedFrame = frameId;
  
  // Update UI Selector
  document.querySelectorAll('.frame-item').forEach(btn => {
    if (btn.dataset.frame === frameId) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Apply frame class to the preview strip
  const targetFrame = framesList.find(f => f.id === frameId);
  
  // Remove existing frame classes
  collageGrid.className = 'collage-grid';
  framesList.forEach(f => {
    collageGrid.classList.remove(f.class);
    frameOverlay.classList.remove(f.class);
  });
  
  // Add new frame class
  if (targetFrame) {
    collageGrid.classList.add(targetFrame.class);
    frameOverlay.classList.add(targetFrame.class); // Also overlay on webcam preview!
  }
}

// Initialize Filter Selector UI
function initFilterSelector() {
  const filterItems = document.querySelectorAll('.filter-item');
  filterItems.forEach(item => {
    item.addEventListener('click', () => {
      filterItems.forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      applyFilter(item.dataset.filter);
    });
  });
}

// Apply selected filter to photos
function applyFilter(filterId) {
  selectedFilter = filterId;
  
  // Remove existing filter classes from slots
  photoSlots.forEach(slot => {
    slot.className = 'photo-slot';
    if (slot.dataset.slot == currentSlotIndex && isCapturing) {
      slot.classList.add('active-slot');
    }
    if (capturedPhotos[slot.dataset.slot]) {
      slot.classList.add(`filter-${filterId}`);
    } else {
      slot.classList.add('empty');
    }
  });
}

// Get Access to Webcam
async function setupCamera() {
  cameraPlaceholder.classList.remove('hidden');
  
  const constraints = {
    audio: false,
    video: {
      width: { ideal: 640 },
      height: { ideal: 480 },
      facingMode: 'user'
    }
  };

  try {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    
    stream = await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject = stream;
    cameraPlaceholder.classList.add('hidden');
    
    // Auto-update Lucide icons if state changes
    lucide.createIcons();
    return true;
  } catch (err) {
    console.error('Error accessing camera:', err);
    cameraPlaceholder.classList.remove('hidden');
    return false;
  }
}

// Start capturing the 6 photos
async function startCaptureSession() {
  if (isCapturing) return;
  
  initAudio();
  isCapturing = true;
  capturedPhotos = [null, null, null, null, null, null];
  currentSlotIndex = 0;
  
  // Reset UI
  btnStart.disabled = true;
  btnStart.innerHTML = `<i data-lucide="loader" class="animate-spin"></i> Sesi Foto Berjalan...`;
  btnRetakeAll.classList.add('hidden');
  actionButtonsContainer.classList.add('disabled');
  
  // Clear slots
  photoSlots.forEach(slot => {
    slot.innerHTML = `<div class="slot-placeholder">${parseInt(slot.dataset.slot) + 1}</div>`;
    slot.className = 'photo-slot empty';
  });
  
  updateProgress();
  lucide.createIcons();
  
  // Sequentially capture 6 photos
  captureNext();
}

// Capture photo for the current slot
function captureNext() {
  if (currentSlotIndex >= 6) {
    finishCaptureSession();
    return;
  }
  
  // Highlight current slot
  photoSlots.forEach(slot => slot.classList.remove('active-slot'));
  const activeSlot = document.querySelector(`.photo-slot[data-slot="${currentSlotIndex}"]`);
  activeSlot.classList.remove('empty');
  activeSlot.classList.add('active-slot');
  activeSlot.innerHTML = `<div class="slot-placeholder">Bersiap...</div>`;
  
  // Start 3s countdown
  let countdown = 3;
  countdownOverlay.classList.remove('hidden');
  countdownNumber.textContent = countdown;
  playBeep(600, 0.1); // Initial beep
  
  const timer = setInterval(() => {
    countdown--;
    if (countdown > 0) {
      countdownNumber.textContent = countdown;
      playBeep(600, 0.1); // Countdown beep
    } else {
      clearInterval(timer);
      countdownOverlay.classList.add('hidden');
      takeSnapshot();
    }
  }, 1000);
}

// Take the actual snapshot
function takeSnapshot() {
  // Screen Flash
  cameraFlash.classList.add('flash-active');
  playShutterSound();
  
  setTimeout(() => {
    cameraFlash.classList.remove('flash-active');
  }, 500);

  // Capture frame from video
  const tempCanvas = document.createElement('canvas');
  // Crop a square from the center of the video
  let size = Math.min(video.videoWidth, video.videoHeight);
  if (size <= 0) {
    size = 480; // Fallback to standard square size
  }
  tempCanvas.width = size;
  tempCanvas.height = size;
  
  const ctx = tempCanvas.getContext('2d');
  
  // Mirror the photo (since webcam is mirrored)
  ctx.translate(size, 0);
  ctx.scale(-1, 1);
  
  const videoWidth = video.videoWidth || 640;
  const videoHeight = video.videoHeight || 480;
  const startX = (videoWidth - size) / 2;
  const startY = (videoHeight - size) / 2;
  
  ctx.drawImage(video, startX, startY, size, size, 0, 0, size, size);
  
  const dataUrl = tempCanvas.toDataURL('image/png');
  capturedPhotos[currentSlotIndex] = dataUrl;
  
  // Render in slot
  const activeSlot = document.querySelector(`.photo-slot[data-slot="${currentSlotIndex}"]`);
  activeSlot.classList.remove('active-slot');
  activeSlot.innerHTML = `<img src="${dataUrl}" alt="Photo ${currentSlotIndex + 1}">`;
  
  // Apply filter to this slot if any
  if (selectedFilter !== 'none') {
    activeSlot.classList.add(`filter-${selectedFilter}`);
  }
  
  currentSlotIndex++;
  updateProgress();
  
  // Wait 2 seconds before the next photo
  if (currentSlotIndex < 6) {
    setTimeout(captureNext, 2000);
  } else {
    setTimeout(finishCaptureSession, 1000);
  }
}

// Update the progress indicators
function updateProgress() {
  progressText.textContent = `${currentSlotIndex} / 6`;
  progressDots.forEach((dot, index) => {
    dot.className = 'dot';
    if (index === currentSlotIndex && isCapturing) {
      dot.classList.add('active');
    } else if (index < currentSlotIndex) {
      dot.classList.add('filled');
    }
  });
}

// Finish the session and enable actions
function finishCaptureSession() {
  isCapturing = false;
  btnStart.disabled = false;
  btnStart.innerHTML = `<i data-lucide="play"></i> Sesi Foto Baru`;
  btnRetakeAll.classList.remove('hidden');
  actionButtonsContainer.classList.remove('disabled');
  
  // Remove all active outlines
  photoSlots.forEach(slot => slot.classList.remove('active-slot'));
  
  lucide.createIcons();
}

// --- CANVAS RENDERING (For high-res download and print) ---
function drawHeart(ctx, x, y, size) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + size / 4);
  ctx.quadraticCurveTo(x, y, x + size / 2, y);
  ctx.quadraticCurveTo(x, y, x + size, y + size / 3);
  ctx.quadraticCurveTo(x, y + size * 2/3, x + size / 2, y + size);
  ctx.quadraticCurveTo(x, y + size * 2/3, x, y + size / 3);
  ctx.quadraticCurveTo(x, y, x, y + size / 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDaisy(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ffffff';
  
  // Draw 8 petals
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.arc(0, size * 0.4, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Center
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCloud(ctx, x, y, size) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, size * 0.4, 0, Math.PI * 2);
  ctx.arc(x + size * 0.3, y - size * 0.1, size * 0.5, 0, Math.PI * 2);
  ctx.arc(x + size * 0.65, y, size * 0.35, 0, Math.PI * 2);
  ctx.arc(x + size * 0.35, y + size * 0.2, size * 0.4, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
  let rot = Math.PI / 2 * 3;
  let x = cx;
  let y = cy;
  let step = Math.PI / spikes;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    x = cx + Math.cos(rot) * outerRadius;
    y = cy + Math.sin(rot) * outerRadius;
    ctx.lineTo(x, y);
    rot += step;

    x = cx + Math.cos(rot) * innerRadius;
    y = cy + Math.sin(rot) * innerRadius;
    ctx.lineTo(x, y);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStrawberry(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  
  // Body
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.moveTo(0, -size / 2);
  ctx.bezierCurveTo(size/2, -size/2, size/2, size/3, 0, size/2);
  ctx.bezierCurveTo(-size/2, size/3, -size/2, -size/2, 0, -size/2);
  ctx.fill();
  
  // Seeds
  ctx.fillStyle = '#ffd166';
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      if ((i+j) % 2 === 0 && Math.abs(i) + Math.abs(j) < 3) {
        ctx.beginPath();
        ctx.arc(i * (size/6), j * (size/6), size*0.03, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  
  // Leaves
  ctx.fillStyle = '#70e000';
  ctx.beginPath();
  ctx.moveTo(0, -size/2);
  ctx.lineTo(size/4, -size*0.65);
  ctx.lineTo(0, -size*0.55);
  ctx.lineTo(-size/4, -size*0.65);
  ctx.closePath();
  ctx.fill();
  
  ctx.restore();
}

// Generate the final collage canvas at 1200x1800 (ratio 2:3)
function generateCollageCanvas() {
  const width = 1200;
  const height = 1800;
  
  collageCanvas.width = width;
  collageCanvas.height = height;
  const ctx = collageCanvas.getContext('2d');
  
  // 1. Draw Frame Background
  ctx.fillStyle = '#ffffff'; // Fallback
  ctx.fillRect(0, 0, width, height);
  
  if (selectedFrame === 'classic') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  } 
  else if (selectedFrame === 'hearts') {
    ctx.fillStyle = '#ffebd8';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#ff8fab';
    // Draw grid of hearts
    for (let x = 30; x < width; x += 80) {
      for (let y = 30; y < height; y += 80) {
        drawHeart(ctx, x, y, 20);
        drawHeart(ctx, x + 40, y + 40, 20);
      }
    }
  } 
  else if (selectedFrame === 'daisy') {
    ctx.fillStyle = '#a8dadc';
    ctx.fillRect(0, 0, width, height);
    for (let x = 50; x < width; x += 120) {
      for (let y = 50; y < height; y += 120) {
        drawDaisy(ctx, x, y, 25);
        drawDaisy(ctx, x + 60, y + 60, 25);
      }
    }
  } 
  else if (selectedFrame === 'clouds') {
    ctx.fillStyle = '#e8dbfc';
    ctx.fillRect(0, 0, width, height);
    for (let x = 80; x < width; x += 200) {
      for (let y = 80; y < height; y += 250) {
        drawCloud(ctx, x, y, 80);
        drawCloud(ctx, x + 100, y + 120, 60);
      }
    }
  } 
  else if (selectedFrame === 'stars') {
    ctx.fillStyle = '#1d1a39';
    ctx.fillRect(0, 0, width, height);
    const colors = ['#ffd166', '#ff758f', '#70d6ff'];
    for (let x = 40; x < width; x += 100) {
      for (let y = 40; y < height; y += 100) {
        ctx.fillStyle = colors[(x+y)%3];
        drawStar(ctx, x + Math.sin(y)*10, y + Math.cos(x)*10, 4, 15, 6);
      }
    }
  } 
  else if (selectedFrame === 'strawberry') {
    ctx.fillStyle = '#fceade';
    ctx.fillRect(0, 0, width, height);
    for (let x = 60; x < width; x += 150) {
      for (let y = 60; y < height; y += 150) {
        drawStrawberry(ctx, x, y, 35);
        drawStrawberry(ctx, x + 75, y + 75, 25);
      }
    }
  } 
  else if (selectedFrame === 'bear') {
    ctx.fillStyle = '#e6ccb2';
    ctx.fillRect(0, 0, width, height);
    // Draw cute bear patterns
    ctx.fillStyle = '#b08968';
    for (let x = 50; x < width; x += 120) {
      for (let y = 50; y < height; y += 120) {
        // Bear head circle
        ctx.beginPath();
        ctx.arc(x, y, 15, 0, Math.PI * 2);
        ctx.fill();
        // Ears
        ctx.beginPath();
        ctx.arc(x - 12, y - 12, 6, 0, Math.PI * 2);
        ctx.arc(x + 12, y - 12, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } 
  else if (selectedFrame === 'neon') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#ff007f');
    grad.addColorStop(0.5, '#7f00ff');
    grad.addColorStop(1, '#00f0ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  
  // 2. Draw the 6 Photos in 2x3 Grid
  // Layout math:
  // Total width: 1200. Total height: 1800.
  // Margins: left/right = 60, top = 60, bottom = 220 (for caption)
  // Grid size: width = 1080, height = 1520.
  // 2 columns, 3 rows.
  // Gap = 40.
  // Photo width = (1080 - 40) / 2 = 520.
  // Photo height = (1520 - 2 * 40) / 3 = 480.
  // Wait, let's make the photos perfectly square!
  // If square: photo width = 520, height = 520.
  // Let's re-calculate to fit perfectly.
  // With photo size 500x500:
  // 2 columns = 2 * 500 + 40 (gap) = 1040. Left margin = (1200 - 1040) / 2 = 80.
  // 3 rows = 3 * 500 + 2 * 40 (gap) = 1580.
  // That leaves 1800 - 1580 = 220 total vertical margin (e.g., top = 60, bottom = 160).
  // This is perfect!
  
  const photoSize = 500;
  const gap = 40;
  const startX = 80;
  const startY = 80;
  
  for (let i = 0; i < 6; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    
    const x = startX + col * (photoSize + gap);
    const y = startY + row * (photoSize + gap);
    
    // Draw white background behind photo for border effect
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 6, y - 6, photoSize + 12, photoSize + 12);
    
    // Draw Captured Photo
    const photoSrc = capturedPhotos[i];
    if (photoSrc) {
      const img = new Image();
      // We need to draw the image synchronously, but since it's a local data URL,
      // it loads instantly. We can wrap the drawing in an image onload.
      // However, to keep it clean, we can pre-load or draw it.
      // Since it's a dataURL, we can create a promise.
    } else {
      // Placeholder
      ctx.fillStyle = '#f0edf5';
      ctx.fillRect(x, y, photoSize, photoSize);
      ctx.fillStyle = '#bcadd1';
      ctx.font = 'bold 40px Fredoka';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, x + photoSize / 2, y + photoSize / 2);
    }
  }
}

// Helper to draw images with filters on canvas
function drawPhotosAndCaption(ctx, callback) {
  const photoSize = 500;
  const gap = 40;
  const startX = 80;
  const startY = 80;
  
  let loadedCount = 0;
  const images = [];
  
  // If no photos taken yet, just callback
  const activePhotos = capturedPhotos.filter(p => p !== null);
  if (activePhotos.length === 0) {
    drawCaptionText(ctx);
    if (callback) callback();
    return;
  }
  
  for (let i = 0; i < 6; i++) {
    const photoSrc = capturedPhotos[i];
    if (photoSrc) {
      const img = new Image();
      img.src = photoSrc;
      images[i] = img;
      img.onload = () => {
        loadedCount++;
        if (loadedCount === activePhotos.length) {
          // All images loaded, now draw them
          renderAll();
        }
      };
    } else {
      images[i] = null;
    }
  }
  
  function renderAll() {
    for (let i = 0; i < 6; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = startX + col * (photoSize + gap);
      const y = startY + row * (photoSize + gap);
      
      const img = images[i];
      if (img) {
        ctx.save();
        
        // Apply filter to Canvas Context if supported
        // Filter formulas:
        if (selectedFilter === 'retro') {
          ctx.filter = 'sepia(0.4) contrast(1.1) saturate(1.2) hue-rotate(-10deg)';
        } else if (selectedFilter === 'noir') {
          ctx.filter = 'grayscale(1) contrast(1.2)';
        } else if (selectedFilter === 'dreamy') {
          ctx.filter = 'saturate(1.3) contrast(0.9) brightness(1.05)';
        } else if (selectedFilter === 'warm') {
          ctx.filter = 'sepia(0.2) saturate(1.4)';
        } else if (selectedFilter === 'cyber') {
          ctx.filter = 'hue-rotate(140deg) saturate(1.8) contrast(1.2)';
        }
        
        ctx.drawImage(img, x, y, photoSize, photoSize);
        ctx.restore();
      } else {
        // Empty slot
        ctx.fillStyle = '#f0edf5';
        ctx.fillRect(x, y, photoSize, photoSize);
        ctx.fillStyle = '#bcadd1';
        ctx.font = 'bold 60px Fredoka';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 1}`, x + photoSize / 2, y + photoSize / 2);
      }
    }
    
    // Draw Caption
    drawCaptionText(ctx);
    
    if (callback) callback();
  }
}

function drawCaptionText(ctx) {
  const width = 1200;
  const height = 1800;
  const text = stripCaption.value || "CuteBooth ✨";
  
  ctx.save();
  // Text style
  if (selectedFrame === 'stars' || selectedFrame === 'neon') {
    ctx.fillStyle = '#ffffff';
  } else {
    ctx.fillStyle = '#5c537d'; // --dark
  }
  
  if (selectedFrame === 'neon') {
    ctx.shadowColor = '#ff007f';
    ctx.shadowBlur = 15;
  }
  
  ctx.font = 'bold 55px Fredoka';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height - 100);
  ctx.restore();
}

// Download Collage as PNG
function downloadCollage() {
  generateCollageCanvas();
  const ctx = collageCanvas.getContext('2d');
  
  // Render photos onto the high-res canvas
  drawPhotosAndCaption(ctx, () => {
    const dataUrl = collageCanvas.toDataURL('image/png');
    const link = document.createElement('a');
    
    // Format file name
    const dateStr = new Date().toISOString().slice(0, 10);
    link.download = `CuteBooth_${dateStr}.png`;
    link.href = dataUrl;
    link.click();
  });
}

// Print Collage
function printCollage() {
  window.print();
}

// Event Listeners
btnEnableCamera.addEventListener('click', setupCamera);
btnStart.addEventListener('click', startCaptureSession);

btnRetakeAll.addEventListener('click', () => {
  if (confirm('Apakah kamu yakin ingin mengambil ulang semua foto?')) {
    startCaptureSession();
  }
});

btnDownload.addEventListener('click', downloadCollage);
btnPrint.addEventListener('click', printCollage);

// Sync caption input on-the-fly
stripCaption.addEventListener('input', () => {
  // If we wanted to draw live to canvas, we do it here, but it's handled on save/print.
});

// Initialize App
window.addEventListener('load', async () => {
  initFrameSelector();
  initFilterSelector();
  
  // Try to setup camera on load
  const ok = await setupCamera();
  if (ok) {
    // Trigger canvas generation once just to prepare
    generateCollageCanvas();
  }
});
