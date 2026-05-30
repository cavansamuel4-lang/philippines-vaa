
// VAA Matching Engine and Frontend Logic
// Position values: Agree +1, Neutral/unclear 0, Disagree -1. Skipped user answers are excluded.
const VAA = (() => {
  let data = null;
  let answers = {};   // { statementId: -1|0|1|null }
  let weights = {};   // { statementId: 0..5 }

  async function loadDataset(url = './vaa_dataset_ph_2022.json') {
    const res = await fetch(url);
    data = await res.json();
    data.statements.forEach(s => { weights[s.id] = 1; });
    return data;
  }

  function setAnswer(statementId, value) {
    answers[statementId] = value === 'skip' ? null : Number(value);
  }

  function setWeight(statementId, weight) {
    weights[statementId] = Math.max(0, Number(weight));
  }

  function getPosition(candidateId, statementId) {
    return data.positions.find(p => p.candidateId === candidateId && p.statementId === statementId);
  }

  function weightedEuclidean(candidateId) {
    let sum = 0;
    let weightSum = 0;
    const breakdown = [];

    for (const s of data.statements) {
      const userValue = answers[s.id];
      const p = getPosition(candidateId, s.id);
      if (userValue === undefined || userValue === null || !p) continue;

      const w = weights[s.id] ?? 1;
      const diff = userValue - p.position;
      const contribution = w * diff * diff;
      sum += contribution;
      weightSum += w;

      breakdown.push({
        statementId: s.id,
        statement: s.text,
        domain: s.domain,
        user: userValue,
        candidate: p.position,
        weight: w,
        agreement: diff === 0 ? 'agree' : (Math.abs(diff) === 1 ? 'partial' : 'disagree'),
        distanceContribution: contribution,
        confidence: p.confidence,
        justification: p.justification,
        sources: p.sources
      });
    }

    const distance = Math.sqrt(sum);
    const maxDistance = Math.sqrt(weightSum * 4); // max diff between -1 and +1 is 2, squared = 4
    const matchPercent = maxDistance === 0 ? 0 : Math.max(0, (1 - distance / maxDistance) * 100);

    return { candidateId, distance, matchPercent, breakdown };
  }

  function rankCandidates() {
    return data.candidates
      .map(c => ({ ...c, ...weightedEuclidean(c.id) }))
      .sort((a, b) => b.matchPercent - a.matchPercent);
  }

  return { loadDataset, setAnswer, setWeight, rankCandidates, get data() { return data; } };
})();

// Minimal single-page UI
let currentIndex = 0;

function posLabel(v) {
  return v === 1 ? 'Agree' : v === -1 ? 'Disagree' : v === 0 ? 'Neutral' : 'Skipped';
}

function renderQuestion() {
  const data = VAA.data;
  const codedStatements = data.statements.filter(s => data.positions.some(p => p.statementId === s.id));
  const s = codedStatements[currentIndex];
  const progress = ((currentIndex + 1) / codedStatements.length) * 100;
  document.querySelector('#app').innerHTML = `
    <section class="card question-card">
      <div class="topline">
        <span class="pill">${s.domain}</span>
        <span>${currentIndex + 1}/${codedStatements.length}</span>
      </div>
      <div class="progress"><span style="width:${progress}%"></span></div>
      <h1>${s.text}</h1>
      <p class="dimension">${s.dimension}</p>
      <div class="choices">
        <button onclick="answer(1)">Agree</button>
        <button onclick="answer(0)">Neutral</button>
        <button onclick="answer(-1)">Disagree</button>
        <button class="ghost" onclick="answer('skip')">Skip</button>
      </div>
    </section>
  `;
}

function answer(value) {
  const codedStatements = VAA.data.statements.filter(s => VAA.data.positions.some(p => p.statementId === s.id));
  VAA.setAnswer(codedStatements[currentIndex].id, value);
  currentIndex++;
  if (currentIndex < codedStatements.length) renderQuestion();
  else renderWeights();
}

function renderWeights() {
  const codedStatements = VAA.data.statements.filter(s => VAA.data.positions.some(p => p.statementId === s.id));
  document.querySelector('#app').innerHTML = `
    <section class="card">
      <h1>How important are these issues?</h1>
      <p class="muted">Set salience from 0 to 5. Higher weights matter more in the matching algorithm.</p>
      <div class="weights">
        ${codedStatements.map(s => `
          <label>
            <span>${s.text}</span>
            <input type="range" min="0" max="5" value="1" oninput="VAA.setWeight('${s.id}', this.value)">
          </label>`).join('')}
      </div>
      <button class="primary" onclick="renderResults()">Show my matches</button>
    </section>`;
}

function renderResults() {
  const ranked = VAA.rankCandidates();
  const maxBar = ranked[0]?.matchPercent || 100;
  document.querySelector('#app').innerHTML = `
    <section class="card">
      <h1>Your candidate proximity results</h1>
      <p class="muted">Scores are weighted Euclidean proximity, not endorsements.</p>
      <div class="results">
        ${ranked.map(r => `
          <article class="candidate">
            <div>
              <h2>${r.shortName}</h2>
              <p>${r.party_or_ticket}</p>
            </div>
            <strong>${r.matchPercent.toFixed(1)}%</strong>
            <div class="bar"><span style="width:${(r.matchPercent / maxBar) * 100}%"></span></div>
            <details>
              <summary>Transparency breakdown</summary>
              ${r.breakdown
                .sort((a,b) => b.distanceContribution - a.distanceContribution)
                .map(b => `
                  <div class="breakdown ${b.agreement}">
                    <b>${b.agreement.toUpperCase()}</b> — ${b.statement}<br>
                    You: ${posLabel(b.user)} · Candidate: ${posLabel(b.candidate)} · Weight: ${b.weight} · Confidence: ${b.confidence}
                    <p>${b.justification}</p>
                    <small>${b.sources.map(s => `<a href="${s.url}" target="_blank" rel="noopener">${s.label}</a>`).join(' · ')}</small>
                  </div>`).join('')}
            </details>
          </article>`).join('')}
      </div>
      <button class="ghost" onclick="location.reload()">Restart</button>
    </section>`;
}

document.addEventListener('DOMContentLoaded', async () => {
  await VAA.loadDataset();
  renderQuestion();
});
