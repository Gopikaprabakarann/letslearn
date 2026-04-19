let langCount = 1;
const langList = document.getElementById('langList');

function addLangRow(lang = '', level = 'Beginner') {
  langCount++;
  const row = document.createElement('div');
  row.className = 'lang-row';
  row.id = `lang-row-${langCount}`;
  row.innerHTML = `
    <select class="rec-select lang-select">
      ${['Python','JavaScript','C','C++','Java','Kotlin','SQL','MATLAB','R','Go','HTML/CSS'].map(l =>
        `<option ${l === lang ? 'selected' : ''}>${l}</option>`
      ).join('')}
    </select>
    <select class="rec-select level-select">
      ${['Beginner','Intermediate','Advanced'].map(lv =>
        `<option ${lv === level ? 'selected' : ''}>${lv}</option>`
      ).join('')}
    </select>
    <button class="lang-remove" onclick="removeLangRow(${langCount})" title="Remove">✕</button>
  `;
  langList.appendChild(row);
}

function removeLangRow(id) {
  const rows = langList.querySelectorAll('.lang-row');
  if (rows.length <= 1) {
    showToast('At least one language is required.', 'info');
    return;
  }
  document.getElementById(`lang-row-${id}`)?.remove();
}

document.getElementById('addLangBtn')?.addEventListener('click', () => addLangRow());

document.querySelectorAll('.interest-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    chip.classList.toggle('selected');
  });
});

function getFormData() {
  const department = document.getElementById('deptSelect').value;
  const preferred  = document.getElementById('prefType').value;
  const skills     = document.getElementById('skillsInput').value;

  const languages = [];
  document.querySelectorAll('.lang-row').forEach(row => {
    const lang  = row.querySelector('.lang-select')?.value;
    const level = row.querySelector('.level-select')?.value;
    if (lang) languages.push({ language: lang, level: level || 'Beginner' });
  });

  const interests = [];
  document.querySelectorAll('.interest-chip.selected').forEach(chip => {
    interests.push(chip.dataset.interest);
  });

  return { department, languages, interests, skills, preferred_type: preferred };
}

const generateBtn = document.getElementById('generateBtn');
const resultsWrap = document.getElementById('recResults');

generateBtn?.addEventListener('click', async () => {
  const data = getFormData();

  if (!data.department) {
    showToast('Please select your department.', 'info');
    return;
  }
  if (!data.interests.length) {
    showToast('Please select at least one interest.', 'info');
    return;
  }

  generateBtn.innerHTML = `<div class="spinner" style="width:20px;height:20px;border-width:2px;"></div> Generating...`;
  generateBtn.disabled = true;
  resultsWrap.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Analysing your profile and matching courses...</p>
    </div>`;

  try {
    const res  = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    renderResults(result, data);
  } catch (err) {
    resultsWrap.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><p>Failed to generate recommendations. Please try again.</p></div>`;
  } finally {
    generateBtn.innerHTML = `✨ Generate Recommendation`;
    generateBtn.disabled = false;
  }
});

function renderResults(result, formData) {
  let html = '';

  html += `
    <div class="results-section" style="animation-delay:0s">
      <div class="results-section-title">
        <div class="rs-icon rs-icon-reason">💡</div>
        Why These Recommendations?
      </div>
      <div class="reason-box">${result.reason}</div>
    </div>`;

  if (result.courses && result.courses.length) {
    html += `
      <div class="results-section" style="animation-delay:0.1s">
        <div class="results-section-title">
          <div class="rs-icon rs-icon-courses">📚</div>
          Recommended Courses
        </div>
        <div class="rec-courses-grid">
          ${result.courses.map(c => `
            <div class="rec-course-card">
              <div class="rec-course-meta">
                <span class="badge ${levelBadge(c.level)}">${c.level}</span>
                <span class="badge badge-primary">${c.platform}</span>
              </div>
              <h4>${c.title}</h4>
              <p style="font-size:0.8rem;color:var(--text-muted);line-height:1.6;">${c.description}</p>
              <div class="rec-course-rating">★ ${c.rating} &nbsp;·&nbsp; ⏱ ${c.duration}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
                <a href="${c.url}" target="_blank" rel="noopener">▶ Start Course</a>
                <button class="btn btn-outline btn-sm" onclick="enrollCourse(${c.id}, '${escapeStr(c.title)}')">Enroll</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  if (result.playlists && result.playlists.length) {
    html += `
      <div class="results-section" style="animation-delay:0.2s">
        <div class="results-section-title">
          <div class="rs-icon rs-icon-youtube">▶️</div>
          YouTube Playlists
        </div>
        <div class="yt-grid">
          ${result.playlists.map(p => `
            <div class="yt-card">
              <div class="yt-embed">
                <iframe src="https://www.youtube.com/embed/${p.embed_id}"
                        title="${p.title}"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowfullscreen loading="lazy"></iframe>
              </div>
              <div class="yt-info">
                <h4>${p.title}</h4>
                <p>${p.description}</p>
                <div class="yt-channel">📺 ${p.channel} &nbsp;·&nbsp; ⏱ ${p.duration}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  if (result.learning_path && result.learning_path.length) {
    html += `
      <div class="results-section" style="animation-delay:0.3s">
        <div class="results-section-title">
          <div class="rs-icon rs-icon-path">🗺️</div>
          Your Learning Roadmap
        </div>
        <div class="path-steps">
          ${result.learning_path.map((step, i) => `
            <div class="path-step">
              <div class="path-num">${i + 1}</div>
              <div class="path-text">${step}</div>
            </div>
          `).join('')}
        </div>
      </div>`;
  }

  if (!result.courses?.length && !result.playlists?.length) {
    html += `<div class="empty-state"><div class="empty-icon">🤷</div><p>No specific matches found. Try selecting different interests or a different department.</p></div>`;
  }

  resultsWrap.innerHTML = html;
  resultsWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function levelBadge(level) {
  return { Beginner: 'badge-success', Intermediate: 'badge-warning', Advanced: 'badge-info' }[level] || 'badge-primary';
}

function escapeStr(str) {
  return str.replace(/'/g, "\\'");
}
