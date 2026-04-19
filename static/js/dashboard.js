function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(30px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

const sidebarItems = document.querySelectorAll('.sidebar-item[data-section]');
const sections     = document.querySelectorAll('.dash-section');
const pageTitle    = document.getElementById('pageTitle');

const sectionTitles = {
  overview:        'Dashboard Overview',
  courses:         'Browse Courses',
  recommendations: 'Recommendations',
  progress:        'My Progress',
  settings:        'Settings'
};

function activateSection(name) {
  sidebarItems.forEach(i => i.classList.toggle('active', i.dataset.section === name));
  sections.forEach(s => s.classList.toggle('hidden', s.id !== `section-${name}`));
  pageTitle.textContent = sectionTitles[name] || 'Dashboard';

  if (name === 'courses' && !window._coursesLoaded) loadCourses();
  if (name === 'progress' && !window._progressLoaded) loadProgress();
  if (name === 'overview') loadOverviewStats();
}

sidebarItems.forEach(item => {
  item.addEventListener('click', () => {
    activateSection(item.dataset.section);
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('show');
  });
});

const menuToggle     = document.getElementById('menuToggle');
const sidebar        = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');

menuToggle?.addEventListener('click', () => {
  sidebar.classList.toggle('open');
  sidebarOverlay.classList.toggle('show');
});

sidebarOverlay?.addEventListener('click', () => {
  sidebar.classList.remove('open');
  sidebarOverlay.classList.remove('show');
});

async function loadCourses(filter = '') {
  const grid = document.getElementById('coursesGrid');
  grid.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading courses...</p></div>`;

  try {
    const res  = await fetch('/api/courses');
    const data = await res.json();
    window._allCourses = data;
    window._coursesLoaded = true;
    renderCourses(data, filter);
  } catch (err) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><p>Failed to load courses.</p></div>`;
  }
}

function renderCourses(courses, filter = '') {
  const grid = document.getElementById('coursesGrid');
  let filtered = courses;

  if (filter) {
    const f = filter.toLowerCase();
    filtered = courses.filter(c =>
      c.title.toLowerCase().includes(f) ||
      c.tags.some(t => t.includes(f)) ||
      c.platform.toLowerCase().includes(f)
    );
  }

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>No courses found for "${filter}"</p></div>`;
    return;
  }

  grid.innerHTML = filtered.map(c => `
    <div class="course-card">
      <div class="course-thumb">
        <img src="${c.thumbnail}" alt="${c.title}" loading="lazy"
             onerror="this.style.display='none'">
        <div class="course-thumb-overlay"></div>
        <span class="course-platform">${c.platform}</span>
      </div>
      <div class="course-body">
        <div class="course-meta">
          <span class="badge ${levelBadge(c.level)}">${c.level}</span>
          <span class="course-duration">⏱ ${c.duration}</span>
        </div>
        <h3 class="course-title">${c.title}</h3>
        <p class="course-desc">${c.description}</p>
        <div class="course-footer">
          <div class="rating-wrap">
            <span class="stars">★★★★★</span>
            <span class="rating-num">${c.rating}</span>
          </div>
          <button class="btn btn-primary btn-sm" onclick="enrollCourse(${c.id}, '${escapeHtml(c.title)}')">
            Enroll
          </button>
        </div>
      </div>
    </div>
  `).join('');
}

function levelBadge(level) {
  return { Beginner: 'badge-success', Intermediate: 'badge-warning', Advanced: 'badge-info' }[level] || 'badge-primary';
}

function escapeHtml(str) {
  return str.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

async function enrollCourse(id, title) {
  try {
    const res  = await fetch('/api/enroll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ course_id: id })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`✓ Enrolled in "${title}"`, 'success');
      window._progressLoaded = false;
    }
  } catch {
    showToast('Failed to enroll. Try again.', 'error');
  }
}

function parseTotalWeeks(duration) {
  if (!duration) return 8;
  const m = duration.match(/(\d+)\s*[Ww]eek/);
  return m ? parseInt(m[1]) : 8;
}

function weeksFromPct(pct, total) {
  const completed = Math.round((pct / 100) * total);
  return Array.from({ length: completed }, (_, i) => i);
}

async function loadProgress() {
  const list = document.getElementById('progressList');
  list.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading progress...</p></div>`;

  try {
    const res  = await fetch('/api/progress');
    const data = await res.json();
    window._progressLoaded = true;

    if (!data.length) {
      list.innerHTML = `<div class="empty-state"><div class="empty-icon">📚</div><p>You haven't enrolled in any courses yet. Browse courses and enroll to track your progress!</p></div>`;
      return;
    }

    list.innerHTML = data.map(c => {
      const total   = parseTotalWeeks(c.duration);
      const checked = weeksFromPct(c.progress, total);
      const pct     = c.progress;

      const weekBoxes = Array.from({ length: total }, (_, i) => {
        const isChecked = checked.includes(i) ? 'checked' : '';
        return `
          <label class="week-box ${isChecked ? 'week-done' : ''}" id="wlbl-${c.id}-${i}">
            <input type="checkbox" class="week-cb" ${isChecked}
                   data-course="${c.id}" data-week="${i}" data-total="${total}"
                   onchange="onWeekChange(this)">
            <span class="week-check-icon"></span>
            <span class="week-num">W${i + 1}</span>
          </label>`;
      }).join('');

      return `
        <div class="progress-item" id="prog-${c.id}">
          <div class="progress-item-header">
            <span class="progress-item-title">${c.title}</span>
            <span class="progress-pct" id="pct-${c.id}">${pct}%</span>
          </div>
          <div class="progress-meta">
            <span class="badge ${levelBadge(c.level)}">${c.level}</span>
            &nbsp;·&nbsp; ${c.platform}
            &nbsp;·&nbsp; <span class="week-duration-badge">📅 ${total} Weeks</span>
          </div>
          <div class="progress-wrap" style="margin:10px 0 6px">
            <div class="progress-bar" id="bar-${c.id}" style="width:${pct}%"></div>
          </div>
          <div class="week-tracker" id="wt-${c.id}">
            ${weekBoxes}
          </div>
          <div class="week-tracker-summary" id="ws-${c.id}">
            <span>${checked.length}/${total} weeks completed</span>
            <span id="slider-lbl-${c.id}" class="badge badge-primary">${pct}%</span>
          </div>
        </div>`;
    }).join('');

  } catch {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><p>Failed to load progress.</p></div>`;
  }
}

function onWeekChange(checkbox) {
  const courseId = checkbox.dataset.course;
  const total    = parseInt(checkbox.dataset.total);
  const allCBs   = document.querySelectorAll(`.week-cb[data-course="${courseId}"]`);
  let completedCount = 0;
  allCBs.forEach((cb, idx) => {
    const lbl = document.getElementById(`wlbl-${courseId}-${idx}`);
    if (cb.checked) {
      completedCount++;
      lbl?.classList.add('week-done');
    } else {
      lbl?.classList.remove('week-done');
    }
  });
  const pct = Math.round((completedCount / total) * 100);
  updateProgressUI(courseId, pct, completedCount, total);
  saveProgress(courseId, pct);
}

function updateProgressUI(id, val, completedCount, total) {
  document.getElementById(`pct-${id}`).textContent        = `${val}%`;
  document.getElementById(`bar-${id}`).style.width        = `${val}%`;
  document.getElementById(`slider-lbl-${id}`).textContent = `${val}%`;
  const ws = document.getElementById(`ws-${id}`);
  if (ws && total !== undefined) {
    ws.querySelector('span').textContent = `${completedCount}/${total} weeks completed`;
  }
}

async function saveProgress(id, val) {
  await fetch('/api/progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ course_id: id, progress: parseInt(val) })
  });
  showToast('Progress saved ✓', 'success');
}

async function loadOverviewStats() {
  try {
    const [coursesRes, progressRes] = await Promise.all([
      fetch('/api/courses'),
      fetch('/api/progress')
    ]);
    const courses  = await coursesRes.json();
    const enrolled = await progressRes.json();

    document.getElementById('stat-total').textContent    = courses.length;
    document.getElementById('stat-enrolled').textContent = enrolled.length;

    const avgProgress = enrolled.length
      ? Math.round(enrolled.reduce((s, c) => s + c.progress, 0) / enrolled.length)
      : 0;
    document.getElementById('stat-progress').textContent = `${avgProgress}%`;

    const completed = enrolled.filter(c => c.progress >= 100).length;
    document.getElementById('stat-completed').textContent = completed;
  } catch { }
}

let searchTimer;
document.getElementById('searchInput')?.addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const section = document.querySelector('.sidebar-item.active')?.dataset.section;
    if (section === 'courses' && window._allCourses) {
      renderCourses(window._allCourses, e.target.value);
    }
  }, 300);
});

document.querySelectorAll('.filter-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('selected'));
    chip.classList.add('selected');
    const filter = chip.dataset.filter === 'all' ? '' : chip.dataset.filter;
    if (window._allCourses) renderCourses(window._allCourses, filter);
  });
});

document.getElementById('logoutBtn')?.addEventListener('click', () => {
  window.location.href = '/logout';
});

document.addEventListener('DOMContentLoaded', () => {
  activateSection('overview');
});
