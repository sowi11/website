let decks = JSON.parse(localStorage.getItem('studyforge_decks')) || {};
let currentDeckName = Object.keys(decks)[0] || null;
let currentCards = [];
let cardIndex = 0;
let masteredSet = new Set();

// Quiz state
let quizQuestions = [];
let quizIndex = 0;
let quizScore = 0;
let quizResults = [];

// Match game state
let selectedTile = null;
let matchedPairs = 0;
let totalPairs = 0;
let matchStartTime = 0;
let matchTimerInterval = null;

// Pomodoro state
let pomoSeconds = 25 * 60;
let pomoInterval = null;

function init() {
  renderDeckPills();
  if (currentDeckName && decks[currentDeckName]) {
    selectDeck(currentDeckName);
    switchMode('flashcards', document.getElementById('tab-flashcards'));
  } else {
    showEmptyState();
  }
}

function showEmptyState() {
  currentDeckName = null;
  currentCards = [];
  document.getElementById('emptyStateBanner').classList.remove('hidden');
  document.getElementById('deleteDeckBtn').classList.add('hidden');
  switchMode('create', document.getElementById('tab-create'));
}

function saveDecksToStorage() {
  localStorage.setItem('studyforge_decks', JSON.stringify(decks));
}

function renderDeckPills() {
  const bar = document.getElementById('deckBar');
  bar.innerHTML = '';
  Object.keys(decks).forEach(name => {
    const btn = document.createElement('button');
    btn.className = `deck-pill ${name === currentDeckName ? 'active' : ''}`;
    btn.textContent = `${name} (${decks[name].length})`;
    btn.onclick = () => {
      selectDeck(name);
      switchMode('flashcards', document.getElementById('tab-flashcards'));
    };
    bar.appendChild(btn);
  });
}

function selectDeck(name) {
  currentDeckName = name;
  currentCards = [...decks[name]];
  cardIndex = 0;
  masteredSet.clear();
  document.getElementById('emptyStateBanner').classList.add('hidden');
  document.getElementById('deleteDeckBtn').classList.remove('hidden');
  renderDeckPills();
  updateFlashcard();
  startQuiz();
  startMatchGame();
}

function switchMode(mode, btn) {
  if (!currentDeckName && mode !== 'create') {
    alert('Please create a deck first!');
    return;
  }
  document.querySelectorAll('.mode-panel').forEach(p => p.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`mode-${mode}`).classList.remove('hidden');
  if (btn) btn.classList.add('active');

  if (mode === 'quiz') startQuiz();
  if (mode === 'match') startMatchGame();
}

// --- FLASHCARDS ---
function updateFlashcard() {
  if (!currentCards.length) return;
  const inner = document.getElementById('flashcardInner');
  inner.classList.remove('flipped');
  const card = currentCards[cardIndex];
  document.getElementById('cardFront').textContent = card.term;
  document.getElementById('cardBack').textContent = card.def;
  document.getElementById('cardCounter').textContent = `Card ${cardIndex + 1} of ${currentCards.length}`;
  document.getElementById('masteredCount').textContent = `Mastered: ${masteredSet.size} / ${currentCards.length}`;
  document.getElementById('masterBtn').textContent = masteredSet.has(cardIndex) ? '★ Mastered' : '☆ Mark Mastered';
}

function flipCard() {
  document.getElementById('flashcardInner').classList.toggle('flipped');
}

function nextCard() {
  cardIndex = (cardIndex + 1) % currentCards.length;
  updateFlashcard();
}

function prevCard() {
  cardIndex = (cardIndex - 1 + currentCards.length) % currentCards.length;
  updateFlashcard();
}

function shuffleDeck() {
  currentCards.sort(() => Math.random() - 0.5);
  cardIndex = 0;
  masteredSet.clear();
  updateFlashcard();
}

function toggleMastered() {
  if (masteredSet.has(cardIndex)) masteredSet.delete(cardIndex);
  else masteredSet.add(cardIndex);
  updateFlashcard();
}

document.addEventListener('keydown', (e) => {
  if (document.getElementById('mode-flashcards').classList.contains('hidden')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Space') { e.preventDefault(); flipCard(); }
  if (e.code === 'ArrowRight') nextCard();
  if (e.code === 'ArrowLeft') prevCard();
});

// --- MULTIPLE CHOICE QUIZ ---
function startQuiz() {
  if (!currentCards.length) return;
  document.getElementById('quizActive').classList.remove('hidden');
  document.getElementById('quizSummary').classList.add('hidden');
  quizIndex = 0;
  quizScore = 0;
  quizResults = [];

  const shuffled = [...currentCards].sort(() => Math.random() - 0.5);
  quizQuestions = shuffled.map(item => {
    const distractors = currentCards
      .filter(c => c.term !== item.term)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(c => c.def);

    const options = [...distractors, item.def].sort(() => Math.random() - 0.5);
    return {
      term: item.term,
      correctDef: item.def,
      options
    };
  });

  renderQuizQuestion();
}

function renderQuizQuestion() {
  const q = quizQuestions[quizIndex];
  document.getElementById('quizProgress').textContent = `Question ${quizIndex + 1} of ${quizQuestions.length}`;
  document.getElementById('quizScore').textContent = `Score: ${quizScore}`;
  document.getElementById('quizPrompt').textContent = `Which definition best describes "${q.term}"?`;
  document.getElementById('quizNextBtn').classList.add('hidden');

  const optsDiv = document.getElementById('quizOptions');
  optsDiv.innerHTML = '';
  q.options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.textContent = opt;
    btn.onclick = () => selectQuizAnswer(opt, btn);
    optsDiv.appendChild(btn);
  });
}

function selectQuizAnswer(chosen, btn) {
  const q = quizQuestions[quizIndex];
  const allBtns = document.querySelectorAll('#quizOptions .option-btn');
  allBtns.forEach(b => b.disabled = true);

  const isCorrect = chosen === q.correctDef;
  if (isCorrect) {
    btn.classList.add('correct');
    quizScore++;
  } else {
    btn.classList.add('wrong');
    allBtns.forEach(b => {
      if (b.textContent === q.correctDef) b.classList.add('correct');
    });
  }

  quizResults.push({ term: q.term, correctDef: q.correctDef, chosen, isCorrect });
  document.getElementById('quizScore').textContent = `Score: ${quizScore}`;
  document.getElementById('quizNextBtn').classList.remove('hidden');
}

function nextQuizQuestion() {
  quizIndex++;
  if (quizIndex < quizQuestions.length) {
    renderQuizQuestion();
  } else {
    showQuizSummary();
  }
}

function showQuizSummary() {
  document.getElementById('quizActive').classList.add('hidden');
  document.getElementById('quizSummary').classList.remove('hidden');
  const pct = Math.round((quizScore / quizQuestions.length) * 100);
  document.getElementById('finalScoreText').textContent = `Final Score: ${quizScore} / ${quizQuestions.length} (${pct}%)`;

  const breakdown = document.getElementById('reviewBreakdown');
  breakdown.innerHTML = quizResults.map(r => `
    <div class="review-item ${r.isCorrect ? 'passed' : ''}">
      <strong>${r.isCorrect ? '✅' : '❌'} ${r.term}</strong><br/>
      <span style="font-size: 0.9rem; color: var(--text-muted);">Correct Answer: ${r.correctDef}</span>
    </div>
  `).join('');
}

// --- MATCH-THE-PAIRS GAME ---
function startMatchGame() {
  if (!currentCards.length) return;
  clearInterval(matchTimerInterval);
  document.getElementById('matchWinMsg').classList.add('hidden');
  selectedTile = null;
  matchedPairs = 0;

  const subset = [...currentCards].sort(() => Math.random() - 0.5).slice(0, 6);
  totalPairs = subset.length;

  const tiles = [];
  subset.forEach((item, idx) => {
    tiles.push({ pairId: idx, text: item.term, type: 'term' });
    tiles.push({ pairId: idx, text: item.def, type: 'def' });
  });
  tiles.sort(() => Math.random() - 0.5);

  const grid = document.getElementById('matchGrid');
  grid.innerHTML = '';
  tiles.forEach(tile => {
    const div = document.createElement('div');
    div.className = 'match-tile';
    div.textContent = tile.text;
    div.onclick = () => handleTileClick(div, tile);
    grid.appendChild(div);
  });

  matchStartTime = Date.now();
  matchTimerInterval = setInterval(() => {
    const elapsed = ((Date.now() - matchStartTime) / 1000).toFixed(1);
    document.getElementById('matchTimer').textContent = elapsed;
  }, 100);
}

function handleTileClick(el, tileData) {
  if (el.classList.contains('matched') || el === selectedTile?.el) return;

  if (!selectedTile) {
    selectedTile = { el, data: tileData };
    el.classList.add('selected');
    return;
  }

  const first = selectedTile;
  selectedTile = null;

  if (first.data.pairId === tileData.pairId && first.data.type !== tileData.type) {
    first.el.classList.remove('selected');
    first.el.classList.add('matched');
    el.classList.add('matched');
    matchedPairs++;

    if (matchedPairs === totalPairs) {
      clearInterval(matchTimerInterval);
      const finalTime = document.getElementById('matchTimer').textContent;
      document.getElementById('matchFinalTime').textContent = `You matched all ${totalPairs} pairs in ${finalTime} seconds!`;
      document.getElementById('matchWinMsg').classList.remove('hidden');
    }
  } else {
    first.el.classList.remove('selected');
    first.el.classList.add('shake');
    el.classList.add('shake');
    setTimeout(() => {
      first.el.classList.remove('shake');
      el.classList.remove('shake');
    }, 400);
  }
}

// --- CREATE / DELETE DECK ---
function saveNewDeck() {
  const title = document.getElementById('newDeckTitle').value.trim();
  const rawLines = document.getElementById('bulkNotesInput').value.trim().split('\n');

  if (!title) return alert('Please enter a subject title.');

  const parsedCards = [];
  rawLines.forEach(line => {
    const sepIdx = line.indexOf('-');
    if (sepIdx > 0) {
      const term = line.slice(0, sepIdx).trim();
      const def = line.slice(sepIdx + 1).trim();
      if (term && def) parsedCards.push({ term, def });
    }
  });

  if (parsedCards.length < 4) {
    return alert('Please enter at least 4 valid "Term - Definition" lines so the quiz can generate 4 options.');
  }

  decks[title] = parsedCards;
  saveDecksToStorage();
  document.getElementById('newDeckTitle').value = '';
  document.getElementById('bulkNotesInput').value = '';

  selectDeck(title);
  switchMode('flashcards', document.getElementById('tab-flashcards'));
}

function deleteCurrentDeck() {
  if (!currentDeckName) return;
  if (!confirm(`Delete the "${currentDeckName}" deck?`)) return;
  delete decks[currentDeckName];
  saveDecksToStorage();
  renderDeckPills();

  const remaining = Object.keys(decks);
  if (remaining.length > 0) {
    selectDeck(remaining[0]);
  } else {
    showEmptyState();
  }
}

// --- POMODORO TIMER ---
function togglePomodoro() {
  const btn = document.getElementById('pomoBtn');
  if (pomoInterval) {
    clearInterval(pomoInterval);
    pomoInterval = null;
    btn.textContent = 'Start';
  } else {
    btn.textContent = 'Pause';
    pomoInterval = setInterval(() => {
      if (pomoSeconds > 0) {
        pomoSeconds--;
        updatePomoDisplay();
      } else {
        clearInterval(pomoInterval);
        pomoInterval = null;
        btn.textContent = 'Start';
        alert('⏰ Focus session complete! Take a 5-minute break.');
      }
    }, 1000);
  }
}

function resetPomodoro() {
  clearInterval(pomoInterval);
  pomoInterval = null;
  pomoSeconds = 25 * 60;
  document.getElementById('pomoBtn').textContent = 'Start';
  updatePomoDisplay();
}

function updatePomoDisplay() {
  const m = String(Math.floor(pomoSeconds / 60)).padStart(2, '0');
  const s = String(pomoSeconds % 60).padStart(2, '0');
  document.getElementById('pomoDisplay').textContent = `${m}:${s}`;
}

init();
