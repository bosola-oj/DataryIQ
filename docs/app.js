// DataryIQ: Quick Learn lessons + spaced-repetition flashcards.
// All progress is saved in this browser (localStorage). Nothing is sent anywhere.
{
const $ = (s) => document.querySelector(s);
const view = $('#view');
const TYPES = {
  why: ['Why it matters', 'why'], learn: ['Learn', 'learn'], ex: ['See it in action', 'ex'],
  warn: ['Watch out', 'warn'], quiz: ['Check yourself', 'quiz'], real: ['On the job', 'real'], recall: ['Recall', 'learn'],
};
const INTERVALS = [0, 1, 3, 7, 16, 35, 90];   // days until a flashcard returns, per box
const GOAL = 30;                               // daily XP goal
const DAY = 86400000;
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);

// ---------- saved state ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('dq_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dq_' + k, JSON.stringify(v)); } catch {} },
};
let done = store.get('done', {});       // lessonId -> true
let srs = store.get('srs', {});         // cardId -> {box, due}
let xpDay = store.get('xpDay', {});     // day number -> XP earned that day
let last = store.get('last', null);     // where to continue {tid, li, ci}
let userName = store.get('name', '');   // the learner's first name, asked on first launch
const xpTotal = () => Object.values(xpDay).reduce((a, b) => a + b, 0);
const level = () => Math.floor(xpTotal() / 100) + 1;

function streak() {
  let n = 0, t = today();
  if (!xpDay[t]) t--;
  while (xpDay[t]) { n++; t--; }
  return n;
}
const flame = '<svg width="15" height="15" viewBox="0 0 24 24" fill="#f08a4b"><path d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 1-3.5S9 11 10.5 11C10.5 7 12 2 12 2z"/></svg>';
const bolt = '<svg width="15" height="15" viewBox="0 0 24 24" fill="#7c5cc4"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
function hud() {
  $('#streak').innerHTML = flame + streak();
  $('#xp').innerHTML = bolt + xpTotal();
}
function award(n) {
  if (!n) return;
  const t = today();
  const before = xpDay[t] || 0;
  xpDay[t] = before + n; store.set('xpDay', xpDay); hud();
  const f = document.createElement('div'); f.className = 'xp-float'; f.textContent = `+${n} XP`;
  document.body.appendChild(f); setTimeout(() => f.remove(), 1000);
  if (before < GOAL && xpDay[t] >= GOAL) setTimeout(() => { confetti(); toast('Daily goal reached!'); }, 400);
}
function toast(msg) {
  const f = document.createElement('div'); f.className = 'xp-float'; f.style.top = '30%'; f.textContent = msg;
  document.body.appendChild(f); setTimeout(() => f.remove(), 1000);
}
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

// ---------- confetti ----------
function confetti() {
  const c = $('#confetti'), ctx = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const colours = ['#b9a2ee', '#7c5cc4', '#f4d58d', '#f6b8c8', '#9fdcc0'];
  const bits = Array.from({ length: 120 }, () => ({
    x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - .5) * 14, vy: Math.random() * -14 - 4,
    r: Math.random() * 6 + 4, c: colours[Math.floor(Math.random() * colours.length)], a: Math.random() * 6, s: Math.random() * .3 - .15,
  }));
  let f = 0;
  (function tick() {
    ctx.clearRect(0, 0, c.width, c.height);
    bits.forEach((b) => {
      b.vy += .45; b.x += b.vx; b.y += b.vy; b.a += b.s; b.vx *= .99;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.fillStyle = b.c; ctx.fillRect(-b.r / 2, -b.r / 4, b.r, b.r / 2); ctx.restore();
    });
    if (++f < 110) requestAnimationFrame(tick); else ctx.clearRect(0, 0, c.width, c.height);
  })();
}

// ---------- data ----------
let TOPICS = [], DATA = {};
async function load() {
  TOPICS = await (await fetch('data/topics.json')).json();
  for (const t of TOPICS) if (t.file) DATA[t.id] = await (await fetch(t.file)).json();
}
const ready = () => TOPICS.filter((t) => DATA[t.id]);

// every flashcard + quiz across a topic, each with a stable id
function deck(topicId) {
  const out = [];
  for (const t of ready()) {
    if (topicId && t.id !== topicId) continue;
    for (const l of DATA[t.id].lessons) {
      l.flash.forEach((f, i) => out.push({ id: `${l.id}:f${i}`, kind: 'flash', topic: t.name, lesson: l.title, ...f }));
      l.cards.filter((c) => c.t === 'quiz').forEach((c, i) => out.push({ id: `${l.id}:q${i}`, kind: 'quiz', topic: t.name, lesson: l.title, ...c }));
    }
  }
  return out;
}
const isDue = (c) => !srs[c.id] || srs[c.id].due <= today();

// ---------- tiny markdown renderer ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  .replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
// split "code   # comment" so the comment can drop onto its own line on phones
function codeLine(line) {
  // trailing comment: Python "  # ..." or SQL "  -- ..."
  const m = line.match(/^(.*?\S)(\s{2,}(?:#|--|\/\/)\s.*)$/);
  if (m) {
    const [, code, rest] = m, gap = rest.match(/^\s*/)[0];
    return `<span class="ln">${esc(code)}<span class="gap">${gap}</span><span class="cm">${esc(rest.trim())}</span></span>`;
  }
  if (/^\s*(#|--|\/\/)/.test(line)) return `<span class="ln"><span class="cm">${esc(line)}</span></span>`;
  return `<span class="ln">${esc(line) || ' '}</span>`;
}
function md(src) {
  const lines = src.split('\n'); let html = '', i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith('```')) {
      const lang = { sql: 'SQL', python: 'Python', r: 'R', excel: 'Excel', tableau: 'Tableau', html: 'HTML', json: 'JSON' }[l.slice(3).trim().toLowerCase()] || 'Code';
      const buf = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
      i++; html += `<div class="codebox" data-raw="${encodeURIComponent(buf.join('\n'))}"><div class="codebar"><span>${lang}</span><button class="copy" type="button">Copy</button></div><pre><code>${buf.map(codeLine).join('')}</code></pre></div>`; continue;
    }
    if (l.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (r) => r.slice(1, -1).split('|').map((c) => c.trim());
      const body = rows.filter((r) => !/^\|[\s|:-]+\|$/.test(r));
      html += '<div class="tbl"><table>' + body.map((r, ri) => '<tr>' + cells(r).map((c) => ri === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</table></div>';
      continue;
    }
    if (/^- /.test(l)) { html += '<ul>'; while (i < lines.length && /^- /.test(lines[i])) html += `<li>${inline(lines[i++].slice(2))}</li>`; html += '</ul>'; continue; }
    if (/^\d+\. /.test(l)) { html += '<ol>'; while (i < lines.length && /^\d+\. /.test(lines[i])) html += `<li>${inline(lines[i++].replace(/^\d+\. /, ''))}</li>`; html += '</ol>'; continue; }
    if (!l.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|\||- |\d+\. )/.test(lines[i])) buf.push(lines[i++]);
    html += `<p>${inline(buf.join(' '))}</p>`;
  }
  return html;
}
function wireCopy(root) {
  root.querySelectorAll('.copy').forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const txt = decodeURIComponent(b.closest('.codebox').dataset.raw);   // copy button sits in a bar above the code
    Promise.resolve().then(() => navigator.clipboard.writeText(txt)).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Select to copy'; });
  });
}
const pill = (t, extra) => `<span class="pill" style="background:var(--${TYPES[t][1]}-bg);color:var(--${TYPES[t][1]})">${TYPES[t][0]}</span>` +
  (extra ? '<span class="pill" style="background:var(--warn-bg);color:var(--warn)">Beyond the course</span>' : '');

// ---------- drag-to-swipe for any card ----------
// onLeft/onRight run when the card is flung far enough; onMove lets the caller react while dragging.
function draggable(el, { onLeft, onRight, onMove, enabled = () => true }) {
  let x0, y0, dx = 0, dragging = false, decided = false;
  el.addEventListener('pointerdown', (e) => {
    if (!enabled() || e.target.closest('button, pre, .tbl, a, .opt')) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; dragging = true; decided = false;
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dx = e.clientX - x0; const dy = e.clientY - y0;
    if (!decided) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      decided = true;
      if (Math.abs(dy) > Math.abs(dx)) { dragging = false; return; }    // vertical: let the page scroll
      el.setPointerCapture(e.pointerId); try { getSelection().removeAllRanges(); } catch {} el.classList.remove('spring'); el.classList.add('drag');
    }
    el.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
    onMove && onMove(dx);
  });
  const end = () => {
    if (!dragging) return; dragging = false; el.classList.remove('drag');
    if (!decided) return;
    if (Math.abs(dx) > 90 && (dx < 0 ? onLeft : onRight)) {
      el.classList.add('fly');
      el.style.transform = `translateX(${dx < 0 ? -600 : 600}px) rotate(${dx < 0 ? -25 : 25}deg)`; el.style.opacity = '0';
      setTimeout(() => (dx < 0 ? onLeft : onRight)(), 200);
    } else {
      el.classList.add('spring'); el.style.transform = ''; onMove && onMove(0);
    }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

// ---------- navigation ----------
let backFn = null;
function screen(title, html, back) {
  $('#title').innerHTML = title === 'home' ? '<span class="logo">Datary</span>IQ' : esc(title);
  view.innerHTML = `<div class="enter">${html}</div>`;
  backFn = back || null;
  $('#back').hidden = !back;
  wireCopy(view);
  window.scrollTo(0, 0);
}
$('#back').onclick = () => backFn && backFn();
document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => tab(b.dataset.tab));
function tab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  ({ learn: home, flash: flashHome, progress: progressScreen })[name]();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') $('#next')?.click();
  if (e.key === 'ArrowLeft') $('#prev')?.click();
});

// ---------- QUICK LEARN ----------
function ring(value, max, label, small) {
  const r = 37, c = 2 * Math.PI * r, p = Math.min(value / max, 1);
  return `<div class="ring"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--line)" stroke-width="8"/>
    <circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--brand)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset .8s"/></svg>
    <div class="lbl"><b>${label}</b><small>${small}</small></div></div>`;
}
// "Good evening, Bosola" plus a line that changes with what they've done today
function greeting(xpToday, dueN) {
  const hr = new Date().getHours();
  const part = hr < 5 ? 'Up late' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const lines = xpToday >= GOAL ? ['You smashed today\'s goal. Brilliant work.', 'Goal done! Anything extra is a bonus.']
    : xpToday ? ['Nice start today. Keep the momentum going.', 'You\'re on your way. A few more cards to hit your goal.']
    : dueN ? [`${dueN} flashcards are ready for you.`, 'A quick review keeps it all fresh.']
    : ['Ready for a quick lesson?', 'Five minutes today adds up.'];
  const line = lines[new Date().getDate() % lines.length];
  return `<div class="hello"><h2>${part}, ${esc(userName)} 👋</h2><p>${line}</p></div>`;
}
function welcome(editing) {
  $('.tabs').style.display = editing ? '' : 'none';
  screen(editing ? 'Your name' : 'home', `<div class="welcome">
    <img class="logo-big" src="icon.svg" alt="">
    <h2>${editing ? 'Change your name' : 'Welcome to DataryIQ'}</h2>
    <p class="sub">${editing ? 'This is how the app greets you.' : 'Learn and revise data analytics in short, swipeable lessons. First, what should we call you?'}</p>
    <input class="field" id="nm" maxlength="30" autocomplete="given-name" placeholder="Your first name" value="${esc(userName)}">
    <div class="err" id="er"></div>
    <button class="btn primary wide" id="sv">${editing ? 'Save' : 'Let\'s go'}</button></div>`, editing ? progressScreen : null);
  const nm = $('#nm');
  nm.oninput = () => { $('#er').textContent = ''; };
  nm.onkeydown = (e) => { if (e.key === 'Enter') $('#sv').click(); };
  $('#sv').onclick = () => {
    const v = nm.value.trim().replace(/\s+/g, ' ');
    if (!v) { $('#er').textContent = 'Enter your name to continue'; nm.focus(); return; }
    userName = v.charAt(0).toUpperCase() + v.slice(1); store.set('name', userName);
    $('.tabs').style.display = '';
    if (editing) progressScreen(); else { confetti(); tab('learn'); }
  };
  if (!editing) setTimeout(() => nm.focus(), 300);
}
function topicProgress(t) { const ls = DATA[t.id].lessons; return [ls.filter((l) => done[l.id]).length, ls.length]; }
function home() {
  const t = xpDay[today()] || 0, dueN = deck('').filter(isDue).length;
  const lt = last && DATA[last.tid] && DATA[last.tid].lessons[last.li];
  let h = greeting(t, dueN) + `<div class="hero">${ring(t, GOAL, `${Math.min(t, GOAL)}/${GOAL}`, 'XP today')}
    <div><div class="t">${t >= GOAL ? 'Daily goal done!' : t ? 'Keep going' : 'Ready to learn?'}</div>
    <div class="d">Level ${level()} · ${100 - (xpTotal() % 100)} XP to level ${level() + 1}${dueN ? ` · ${dueN} flashcards waiting` : ''}</div></div></div>`;
  if (lt) h += `<button class="btn primary wide" id="cont" style="margin-bottom:18px">Continue: ${esc(lt.title)} &rarr;</button>`;
  h += '<h2>Quick Learn</h2><p class="sub">Short lessons that teach a topic from scratch. Swipe through, answer questions and earn XP.</p>';
  for (const tp of [...ready(), ...TOPICS.filter((x) => !DATA[x.id])]) {
    if (DATA[tp.id]) {
      const [n, of] = topicProgress(tp);
      h += `<button class="tile" data-t="${tp.id}"><div class="badge">${tp.name[0]}</div><div style="flex:1"><div class="t">${tp.name}</div>
        <div class="d">${tp.blurb}</div><div class="meter"><i style="width:${n / of * 100}%"></i></div></div><div class="right">${n}/${of}</div></button>`;
    } else {
      h += `<div class="tile soon"><div class="badge">${tp.name[0]}</div><div><div class="t">${tp.name}</div><div class="d">Coming soon</div></div></div>`;
    }
  }
  screen('home', h);
  if (lt) $('#cont').onclick = () => playLesson(last.tid, last.li, last.ci);
  view.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => lessonsScreen(b.dataset.t));
}
function lessonsScreen(tid) {
  const T = DATA[tid], cur = T.lessons.findIndex((l) => !done[l.id]);
  let h = `<h2>${T.name}</h2><p class="sub">${T.blurb}</p>`;
  T.lessons.forEach((l, i) => {
    h += `<button class="tile ${i === cur ? 'current' : ''}" data-l="${i}"><div class="badge">${done[l.id] ? '<span class="done">✓</span>' : i + 1}</div>
      <div style="flex:1"><div class="t">${l.title}</div><div class="d">${l.cards.length} cards · ${l.minutes} min</div></div>${i === cur ? '<div class="right" style="color:var(--brand)">Up next</div>' : ''}</button>`;
  });
  screen(T.name, h, home);
  view.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => playLesson(tid, +b.dataset.l, 0));
}

let lessonRun = null;   // tracks quiz score + XP inside one lesson
function playLesson(tid, li, ci) {
  const T = DATA[tid], L = T.lessons[li], c = L.cards[ci], lastCard = ci === L.cards.length - 1;
  if (!lessonRun || lessonRun.id !== L.id) lessonRun = { id: L.id, right: 0, quizzes: 0, xp: 0, answered: {} };
  last = { tid, li, ci }; store.set('last', last);

  let body = pill(c.t, c.x);
  if (c.t === 'quiz') {
    body += `<div class="q">${md(c.q)}</div>` + c.o.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${inline(o)}</span></button>`).join('') + '<div id="fb"></div>';
  } else if (c.t === 'recall') {
    body += `<div class="q" style="margin-top:8px">${inline(c.q)}</div><p class="sub">Answer in your head first, then check.</p><button class="btn" id="rev">Show answer</button><div id="ans"></div>`;
  } else if (c.t === 'real') {
    body += `<h3>${esc(c.h)}</h3><p class="voice">${inline(c.q)}</p><p class="sub">How would you answer? Think it through, then compare.</p><button class="btn" id="rev">Show model answer</button><div id="ans"></div>`;
  } else {
    body += `<h3>${esc(c.h)}</h3>${md(c.b)}`;
  }
  const h = `<div class="prog"><button class="x" id="close" aria-label="Close lesson">&times;</button><div class="bar"><i style="width:${ci / L.cards.length * 100}%"></i></div></div>
    <div class="stage">${lastCard ? '' : '<div class="peek"></div>'}<div class="card" id="card">${body}</div></div>
    <div class="navrow"><button class="btn" id="prev" ${ci ? '' : 'style="visibility:hidden"'}>&larr; Back</button>
    <button class="btn primary" id="next">${lastCard ? 'Finish' : 'Next &rarr;'}</button></div>
    <div class="hint">${ci + 1} of ${L.cards.length} · drag the card to move</div>`;
  screen(L.title, h, () => lessonsScreen(tid));
  requestAnimationFrame(() => { const b = view.querySelector('.bar i'); if (b) b.style.width = (ci + 1) / L.cards.length * 100 + '%'; });

  if (c.t === 'quiz') {
    const key = `${L.id}:${ci}`;
    view.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
      const i = +b.dataset.i, right = i === c.a, first = !(key in lessonRun.answered);
      if (first) { lessonRun.answered[key] = right; lessonRun.quizzes++; if (right) lessonRun.right++; }
      view.querySelectorAll('.opt').forEach((x) => x.classList.remove('ok', 'no', 'dim'));
      b.classList.add(right ? 'ok' : 'no');
      if (right) { view.querySelectorAll('.opt').forEach((x) => x !== b && x.classList.add('dim')); buzz(20); if (first) { award(5); lessonRun.xp += 5; } }
      else buzz([30, 40, 30]);
      $('#fb').innerHTML = `<div class="fb ${right ? 'ok' : 'no'}"><b>${right ? (first ? 'Correct! +5 XP' : 'Correct.') : 'Not quite, try again.'}</b> <span>${inline(c.f[i])}</span></div>`;
    });
  }
  const rev = $('#rev');
  if (rev) rev.onclick = () => { $('#ans').innerHTML = `<div class="reveal">${c.t === 'recall' ? md(c.a) : md(c.b)}</div>`; wireCopy($('#ans')); rev.remove(); };

  const go = (d) => {
    if (d > 0 && lastCard) return finishLesson(tid, li);
    if (d < 0 && !ci) return;
    playLesson(tid, li, ci + d);
  };
  $('#next').onclick = () => go(1);
  $('#prev').onclick = () => go(-1);
  $('#close').onclick = () => lessonsScreen(tid);
  draggable($('#card'), { onLeft: () => go(1), onRight: ci ? () => go(-1) : null });
}
function finishLesson(tid, li) {
  const T = DATA[tid], L = T.lessons[li], first = !done[L.id];
  done[L.id] = true; store.set('done', done);
  const r = lessonRun || { right: 0, quizzes: 0, xp: 0 };
  if (first) { award(20); r.xp += 20; }
  last = T.lessons[li + 1] ? { tid, li: li + 1, ci: 0 } : null; store.set('last', last);
  confetti(); buzz([20, 60, 20]);
  const next = T.lessons[li + 1];
  screen('Lesson complete', `<div class="center"><div class="big">🎉</div><h2>${esc(L.title)}</h2>
    <div class="stats" style="margin-top:18px"><div class="stat"><b>${r.right}/${r.quizzes}</b><span>Right first time</span></div>
    <div class="stat"><b>+${r.xp}</b><span>XP earned</span></div><div class="stat"><b>${L.flash.length}</b><span>New flashcards</span></div></div>
    ${next ? `<button class="btn primary wide" id="nx">Next: ${esc(next.title)} &rarr;</button>` : '<p><b>You finished the whole topic!</b></p>'}
    <div style="height:12px"></div><button class="btn wide" id="fl">Review this lesson's flashcards</button></div>`, () => lessonsScreen(tid));
  lessonRun = null;
  if (next) $('#nx').onclick = () => playLesson(tid, li + 1, 0);
  $('#fl').onclick = () => {
    const ids = new Set([...L.flash.map((_, i) => `${L.id}:f${i}`), ...L.cards.filter((c) => c.t === 'quiz').map((_, i) => `${L.id}:q${i}`)]);
    review(deck(tid).filter((c) => ids.has(c.id)), () => lessonsScreen(tid));
  };
}

// ---------- FLASHCARDS ----------
let flashFilter = '';
function flashHome() {
  const all = deck(flashFilter), due = all.filter(isDue);
  const fresh = all.filter((c) => !srs[c.id]).length, learned = all.filter((c) => srs[c.id] && srs[c.id].box >= 3).length;
  let h = `<h2>Flashcards</h2><p class="sub">Tap a card to flip it. Swipe right if you knew it, left if you didn't. Cards you miss come back sooner.</p>
    <div class="chips">${['', ...ready().map((t) => t.id)].map((id) => `<button class="chip ${id === flashFilter ? 'on' : ''}" data-f="${id}">${id ? DATA[id].name : 'All topics'}</button>`).join('')}</div>
    <div class="stats"><div class="stat"><b>${due.length - fresh}</b><span>Due for review</span></div>
    <div class="stat"><b>${fresh}</b><span>New</span></div><div class="stat"><b>${learned}</b><span>Well known</span></div></div>
    <button class="btn primary wide" id="go" ${due.length ? '' : 'disabled'}>${due.length ? `Start review · ${Math.min(due.length, 20)} cards` : 'All caught up! Come back tomorrow'}</button>
    <div style="height:12px"></div><button class="btn wide" id="cram">Practise any 20 (doesn't change your schedule)</button>`;
  screen('Flashcards', h);
  view.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { flashFilter = b.dataset.f; flashHome(); });
  $('#go').onclick = () => review(shuffle(due).slice(0, 20), flashHome);
  $('#cram').onclick = () => review(shuffle(all).slice(0, 20), flashHome, true);
}
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

function review(queue, exit, practice = false) {
  let got = 0, seen = 0, combo = 0, best = 0, xp = 0;
  const total = queue.length;
  const next = () => {
    if (!queue.length) return reviewDone({ got, seen, best, xp }, exit);
    const c = queue[0];
    const grade = (ok) => {
      seen++;
      if (ok) { got++; combo++; best = Math.max(best, combo); } else combo = 0;
      const gain = ok ? (c.kind === 'quiz' ? 3 : 2) + (combo >= 3 ? 1 : 0) : 1;
      if (!practice) {
        const s = srs[c.id] || { box: 0 };
        s.box = ok ? Math.min(s.box + 1, INTERVALS.length - 1) : 0;
        s.due = today() + INTERVALS[s.box];
        srs[c.id] = s; store.set('srs', srs);
      }
      award(gain); xp += gain; buzz(ok ? 15 : [25, 40, 25]);
      queue.shift();
      if (!ok) queue.splice(Math.min(3, queue.length), 0, c);    // missed: see it again soon
      next();
    };
    const meta = `<div class="side">${esc(c.topic)} · ${esc(c.lesson)}</div>`;
    const prog = `<div class="prog"><button class="x" id="close" aria-label="End review">&times;</button><div class="bar"><i style="width:${Math.min(seen / total, 1) * 100}%"></i></div></div>`;
    const comboHtml = `<div class="combo ${combo >= 2 ? 'bump' : ''}">${combo >= 2 ? `${combo} in a row!` : ''}</div>`;
    if (c.kind === 'flash') {
      screen('Flashcards', `${prog}<div class="flipwrap" id="dw" style="position:relative;touch-action:pan-y"><div class="flipper" id="fp">
          <div class="face" id="front">${meta}<div class="front-q">${inline(c.q)}</div><p class="hint">Tap to flip</p></div>
          <div class="face back">${meta}<div style="color:var(--muted);font-weight:700;font-size:15px">${inline(c.q)}</div>
            <hr style="border:0;border-top:2px solid var(--line);margin:12px 0;width:100%">${md(c.a)}</div></div>
          <span class="stamp got">GOT IT</span><span class="stamp miss">MISSED</span></div>
        <div class="grade" id="gr" style="visibility:hidden"><button class="btn miss" id="m">&larr; Missed it</button><button class="btn got" id="g">Got it &rarr;</button></div>${comboHtml}`, exit);
      const fp = $('#fp'), dw = $('#dw'); let flipped = false;
      const flip = () => { if (flipped) return; flipped = true; fp.classList.add('flipped'); $('#gr').style.visibility = 'visible'; buzz(10); };
      fp.onclick = flip;
      draggable(dw, {                         // drag the wrapper, so the flip itself is untouched
        enabled: () => flipped,
        onRight: () => grade(true), onLeft: () => grade(false),
        onMove: (dx) => {
          dw.querySelector('.stamp.got').style.opacity = Math.max(0, Math.min(dx / 90, 1));
          dw.querySelector('.stamp.miss').style.opacity = Math.max(0, Math.min(-dx / 90, 1));
        },
      });
      $('#m').onclick = () => grade(false); $('#g').onclick = () => grade(true);
    } else {
      screen('Flashcards', `${prog}<div class="card">${meta}<div class="q">${md(c.q)}</div>${c.o.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${inline(o)}</span></button>`).join('')}<div id="fb"></div></div>
        <div class="navrow"><button class="btn primary" id="nx" style="visibility:hidden">Continue &rarr;</button></div>${comboHtml}`, exit);
      let answered = false;
      view.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
        if (answered) return; answered = true;
        const i = +b.dataset.i, right = i === c.a;
        b.classList.add(right ? 'ok' : 'no');
        if (!right) view.querySelectorAll('.opt')[c.a].classList.add('ok');
        view.querySelectorAll('.opt').forEach((x, k) => k !== i && k !== c.a && x.classList.add('dim'));
        $('#fb').innerHTML = `<div class="fb ${right ? 'ok' : 'no'}"><b>${right ? 'Correct!' : 'Not quite.'}</b> <span>${inline(c.f[right ? i : c.a])}</span></div>`;
        $('#nx').style.visibility = 'visible'; $('#nx').onclick = () => grade(right);
      });
    }
    $('#close').onclick = exit;
  };
  next();
}
function reviewDone({ got, seen, best, xp }, exit) {
  const pct = seen ? Math.round(got / seen * 100) : 0;
  if (pct >= 70) confetti();
  screen('Review complete', `<div class="center"><div class="big">${pct >= 80 ? '🌟' : pct >= 50 ? '💪' : '🌱'}</div>
    <h2>${pct >= 80 ? 'Brilliant recall!' : pct >= 50 ? 'Good work' : 'Every miss is progress'}</h2>
    <div class="stats" style="margin-top:18px"><div class="stat"><b>${pct}%</b><span>Accuracy</span></div>
    <div class="stat"><b>${best}</b><span>Best streak</span></div><div class="stat"><b>+${xp}</b><span>XP earned</span></div></div>
    <p class="sub">${pct >= 80 ? 'These cards will now come back less often.' : 'Missed cards come back sooner. That repetition is what makes them stick.'}</p>
    <button class="btn primary wide" id="ok">Done</button></div>`, exit);
  $('#ok').onclick = exit;
}

// ---------- PROGRESS ----------
function progressScreen() {
  const all = deck(''), lessons = ready().flatMap((t) => DATA[t.id].lessons);
  const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const week = Array.from({ length: 7 }, (_, k) => {
    const d = today() - 6 + k, date = new Date(d * DAY);
    return `<div>${names[date.getUTCDay()]}<i class="${xpDay[d] ? 'on' : ''}" title="${xpDay[d] || 0} XP"></i></div>`;
  }).join('');
  let h = `<div class="hero">${ring(xpTotal() % 100, 100, 'Lv ' + level(), `${xpTotal() % 100}/100 XP`)}
    <div><div class="t">${xpTotal()} XP in total</div><div class="d">${streak() ? `${streak()}-day streak. Keep it alive!` : 'Earn some XP today to start a streak.'}</div></div></div>
    <h2 style="font-size:18px">This week</h2><div class="week">${week}</div>
    <div class="stats"><div class="stat"><b>${lessons.filter((l) => done[l.id]).length}</b><span>Lessons done</span></div>
    <div class="stat"><b>${Object.keys(srs).length}</b><span>Cards studied</span></div>
    <div class="stat"><b>${all.filter((c) => srs[c.id] && srs[c.id].box >= 3).length}</b><span>Well known</span></div></div>`;
  for (const t of ready()) {
    const [n, of] = topicProgress(t), d = deck(t.id), known = d.filter((c) => srs[c.id] && srs[c.id].box >= 3).length;
    h += `<div class="tile" style="display:block"><div class="t">${t.name}</div>
      <div class="d">Lessons ${n}/${of}</div><div class="meter"><i style="width:${n / of * 100}%"></i></div>
      <div class="d" style="margin-top:8px">Flashcards well known ${known}/${d.length}</div><div class="meter"><i style="width:${known / d.length * 100}%;background:var(--ok)"></i></div></div>`;
  }
  h += `<div class="tile namechip"><div><div class="d">Name</div><div class="t">${esc(userName)}</div></div><button class="btn" id="cn">Change</button></div>`;
  h += `<button class="link" id="reset">Reset all progress</button>`;
  screen('Progress', h);
  $('#cn').onclick = () => welcome(true);
  $('#reset').onclick = () => {
    if ($('#reset').dataset.sure) {
      done = {}; srs = {}; xpDay = {}; last = null;
      ['done', 'srs', 'xpDay'].forEach((k) => store.set(k, {})); store.set('last', null); hud(); progressScreen();
    } else { $('#reset').dataset.sure = 1; $('#reset').textContent = 'Tap again to confirm. This cannot be undone.'; }
  };
}

// ---------- start ----------
load().then(() => { hud(); if (userName) tab('learn'); else welcome(false); })
  .catch(() => { view.innerHTML = '<p class="center">Could not load the lessons. Open the app from its web address rather than as a file.</p>'; });
try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
}
