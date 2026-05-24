/**
 * VitaLog Dashboard Application Controller
 * Orchestrates navigation, UI bindings, mock Qdrant canvases, SVG charts, and Lyzr reasoning.
 */

import { parseTranscript } from './parser.js';
import { store_health_log, retrieve_logs, delete_user_data, get_user_vector_collection } from './qdrant.js';
import { analyze_trends, answer_health_query } from './lyzr.js';

// Application State
let activeUser = 'user_isha';
let parsedLogData = null;
let hoveredVectorPoint = null;

// Mock data prepopulation for Isha Patel on first load
function checkAndPrepopulateData() {
  const ishaCollection = get_user_vector_collection('user_isha');
  if (ishaCollection.length === 0) {
    console.log("Prepopulating Isha's memory with historical wellness logs...");
    
    const now = new Date();
    const mockLogs = [
      {
        daysAgo: 7,
        sleep_hours: 8.0,
        sleep_quality: 8,
        mood: 8,
        energy_level: 8,
        stress_level: 3,
        meals: ["oatmeal", "banana", "chicken breast", "broccoli", "brown rice"],
        water_ml: 2000,
        exercise_type: "run",
        exercise_duration_min: 40,
        symptoms: [],
        medications: ["vitamin D 2000IU"],
        weight_kg: 62.4,
        notes: "Slept really well after exercising. Feeling great and productive.",
        raw_transcript: "I slept about 8 hours last night, sleep quality was an 8. Feeling good today, mood is 8 and energy is 8. Low stress, around 3. Drank 2 liters of water. Ran for 40 minutes and had oatmeal for breakfast, then chicken breast with broccoli and rice. Took my vitamin D."
      },
      {
        daysAgo: 6,
        sleep_hours: 7.5,
        sleep_quality: 7,
        mood: 7,
        energy_level: 7,
        stress_level: 4,
        meals: ["scrambled eggs", "avocado toast", "salmon salad", "almonds"],
        water_ml: 1800,
        exercise_type: "yoga",
        exercise_duration_min: 30,
        symptoms: [],
        medications: ["vitamin D 2000IU"],
        weight_kg: 62.3,
        notes: "Good energy, did a light evening yoga session.",
        raw_transcript: "Slept 7 and a half hours, sleep quality was fine. Energy is 7, mood is 7. Stress level is 4. Had eggs and avocado toast for breakfast and salmon salad for lunch. Did 30 minutes of yoga, drank about 1800ml of water. Took my meds."
      },
      {
        daysAgo: 5,
        sleep_hours: 6.0,
        sleep_quality: 4,
        mood: 4,
        energy_level: 4,
        stress_level: 8,
        meals: ["coffee", "donut", "pepperoni pizza", "diet soda"],
        water_ml: 500,
        exercise_type: null,
        exercise_duration_min: null,
        symptoms: ["headache", "fatigue"],
        medications: ["ibuprofen 200mg"],
        weight_kg: 62.6,
        notes: "Rough night of sleep. Deadline pressure made me stressed. Got a mild headache in the afternoon.",
        raw_transcript: "Slept terribly, only about 6 hours. Feeling tired and sluggish, mood is 4, energy is 4. Stressed about a big deadline, probably an 8. Had coffee and a donut, then pizza for dinner. Drank very little water, maybe 500ml. Got a bad headache, took some ibuprofen."
      },
      {
        daysAgo: 4,
        sleep_hours: 5.5,
        sleep_quality: 3,
        mood: 3,
        energy_level: 3,
        stress_level: 9,
        meals: ["coffee", "sandwich", "chips", "pasta"],
        water_ml: 700,
        exercise_type: null,
        exercise_duration_min: null,
        symptoms: ["fatigue", "muscle ache"],
        medications: [],
        weight_kg: 62.5,
        notes: "Consecutive bad sleep. Feeling exhausted. Stress is high.",
        raw_transcript: "Feeling a bit low today. Only got 5.5 hours of sleep, felt restless. Mood is 3, energy is 3. Extremely stressed, around a 9. Had a sandwich and chips for lunch, pasta for dinner. Drank 700ml water. Experiencing fatigue and a bit of back muscle ache. No meds."
      },
      {
        daysAgo: 3,
        sleep_hours: 8.5,
        sleep_quality: 9,
        mood: 9,
        energy_level: 9,
        stress_level: 2,
        meals: ["green smoothie", "grilled tofu wrap", "quinoa salad", "apple"],
        water_ml: 2200,
        exercise_type: "run",
        exercise_duration_min: 45,
        symptoms: [],
        medications: ["vitamin D 2000IU"],
        weight_kg: 62.2,
        notes: "Deadline finished! Slept like a baby. Energy is fully back. Felt amazing during the run.",
        raw_transcript: "Amazing day. Slept 8.5 hours, sleep quality was a 9. Mood is 9, energy is 9. Stress is back down to 2 since the project is submitted. Drank lots of water, about 2.2 liters. Ran for 45 minutes, had a green smoothie, tofu wrap and quinoa salad. Feeling fantastic."
      },
      {
        daysAgo: 2,
        sleep_hours: 8.0,
        sleep_quality: 8,
        mood: 8,
        energy_level: 8,
        stress_level: 3,
        meals: ["protein shake", "oatmeal", "chicken stir fry", "protein bar"],
        water_ml: 2000,
        exercise_type: "strength training",
        exercise_duration_min: 45,
        symptoms: [],
        medications: ["vitamin D 2000IU"],
        weight_kg: 62.1,
        notes: "Did a strength workout in the afternoon. Feels good to lift.",
        raw_transcript: "Slept about 8 hours. Sleep quality 8. Mood is 8, energy level is 8. Stress level is 3. Did strength training for 45 minutes, drank 2 liters of water. Had oatmeal, a protein shake, and chicken stir fry. Weight is 62.1 kg."
      },
      {
        daysAgo: 1,
        sleep_hours: 7.8,
        sleep_quality: 8,
        mood: 7,
        energy_level: 8,
        stress_level: 4,
        meals: ["eggs and toast", "lentil soup", "grilled salmon", "mixed berries"],
        water_ml: 2000,
        exercise_type: "walk",
        exercise_duration_min: 30,
        symptoms: [],
        medications: ["vitamin D 2000IU"],
        weight_kg: 62.2,
        notes: "Steady state energy. Walked after dinner.",
        raw_transcript: "Slept 7.8 hours, felt well rested. Energy level is 8, mood is 7. Stress level is 4. Had eggs and toast, lentil soup for lunch, and grilled salmon for dinner. Walked for 30 minutes. Drank 2 liters of water."
      }
    ];

    mockLogs.forEach(mock => {
      const logDate = new Date(now.getTime() - mock.daysAgo * 24 * 60 * 60 * 1000);
      const data = { ...mock };
      delete data.daysAgo;
      delete data.raw_transcript;
      store_health_log('user_isha', logDate.toISOString(), data);
    });
  }
}

// ----------------------------------------------------
// UI Navigation Routing
// ----------------------------------------------------
function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const panels = document.querySelectorAll('.tab-panel');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetId = item.getAttribute('data-target');
      
      // Update sidebar nav states
      navItems.forEach(nav => nav.classList.remove('active'));
      item.classList.add('active');

      // Update panel visibility
      panels.forEach(p => p.classList.remove('active'));
      const activePanel = document.getElementById(targetId);
      if (activePanel) {
        activePanel.classList.add('active');
        
        // Trigger tab-specific refresh actions
        if (targetId === 'panel-qdrant') {
          refreshQdrantPanel();
        } else if (targetId === 'panel-trends') {
          refreshTrendsPanel();
        }
      }
    });
  });
}

// ----------------------------------------------------
// User Profile Switcher
// ----------------------------------------------------
function setupProfileSelection() {
  const selector = document.getElementById('user-profile-select');
  const pageTitle = document.getElementById('page-title');
  const greetingDesc = document.getElementById('greeting-desc');

  selector.addEventListener('change', (e) => {
    activeUser = e.target.value;
    
    // Update texts depending on user
    if (activeUser === 'user_isha') {
      pageTitle.textContent = 'Voice Companion';
      greetingDesc.textContent = 'Welcome back, Isha! How are you feeling today?';
    } else {
      pageTitle.textContent = 'Guest Dashboard';
      greetingDesc.textContent = 'Welcome! Start recording your voice transcripts below.';
    }

    // Reset temporary states
    parsedLogData = null;
    document.getElementById('parser-review-card').style.display = 'none';
    document.getElementById('voice-transcript-input').value = '';
    
    // Clear chat histories
    const chatHistoryBox = document.getElementById('chat-history-box');
    chatHistoryBox.innerHTML = `
      <div class="chat-message agent">
        Hello! I'm VitaLog. Ask me anything about your logged health history (e.g. "How has my sleep been?" or "What do I eat when stressed?").
      </div>
    `;

    // Recalculate streak
    updateStreakDisplay();
    
    // Refresh current view if applicable
    const activePanel = document.querySelector('.tab-panel.active');
    if (activePanel.id === 'panel-qdrant') {
      refreshQdrantPanel();
    } else if (activePanel.id === 'panel-trends') {
      refreshTrendsPanel();
    }
  });
}

// Compute and show active streak based on consecutive days logged
function updateStreakDisplay() {
  const collection = get_user_vector_collection(activeUser);
  const streakCountSpan = document.getElementById('streak-count');
  
  if (collection.length === 0) {
    streakCountSpan.textContent = '0 days streak';
    return;
  }

  // Get list of unique dates logged (YYYY-MM-DD local format)
  const uniqueDates = Array.from(new Set(collection.map(pt => {
    return new Date(pt.payload.timestamp).toISOString().split('T')[0];
  }))).sort((a, b) => new Date(b) - new Date(a)); // Descending order (newest first)

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterdayStr = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  // If the newest log is older than yesterday, the streak is broken
  if (uniqueDates[0] !== todayStr && uniqueDates[0] !== yesterdayStr) {
    streakCountSpan.textContent = '0 days streak';
    return;
  }

  let streak = 1;
  let currentDate = new Date(uniqueDates[0]);

  for (let i = 1; i < uniqueDates.length; i++) {
    const nextDate = new Date(uniqueDates[i]);
    const diffTime = Math.abs(currentDate - nextDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      streak++;
      currentDate = nextDate;
    } else if (diffDays > 1) {
      break; // Streak broken
    }
  }

  streakCountSpan.textContent = `${streak} day${streak > 1 ? 's' : ''} streak!`;
  if (streak >= 7) {
    streakCountSpan.parentElement.title = "Awesome consistency! 7+ days logged!";
  }
}

// ----------------------------------------------------
// Theme Toggle Logic (Light / Dark)
// ----------------------------------------------------
function setupThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  
  // Read preference from storage or check system settings
  const storedTheme = localStorage.getItem('vitalog_theme');
  if (storedTheme === 'light' || storedTheme === 'dark') {
    document.documentElement.className = storedTheme;
  }

  btn.addEventListener('click', () => {
    let currentTheme = document.documentElement.className;
    let newTheme = 'dark';
    
    if (currentTheme === 'dark') {
      newTheme = 'light';
    } else if (currentTheme === 'light') {
      newTheme = 'dark';
    } else {
      // Fallback matching system settings
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      newTheme = prefersDark ? 'light' : 'dark';
    }
    
    document.documentElement.className = newTheme;
    localStorage.setItem('vitalog_theme', newTheme);
  });
}

// ----------------------------------------------------
// Voice Entry Panel Handlers
// ----------------------------------------------------
function setupVoiceLogger() {
  const textarea = document.getElementById('voice-transcript-input');
  const parseBtn = document.getElementById('btn-parse-transcript');
  const clearBtn = document.getElementById('btn-clear-transcript');
  const reviewCard = document.getElementById('parser-review-card');
  const reviewForm = document.getElementById('metrics-review-form');
  const cancelSaveBtn = document.getElementById('btn-cancel-save');
  const confirmToast = document.getElementById('parse-confirm-toast');
  const confirmText = document.getElementById('parse-confirm-text');

  // Simulator Templates
  document.getElementById('tpl-good-day').addEventListener('click', () => {
    textarea.value = "I slept about 8 hours. Sleep was really good. Mood is 8 and energy is 8. Low stress, around 2. Had oatmeal and a banana for breakfast, and salmon with salad for dinner. Drank 2 liters of water. Ran for 35 minutes and felt great.";
    reviewCard.style.display = 'none';
  });

  document.getElementById('tpl-bad-day').addEventListener('click', () => {
    textarea.value = "Slept poorly, maybe 5 hours of sleep. Feel very tired, mood is 3, energy is 3. Stressed about a project, stress level is 8. Got a bad headache. Took ibuprofen. Had pizza for dinner, only drank about 600ml of water. No exercise.";
    reviewCard.style.display = 'none';
  });

  document.getElementById('tpl-normal-day').addEventListener('click', () => {
    textarea.value = "Feeling a bit low today. Got about 6 hours of sleep. Mood and energy are both 4. Moderate stress, around 5. Walked for 20 minutes. Had eggs and toast. Drank a liter of water.";
    reviewCard.style.display = 'none';
  });

  clearBtn.addEventListener('click', () => {
    textarea.value = '';
    reviewCard.style.display = 'none';
  });

  cancelSaveBtn.addEventListener('click', () => {
    reviewCard.style.display = 'none';
    parsedLogData = null;
  });

  parseBtn.addEventListener('click', () => {
    const transcript = textarea.value.trim();
    if (!transcript) {
      alert("Please enter a voice transcript to parse.");
      return;
    }

    // Call parser
    parsedLogData = parseTranscript(transcript);

    // Populate review inputs
    document.getElementById('review-sleep-hours').value = parsedLogData.sleep_hours || '';
    document.getElementById('review-sleep-quality').value = parsedLogData.sleep_quality || '';
    document.getElementById('review-mood').value = parsedLogData.mood || '';
    document.getElementById('review-energy-level').value = parsedLogData.energy_level || '';
    document.getElementById('review-stress-level').value = parsedLogData.stress_level || '';
    document.getElementById('review-water-ml').value = parsedLogData.water_ml || '';
    document.getElementById('review-exercise-type').value = parsedLogData.exercise_type || '';
    document.getElementById('review-exercise-duration').value = parsedLogData.exercise_duration_min || '';
    document.getElementById('review-weight').value = parsedLogData.weight_kg || '';
    
    document.getElementById('review-meals').value = parsedLogData.meals ? parsedLogData.meals.join(', ') : '';
    document.getElementById('review-symptoms').value = parsedLogData.symptoms ? parsedLogData.symptoms.join(', ') : '';
    document.getElementById('review-meds').value = parsedLogData.medications ? parsedLogData.medications.join(', ') : '';
    document.getElementById('review-notes').value = parsedLogData.notes || '';

    // Show the card
    reviewCard.style.display = 'flex';
    reviewCard.scrollIntoView({ behavior: 'smooth' });
  });

  reviewForm.addEventListener('submit', (e) => {
    e.preventDefault();

    if (!parsedLogData) return;

    // Grab values from inputs to update finalized data
    const finalizedData = {
      sleep_hours: document.getElementById('review-sleep-hours').value ? parseFloat(document.getElementById('review-sleep-hours').value) : null,
      sleep_quality: document.getElementById('review-sleep-quality').value ? parseInt(document.getElementById('review-sleep-quality').value, 10) : null,
      mood: document.getElementById('review-mood').value ? parseInt(document.getElementById('review-mood').value, 10) : null,
      energy_level: document.getElementById('review-energy-level').value ? parseInt(document.getElementById('review-energy-level').value, 10) : null,
      stress_level: document.getElementById('review-stress-level').value ? parseInt(document.getElementById('review-stress-level').value, 10) : null,
      water_ml: document.getElementById('review-water-ml').value ? parseInt(document.getElementById('review-water-ml').value, 10) : null,
      exercise_type: document.getElementById('review-exercise-type').value.trim() || null,
      exercise_duration_min: document.getElementById('review-exercise-duration').value ? parseInt(document.getElementById('review-exercise-duration').value, 10) : null,
      weight_kg: document.getElementById('review-weight').value ? parseFloat(document.getElementById('review-weight').value) : null,
      
      meals: document.getElementById('review-meals').value.split(',').map(m => m.trim()).filter(Boolean),
      symptoms: document.getElementById('review-symptoms').value.split(',').map(s => s.trim()).filter(Boolean),
      medications: document.getElementById('review-meds').value.split(',').map(m => m.trim()).filter(Boolean),
      notes: document.getElementById('review-notes').value.trim(),
      raw_transcript: parsedLogData.raw_transcript
    };

    // 1. SAFETY BOUNDARY: Check for severe symptoms
    const severeSymptomsFound = finalizedData.symptoms.filter(sym => 
      ["chest pain", "shortness of breath", "severe fatigue", "difficulty breathing", "heart palpitations"].includes(sym.toLowerCase())
    );

    if (severeSymptomsFound.length > 0) {
      const warnDialog = document.getElementById('symptom-warning-dialog');
      const warnText = document.getElementById('symptom-warning-text');
      
      warnText.textContent = `You logged: ${severeSymptomsFound.join(', ')}.`;
      warnDialog.showModal();
    }

    // 2. Write to Qdrant
    store_health_log(activeUser, new Date().toISOString(), finalizedData);

    // 3. Confirm feedback (1-2 warm sentences)
    const sleepSummary = finalizedData.sleep_hours ? `${finalizedData.sleep_hours} hours of sleep` : "sleep unrecorded";
    const moodSummary = finalizedData.mood ? `mood at ${finalizedData.mood}` : "mood unrecorded";
    const symptomSummary = finalizedData.symptoms.length > 0 ? `, noting symptoms of ${finalizedData.symptoms.join(' and ')}` : "";

    confirmText.textContent = `Logged! ${sleepSummary}, ${moodSummary}${symptomSummary}. I've saved this entry securely in your private memory.`;
    confirmToast.style.display = 'block';
    
    // Clear forms and hide card
    textarea.value = '';
    reviewCard.style.display = 'none';
    parsedLogData = null;

    updateStreakDisplay();

    // Auto hide toast after 6 seconds
    setTimeout(() => {
      confirmToast.style.display = 'none';
    }, 6000);
  });

  // Handle Close of Safety Dialog
  document.getElementById('btn-warn-close').addEventListener('click', () => {
    document.getElementById('symptom-warning-dialog').close();
  });
}

// ----------------------------------------------------
// TAB 2: QDRANT PANEL & VECTOR CANVAS
// ----------------------------------------------------
function refreshQdrantPanel() {
  renderVectorScatterPlot();
  populateQdrantTable();
}

function renderVectorScatterPlot() {
  const canvas = document.getElementById('vector-scatter-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  
  // Set dimensions based on client sizes to support Retina screens
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  const width = rect.width;
  const height = rect.height;

  // Clear Canvas
  ctx.clearRect(0, 0, width, height);

  // Retrieve User Vector points
  const points = get_user_vector_collection(activeUser);

  // Draw Grid Lines
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-border-glass').trim() || 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  
  // X-Axis (Mood) - Centered horizontally
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  // Y-Axis (Energy) - Centered vertically
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);
  ctx.stroke();

  // Axis Labels
  ctx.font = '500 10px sans-serif';
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-text-tertiary').trim() || '#888';
  
  ctx.fillText('Mood (+) →', width - 70, height / 2 - 8);
  ctx.fillText('← Mood (-)', 10, height / 2 - 8);
  
  ctx.save();
  ctx.translate(width / 2 + 12, 20);
  ctx.fillText('Energy (+) ↑', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(width / 2 + 12, height - 10);
  ctx.fillText('Energy (-) ↓', 0, 0);
  ctx.restore();

  // Draw Points
  const margin = 40;
  const plotWidth = width - margin * 2;
  const plotHeight = height - margin * 2;

  points.forEach(pt => {
    const vx = pt.vector[0]; // [-1, 1]
    const vy = pt.vector[1]; // [-1, 1]

    // Map to Canvas space
    const cx = width / 2 + vx * (plotWidth / 2);
    const cy = height / 2 - vy * (plotHeight / 2); // Invert Y for canvas coordinate system

    // Assign color depending on metrics
    let color = 'hsl(var(--color-indigo-base) 70% 65%)'; // Indigo default
    if (pt.payload.mood !== null) {
      if (pt.payload.mood >= 7) {
        color = 'hsl(var(--color-teal-base) 75% 45%)'; // Vibrant Teal
      } else if (pt.payload.mood <= 4) {
        color = 'hsl(var(--color-rose-base) 85% 50%)'; // Red
      }
    }

    // Outer glow for points
    ctx.shadowBlur = 10;
    ctx.shadowColor = color;

    // Draw Point Circle
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Check hover proximity
    if (hoveredVectorPoint && hoveredVectorPoint.id === pt.id) {
      // Draw selection ring
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });

  // Reset shadow for subsequent drawings
  ctx.shadowBlur = 0;

  // Draw Tooltip if hovering
  if (hoveredVectorPoint) {
    const vx = hoveredVectorPoint.vector[0];
    const vy = hoveredVectorPoint.vector[1];
    const cx = width / 2 + vx * (plotWidth / 2);
    const cy = height / 2 - vy * (plotHeight / 2);

    const payload = hoveredVectorPoint.payload;
    const dateStr = new Date(payload.timestamp).toLocaleDateString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'});

    const tooltipText = [
      `Date: ${dateStr}`,
      `Sleep: ${payload.sleep_hours || '--'}h (Q: ${payload.sleep_quality || '--'})`,
      `Mood: ${payload.mood || '--'}/10 | Energy: ${payload.energy_level || '--'}/10`,
      `Text: "${payload.raw_transcript.slice(0, 45)}..."`
    ];

    // Measure text width for dimensions
    ctx.font = '11px sans-serif';
    let textWidth = 120;
    tooltipText.forEach(t => {
      const w = ctx.measureText(t).width;
      if (w > textWidth) textWidth = w;
    });

    const tooltipWidth = textWidth + 16;
    const tooltipHeight = tooltipText.length * 15 + 10;
    
    // Positioning tooltip above the point
    let tx = cx - tooltipWidth / 2;
    let ty = cy - tooltipHeight - 15;

    // Boundary checking
    if (tx < 5) tx = 5;
    if (tx + tooltipWidth > width - 5) tx = width - tooltipWidth - 5;
    if (ty < 5) ty = cy + 15; // flip down

    // Draw box
    ctx.fillStyle = 'rgba(15, 20, 30, 0.95)';
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1;
    
    // Round rectangle
    ctx.beginPath();
    ctx.roundRect(tx, ty, tooltipWidth, tooltipHeight, 8);
    ctx.fill();
    ctx.stroke();

    // Draw text inside box
    ctx.fillStyle = '#fff';
    tooltipText.forEach((textLine, idx) => {
      // Subdued color for transcript snippet
      if (idx === tooltipText.length - 1) {
        ctx.fillStyle = '#aaa';
        ctx.font = 'italic 10px sans-serif';
      } else if (idx === 0) {
        ctx.fillStyle = 'hsl(var(--color-teal-base) 75% 45%)';
        ctx.font = 'bold 11px sans-serif';
      } else {
        ctx.fillStyle = '#fff';
        ctx.font = '11px sans-serif';
      }
      ctx.fillText(textLine, tx + 8, ty + 18 + idx * 15);
    });
  }
}

// Mouse move tracking over vector canvas to handle hovers
function setupVectorCanvasInteractions() {
  const canvas = document.getElementById('vector-scatter-canvas');
  if (!canvas) return;

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const width = rect.width;
    const height = rect.height;

    const margin = 40;
    const plotWidth = width - margin * 2;
    const plotHeight = height - margin * 2;

    const points = get_user_vector_collection(activeUser);
    let match = null;

    for (const pt of points) {
      const vx = pt.vector[0];
      const vy = pt.vector[1];
      const cx = width / 2 + vx * (plotWidth / 2);
      const cy = height / 2 - vy * (plotHeight / 2);

      // Distance checking
      const dist = Math.sqrt((cx - mx) ** 2 + (cy - my) ** 2);
      if (dist < 10) {
        match = pt;
        break;
      }
    }

    if (match !== hoveredVectorPoint) {
      hoveredVectorPoint = match;
      canvas.style.cursor = match ? 'pointer' : 'default';
      renderVectorScatterPlot();
    }
  });

  // Redraw when screen sizes shift
  window.addEventListener('resize', () => {
    const activePanel = document.querySelector('.tab-panel.active');
    if (activePanel && activePanel.id === 'panel-qdrant') {
      renderVectorScatterPlot();
    }
  });
}

function populateQdrantTable() {
  const body = document.getElementById('qdrant-records-body');
  if (!body) return;

  const points = get_user_vector_collection(activeUser);

  if (points.length === 0) {
    body.innerHTML = `<tr><td colspan="8" class="text-center" style="color: var(--color-text-tertiary);">No records found. Parse a voice transcript above to write logs.</td></tr>`;
    return;
  }

  body.innerHTML = points.map(pt => {
    const payload = pt.payload;
    const dateStr = new Date(payload.timestamp).toLocaleDateString(undefined, {
      month: 'short', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit'
    });

    const sleep = payload.sleep_hours ? `${payload.sleep_hours}h (Q:${payload.sleep_quality || '-'})` : '--';
    const mood = payload.mood ? `${payload.mood}/10` : '--';
    const energy = payload.energy_level ? `${payload.energy_level}/10` : '--';
    const stress = payload.stress_level ? `${payload.stress_level}/10` : '--';
    
    const symptoms = payload.symptoms.length > 0 
      ? payload.symptoms.map(s => `<span style="background: rgba(231,76,60,0.1); color: var(--color-danger); font-size: 0.75rem; padding: 0.1rem 0.4rem; border-radius: 4px; display: inline-block; margin: 2px;">${s}</span>`).join('')
      : '--';

    const meals = payload.meals.length > 0 
      ? payload.meals.map(m => `<span style="background: var(--color-bg-glass-subtle); font-size: 0.75rem; padding: 0.1rem 0.4rem; border-radius: 4px; display: inline-block; margin: 2px;">${m}</span>`).join('')
      : '--';

    return `
      <tr>
        <td><strong>${dateStr}</strong></td>
        <td>${sleep}</td>
        <td>${mood}</td>
        <td>${energy}</td>
        <td>${stress}</td>
        <td>${symptoms}</td>
        <td>${meals}</td>
        <td style="font-size: 0.8rem; color: var(--color-text-secondary); max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${payload.embedding_source}">
          ${payload.embedding_source}
        </td>
      </tr>
    `;
  }).join('');
}

// ----------------------------------------------------
// Chat & Semantic Query Handler
// ----------------------------------------------------
function setupChatInterface() {
  const form = document.getElementById('chat-input-form');
  const input = document.getElementById('chat-input-field');
  const chatHistory = document.getElementById('chat-history-box');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    // Append User message
    const userMsg = document.createElement('div');
    userMsg.className = 'chat-message user';
    userMsg.textContent = text;
    chatHistory.appendChild(userMsg);
    
    // Clear Input
    input.value = '';
    chatHistory.scrollTop = chatHistory.scrollHeight;

    // Thinking state loading message
    const thinkingMsg = document.createElement('div');
    thinkingMsg.className = 'chat-message agent-thinking';
    thinkingMsg.textContent = 'Lyzr Reasoning Engine querying memory...';
    chatHistory.appendChild(thinkingMsg);
    chatHistory.scrollTop = chatHistory.scrollHeight;

    // Timeout reasoning animation
    setTimeout(() => {
      // Remove thinking state
      chatHistory.removeChild(thinkingMsg);

      // Call reasoning engine
      const response = answer_health_query(activeUser, text);

      // Append Agent message
      const agentMsg = document.createElement('div');
      agentMsg.className = 'chat-message agent';
      agentMsg.textContent = response;

      // Handle safety warning stylings in response
      if (response.includes("healthcare professional")) {
        agentMsg.style.borderColor = 'var(--color-danger)';
        agentMsg.style.background = 'light-dark(rgba(231,76,60,0.05), rgba(231,76,60,0.1))';
      }

      chatHistory.appendChild(agentMsg);
      chatHistory.scrollTop = chatHistory.scrollHeight;
    }, 850);
  });
}

// ----------------------------------------------------
// TAB 3: TRENDS PANEL, SVG CHARTS & LYZR INSIGHTS
// ----------------------------------------------------
function refreshTrendsPanel() {
  const analysis = analyze_trends(activeUser);

  // Update Mini Metric cards
  document.getElementById('trend-val-sleep').textContent = analysis.totalPoints ? `${analysis.metrics.avgSleep}h` : '--';
  document.getElementById('trend-val-mood').textContent = analysis.totalPoints ? `${analysis.metrics.avgMood}` : '--';
  document.getElementById('trend-val-energy').textContent = analysis.totalPoints ? `${analysis.metrics.avgEnergy}` : '--';
  document.getElementById('trend-val-stress').textContent = analysis.totalPoints ? `${analysis.metrics.avgStress}` : '--';
  document.getElementById('trend-val-water').textContent = analysis.totalPoints ? `${analysis.metrics.avgWater}ml` : '--';

  // Render Lyzr Insights list
  const insightsBox = document.getElementById('lyzr-insights-container');
  if (analysis.totalPoints === 0) {
    insightsBox.innerHTML = `
      <div class="insight-bubble neutral">
        <h4>No Data Points Stored</h4>
        <p>Record your voice transcripts under the 'Log Voice Entry' panel to initialize Lyzr correlation systems.</p>
      </div>
    `;
  } else {
    insightsBox.innerHTML = analysis.insights.map(ins => `
      <div class="insight-bubble ${ins.type}">
        <h4>${ins.title}</h4>
        <p>${ins.text}</p>
      </div>
    `).join('');
    
    if (analysis.isPreliminary) {
      insightsBox.innerHTML += `
        <div class="insight-bubble warning">
          <h4>Status Notice</h4>
          <p>Lyzr: Certain indicators labeled 'preliminary — based on limited data'. Add more entries to unlock advanced correlation matrices.</p>
        </div>
      `;
    }
  }

  // Draw SVG Trend line charts
  renderTrendSVGChart();
}

function renderTrendSVGChart() {
  const svg = document.getElementById('trend-svg-chart');
  if (!svg) return;

  // Clear previous elements
  svg.innerHTML = '';

  // Get raw records (max 10 points), reversed to show chronologically from left to right
  const rawPoints = retrieve_logs(activeUser, "", 10);
  const data = [...rawPoints].reverse().map(pt => pt.payload);

  if (data.length < 2) {
    // Show empty prompt inside chart
    const textNode = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    textNode.setAttribute('x', '50%');
    textNode.setAttribute('y', '50%');
    textNode.setAttribute('text-anchor', 'middle');
    textNode.setAttribute('fill', 'var(--color-text-tertiary)');
    textNode.textContent = 'Record at least 2 logs to visualize sleep & mood trends.';
    svg.appendChild(textNode);
    return;
  }

  // Dimension setup
  const width = svg.clientWidth || 400;
  const height = svg.clientHeight || 200;
  const paddingLeft = 40;
  const paddingRight = 40;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const n = data.length;

  // Ranges
  // Y-axis for sleep: 0 to 12
  const maxSleep = 12;
  // Y-axis for mood: 0 to 10
  const maxMood = 10;

  // Grid background
  for (let i = 0; i <= 4; i++) {
    const yVal = i * 2.5; // sleep level scale
    const cy = paddingTop + chartHeight - (yVal / maxSleep) * chartHeight;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', paddingLeft);
    line.setAttribute('y1', cy);
    line.setAttribute('x2', width - paddingRight);
    line.setAttribute('y2', cy);
    line.setAttribute('stroke', 'var(--color-border-glass)');
    line.setAttribute('stroke-dasharray', '4, 4');
    svg.appendChild(line);

    // Label Sleep (Left Y-axis)
    const lblSleep = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lblSleep.setAttribute('x', paddingLeft - 10);
    lblSleep.setAttribute('y', cy + 4);
    lblSleep.setAttribute('text-anchor', 'end');
    lblSleep.setAttribute('font-size', '9px');
    lblSleep.setAttribute('fill', 'var(--color-text-tertiary)');
    lblSleep.textContent = `${(yVal).toFixed(0)}h`;
    svg.appendChild(lblSleep);

    // Label Mood (Right Y-axis)
    const moodVal = i * 2.5; // mood level scale 0 to 10
    const lblMood = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lblMood.setAttribute('x', width - paddingRight + 10);
    lblMood.setAttribute('y', cy + 4);
    lblMood.setAttribute('text-anchor', 'start');
    lblMood.setAttribute('font-size', '9px');
    lblMood.setAttribute('fill', 'var(--color-text-tertiary)');
    lblMood.textContent = `${moodVal.toFixed(0)}`;
    svg.appendChild(lblMood);
  }

  // Plotting data coordinates
  const pointsMood = [];
  const barWidth = Math.min(25, (chartWidth / n) * 0.4);

  data.forEach((log, index) => {
    const cx = paddingLeft + (index / (n - 1)) * chartWidth;
    const date = new Date(log.timestamp);
    const dateLabel = date.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});

    // 1. Draw Sleep Bars (Left Y-axis scale: 0 to 12)
    if (log.sleep_hours !== null) {
      const barHeight = (log.sleep_hours / maxSleep) * chartHeight;
      const rx = cx - barWidth / 2;
      const ry = paddingTop + chartHeight - barHeight;

      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', rx);
      rect.setAttribute('y', ry);
      rect.setAttribute('width', barWidth);
      rect.setAttribute('height', barHeight);
      rect.setAttribute('rx', '4'); // squircle rounded corners
      rect.setAttribute('fill', 'hsl(var(--color-teal-base) 75% 45% / 0.7)');
      svg.appendChild(rect);
    }

    // 2. Map Mood coordinates (Right Y-axis scale: 0 to 10)
    if (log.mood !== null) {
      const cy = paddingTop + chartHeight - (log.mood / maxMood) * chartHeight;
      pointsMood.push({ x: cx, y: cy, value: log.mood });
    }

    // X-Axis Labels (Dates)
    const lblX = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    lblX.setAttribute('x', cx);
    lblX.setAttribute('y', height - 8);
    lblX.setAttribute('text-anchor', 'middle');
    lblX.setAttribute('font-size', '9px');
    lblX.setAttribute('fill', 'var(--color-text-secondary)');
    lblX.textContent = dateLabel;
    svg.appendChild(lblX);
  });

  // Draw Mood Line path
  if (pointsMood.length >= 2) {
    let pathD = '';
    pointsMood.forEach((p, idx) => {
      pathD += `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`;
    });

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathD);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'hsl(var(--color-indigo-base) 70% 65%)');
    path.setAttribute('stroke-width', '3');
    path.setAttribute('stroke-linecap', 'round');
    svg.appendChild(path);

    // Draw Mood dots
    pointsMood.forEach(p => {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', p.x);
      circle.setAttribute('cy', p.y);
      circle.setAttribute('r', '4.5');
      circle.setAttribute('fill', 'var(--color-bg-app)');
      circle.setAttribute('stroke', 'hsl(var(--color-indigo-base) 70% 65%)');
      circle.setAttribute('stroke-width', '2');
      svg.appendChild(circle);
    });
  }
}

// ----------------------------------------------------
// TAB 4: PRIVACY / SETTINGS UTILITIES
// ----------------------------------------------------
function setupPrivacySettings() {
  const exportBtn = document.getElementById('btn-export-data');
  const deleteBtn = document.getElementById('btn-delete-data');
  
  const delDialog = document.getElementById('delete-confirm-dialog');
  const delCancel = document.getElementById('btn-del-cancel');
  const delConfirm = document.getElementById('btn-del-confirm');

  // Export payloads as JSON
  exportBtn.addEventListener('click', () => {
    const points = get_user_vector_collection(activeUser);
    if (points.length === 0) {
      alert("No data payloads to export. Record some logs first!");
      return;
    }

    const dataStr = JSON.stringify(points, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `vitalog_payloads_${activeUser}.json`;
    document.body.appendChild(a);
    a.click();
    
    // Clean up
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  // Wipe Data Dialog Interactions
  deleteBtn.addEventListener('click', () => {
    delDialog.showModal();
  });

  delCancel.addEventListener('click', () => {
    delDialog.close();
  });

  delConfirm.addEventListener('click', () => {
    delete_user_data(activeUser);
    delDialog.close();
    
    // Reset view
    alert("Your private data collection has been successfully deleted.");
    updateStreakDisplay();
    
    // Switch to Log view to let them start clean
    document.getElementById('nav-log-tab').click();
  });
}

// ----------------------------------------------------
// INITIALIZATION
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialise mock collection data
  checkAndPrepopulateData();

  // 2. Navigation Routing
  setupNavigation();

  // 3. Profiles selectors
  setupProfileSelection();

  // 4. Color Theme Toggle
  setupThemeToggle();

  // 5. Omi Voice logger setup
  setupVoiceLogger();

  // 6. Qdrant interactive scatter plot setup
  setupVectorCanvasInteractions();

  // 7. Chat queries
  setupChatInterface();

  // 8. Privacy exports & wipe triggers
  setupPrivacySettings();

  // 9. Initialise home layouts
  updateStreakDisplay();
});
