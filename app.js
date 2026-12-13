'use strict';
/* =====================================================================
   BELL2BELL — uygulama mantığı
   Veriler yalnızca bu cihazda (localStorage) saklanır.
   ===================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- durum ---------------- */
const KEY = 'bell2bell.v1';
const OLD_KEY = 'hacim.v1'; /* uygulamanın eski adı; varsa kayıtlar taşınır */
function defaults() {
  return { sessions: [], active: null, water: {}, meas: [], shop: {}, prep: {}, office: {}, morning: {}, tab: 'today', progDay: null, foodMode: null };
}
function load() {
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY);
    if (raw) return Object.assign(defaults(), JSON.parse(raw));
  } catch (e) { /* bozuk veri: varsayılanla devam */ }
  return defaults();
}
let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Kaydedilemedi — depolama dolu olabilir'); }
}

/* ---------------- tarih ---------------- */
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/* test için: ?d=2026-12-16 ile başka bir günü göster */
const FAKE_DAY = /^\d{4}-\d{2}-\d{2}$/.test(new URLSearchParams(location.search).get('d') || '') ? new URLSearchParams(location.search).get('d') : null;
const today = () => FAKE_DAY || dstr(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
const MON = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const MONL = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WD = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const WDL = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const fmtD = s => { const d = parseD(s); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const fmtDL = s => { const d = parseD(s); return `${d.getDate()} ${MONL[d.getMonth()]} ${WDL[d.getDay()]}`; };
const mondayOf = s => { const d = parseD(s); const k = (d.getDay() + 6) % 7; return addDays(s, -k); };
const clock = ms => { const t = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
function relDay(s) {
  const n = diffDays(s, today());
  if (n === 0) return 'Bugün';
  if (n === 1) return 'Dün';
  if (n < 7) return `${n} gün önce`;
  return fmtD(s);
}

/* ---------------- program yardımcıları ---------------- */
function weekInfo(date = today()) {
  const d = diffDays(PROGRAM_START, date);
  if (d < 0) return { ...WEEKS[0], pre: true, daysTo: -d };
  const n = Math.floor(d / 7) + 1;
  if (n > PROGRAM_WEEKS) return { ...WEEKS[PROGRAM_WEEKS - 1], post: true };
  return { ...WEEKS[n - 1] };
}
function setsFor(item, idx, wk) {
  const ex = EX[item.ex];
  return item.sets + (wk.extraSets && idx < wk.extraSets && !ex.cardio ? 1 : 0);
}
const sessionsDesc = () => [...S.sessions].sort((a, b) => (b.date + b.end).localeCompare(a.date + a.end));
/* haftalık takvim */
const plannedOn = date => SCHEDULE[parseD(date).getDay()] || null;
const trainedOn = date => S.sessions.some(s => s.date === date);
/* bugünden itibaren yapılmamış ilk planlı gün */
function nextPlanned(from = today()) {
  for (let i = 0; i < 8; i++) {
    const d = addDays(from, i), k = plannedOn(d);
    if (k && !trainedOn(d)) return { day: k, date: d };
  }
  return { day: 'A', date: from };
}
/* son 2 günde kaçırılan planlı gün (sonrasında hiç antrenman yoksa) */
function missedDay(t = today()) {
  for (let i = 1; i <= 2; i++) {
    const d = addDays(t, -i), k = plannedOn(d);
    if (k) return d < PROGRAM_START || S.sessions.some(s => s.date >= d) ? null : { day: k, date: d };
  }
  return null;
}
const isMorningDay = date => MORNING.days.includes(parseD(date).getDay());
function nextDay() {
  const t = today();
  if (plannedOn(t) && !trainedOn(t)) return plannedOn(t);
  const m = missedDay(t);
  if (m && !trainedOn(t)) return m.day;
  return nextPlanned(addDays(t, 1)).day;
}
function lastFor(exId) {
  for (const s of sessionsDesc()) {
    const it = s.items.find(i => i.ex === exId && i.sets.some(x => x.done));
    if (it) return { date: s.date, sets: it.sets.filter(x => x.done) };
  }
  return null;
}
function historyFor(exId, n = 6) {
  const out = [];
  for (const s of sessionsDesc()) {
    const it = s.items.find(i => i.ex === exId && i.sets.some(x => x.done));
    if (it) out.push({ date: s.date, sets: it.sets.filter(x => x.done) });
    if (out.length >= n) break;
  }
  return out;
}
const hiOf = reps => { const m = String(reps).match(/(\d+)\s*-\s*(\d+)/); return m ? +m[2] : null; };
const unitOf = ex => ex.cardio ? 'dk' : ex.timed ? 'sn' : 'tkr';
function setsText(sets, ex) {
  if (!sets || !sets.length) return '';
  const u = ex.timed ? ' sn' : ex.cardio ? ' dk' : '';
  const kgs = sets.map(x => x.kg).filter(k => k !== '' && k != null);
  const reps = sets.map(x => (x.reps || '–') + u).join(' · ');
  if (!kgs.length) return reps;
  const same = kgs.every(k => k === kgs[0]) && kgs.length === sets.length;
  return same ? `${kgs[0]} kg × ${reps}` : sets.map(x => `${x.kg || 0}×${x.reps || '–'}`).join(' · ');
}
function progressTip(item, last) {
  const ex = EX[item.ex];
  if (!last || ex.cardio) return '';
  const hi = hiOf(item.reps);
  if (!hi) return '';
  const all = last.sets.length >= item.sets && last.sets.every(x => +x.reps >= hi);
  if (!all) return '';
  if (ex.bw || ex.timed) return `Geçen sefer tüm setlerde ${hi}${ex.timed ? ' sn' : ''}'e ulaştın — tempoyu yavaşlat ya da süreyi uzat.`;
  return `Geçen sefer tüm setlerde ${hi} tekrara ulaştın — yükü bir kademe artır.`;
}
function volumeOf(s) {
  let v = 0;
  for (const it of s.items) for (const x of it.sets) if (x.done && x.kg && x.reps) v += (+x.kg) * (+x.reps);
  return Math.round(v);
}
const doneSets = s => s.items.reduce((n, it) => n + it.sets.filter(x => x.done).length, 0);
const dinnerIdx = (date = today()) => ((diffDays(PROGRAM_START, date) % 7) + 7) % 7;

/* Hareket adlarını büyük harfe çevir: Türkçe kelimeler Türkçe kurala (i→İ), İngilizce terimler İngilizce kurala göre */
const EN_WORDS = new Set(['raise', 'triceps', 'split', 'hip', 'deadlift', 'lying', 'bulgarian', 'romanian', 'pulldown', 'press', 'curl', 'fly', 'row', 'bench', 'lat', 'plank', 'dead', 'bug', 'hammer', 'leg', 'chest', 'reverse', 'overhead', 'pushdown', 'thrust', 'squat', 'lateral']);
const upName = n => n.split(' ').map(w => EN_WORDS.has(w.toLowerCase().replace(/[^a-z]/g, '')) ? w.toUpperCase() : w.toLocaleUpperCase('tr')).join(' ');

/* ---------------- ikonlar ---------------- */
const IC = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
};

/* ---------------- video ---------------- */
const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const e of entries) {
    const v = e.target;
    if (e.isIntersecting) {
      if (!v.getAttribute('src')) v.src = v.dataset.src;
      v.muted = true;
      const p = v.play(); if (p) p.catch(() => {});
    } else v.pause();
  }
}, { rootMargin: '120px' }) : null;
function vid(exId, extra = '', cls = '') {
  const ex = EX[exId];
  if (!ex || !ex.media) return `<div class="vid nov ${cls}"><span>${ex && ex.cardio ? 'Z2 · 116–135 bpm' : ''}</span>${extra}</div>`;
  return `<div class="vid ${cls}"><video data-src="media/${ex.media}.mp4" muted loop playsinline webkit-playsinline preload="none" disablepictureinpicture></video>${extra}</div>`;
}
function mountVideos(root) {
  for (const v of $$('video[data-src]', root)) {
    v.muted = true;
    if (io) io.observe(v); else { v.src = v.dataset.src; v.play().catch(() => {}); }
  }
}
function unmountVideos(root) {
  for (const v of $$('video', root)) { if (io) io.unobserve(v); v.pause(); }
}

/* ---------------- render ---------------- */
const view = $('#view');
function render(keepScroll) {
  const y = window.scrollY;
  unmountVideos(view);
  document.body.classList.toggle('in-workout', !!S.active);
  const wk = weekInfo();
  $('#weekChip').innerHTML = wk.pre ? `${wk.daysTo} gün sonra` : wk.post ? 'Program bitti' : `Hafta <b>${wk.n}</b>/${PROGRAM_WEEKS}`;
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
  if (S.active) renderWorkout();
  else ({ today: renderToday, program: renderProgram, food: renderFood, meas: renderMeas, log: renderLog })[S.tab]();
  mountVideos(view);
  view.dataset.date = today();
  window.scrollTo(0, keepScroll ? y : 0);
}

/* ---------- BUGÜN ---------- */
function renderToday() {
  const t = today(), wk = weekInfo(t);
  const doneToday = S.sessions.filter(s => s.date === t);
  const trainedY = trainedOn(addDays(t, -1)), trainedY2 = trainedOn(addDays(t, -2));
  const plan = plannedOn(t), missed = !doneToday.length && !plan ? missedDay(t) : null;
  let nd, pill;
  if (doneToday.length) { const n = nextPlanned(addDays(t, 1)); nd = n.day; pill = `Sıradaki · ${WDL[parseD(n.date).getDay()]}`; }
  else if (plan) { nd = plan; pill = 'Bugün'; }
  else if (missed) { nd = missed.day; pill = `${WDL[parseD(missed.date).getDay()]} kaçtı · bugün yap`; }
  else { const n = nextPlanned(t); nd = n.day; pill = `Dinlenme günü · sıradaki ${WDL[parseD(n.date).getDay()]}`; }
  const D = DAYS[nd], first = D.items[0];
  let h = '';

  h += `<div class="lbl" style="margin-top:6px">${esc(fmtDL(t))}</div>`;
  if (doneToday.length) {
    const s = doneToday[doneToday.length - 1];
    h += `<div class="card" data-day="${s.day}" style="margin-top:12px">
      <div class="row"><div class="sess"><span class="l">${s.day}</span></div>
      <div class="grow"><div class="ex-name">Bugün tamam</div><div class="mut sm">${esc(DAYS[s.day].title)} · ${doneSets(s)} set · ${clock(s.end - s.start)}</div></div></div></div>`;
  }
  const restDay = !doneToday.length && !plan && !missed;
  h += `<section class="hero ${restDay ? 'rest-day' : ''}" data-day="${nd}" style="margin-top:12px">
    ${vid(first.ex)}
    <div class="hero-in">
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <span class="pill"><i></i>${esc(pill)}</span>
        <span class="pill">${wk.pre ? `${fmtD(PROGRAM_START)}'de başlıyor` : `Hafta ${wk.n} · ${esc(wk.title)}`}</span>
      </div>
      <div class="letter">${nd}</div>
      <div class="ttl">${esc(D.title)}</div>
      <div class="meta">${D.items.length} hareket · ~${D.min} dk · her seti ${wk.rir} tekrar kala bitir</div>
      <button class="btn block ${restDay || doneToday.length ? 'ghost' : ''}" data-act="start" data-day="${nd}">${IC.play} ${restDay || doneToday.length ? 'Yine de başlat' : 'Antrenmanı başlat'}</button>
    </div>
  </section>
  <div style="text-align:center;margin-top:12px"><button class="link" data-act="pickDay">Başka gün seç</button></div>`;
  if (!doneToday.length && trainedY && trainedY2) {
    h += `<div class="warn">Son 2 gün antrenman yaptın. 3 gün üst üste olmasın — bugün yürüyüş ve dinlenme.</div>`;
  }

  /* ölçüm hatırlatma */
  if (!S.meas.length) h += `<div class="warn" style="background:#141b0b;border-color:#2c3a12;color:#dff59b">Başlangıç ölçülerini gir — 4 hafta sonra farkı göreceğiz. <button class="link" style="color:#dff59b" data-act="meas">Ölçü ekle</button></div>`;
  else if (t >= MEASURE_DAY && !S.meas.some(m => m.date >= MEASURE_DAY)) h += `<div class="warn">Ölçüm günü! Sabah aç karnına kilo ve ölçülerini gir. <button class="link" style="color:#ffc27a" data-act="meas">Ölçü ekle</button></div>`;

  /* sabah rutini */
  if (isMorningDay(t)) h += morningHtml(t);

  /* hafta şeridi */
  const mon = mondayOf(t);
  const weekS = S.sessions.filter(s => s.date >= mon && s.date <= addDays(mon, 6));
  h += `<h2 class="h2">Bu hafta <small>${weekS.length} / 4 antrenman</small></h2><div class="weekstrip">`;
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i), s = S.sessions.find(x => x.date === d), k = s ? s.day : plannedOn(d);
    const mDone = isMorningDay(d) && morningDone(d);
    h += `<div class="wd ${s ? 'done' : k ? 'plan' : ''} ${d === t ? 'today' : ''}" ${k ? `data-day="${k}"` : ''}>
      <span class="lbl">${WD[parseD(d).getDay()]}</span><span class="dot">${k || parseD(d).getDate()}</span>
      <span class="sun ${isMorningDay(d) ? 'on' : ''} ${mDone ? 'done' : ''}"></span></div>`;
  }
  h += `</div><div class="mut sm" style="margin-top:8px"><span class="sun on" style="display:inline-block;vertical-align:middle;margin-right:6px"></span>sabah şınav + plank günleri</div>`;
  h += `<div class="card" style="margin-top:10px"><div class="lbl">Hafta ${wk.n} · ${esc(wk.title)}</div><div style="margin-top:6px">${esc(wk.text)}</div></div>`;

  /* müzik */
  h += `<h2 class="h2">Müzik <small>YouTube Music</small></h2>${musicHtml(true)}`;

  /* su */
  const w = S.water[t] || 0, wt = NUTRITION.water;
  h += `<h2 class="h2">Su <small>${w} / ${wt} bardak · ${(w * 0.25).toFixed(1).replace('.', ',')} L</small></h2>
    <div class="card"><div class="bar"><i style="width:${Math.min(100, w / wt * 100)}%;background:var(--sky)"></i></div>
    <div class="glasses">${Array.from({ length: wt }, (_, i) => `<button class="glass ${i < w ? 'on' : ''}" data-act="water" data-i="${i}" aria-label="${i + 1}. bardak"></button>`).join('')}</div></div>`;

  /* beslenme */
  const office = !!S.office[t];
  h += `<h2 class="h2">Bugün ne yiyorum</h2>
    <div class="seg"><button class="${office ? '' : 'on'}" data-act="office" data-v="0">Ev günü</button><button class="${office ? 'on' : ''}" data-act="office" data-v="1">Ofis günü</button></div>
    <div class="card" style="margin-top:10px">${mealsHtml(office ? NUTRITION.office : NUTRITION.home, t, true)}</div>`;
  view.innerHTML = h;
}

function mealsHtml(list, date, compact) {
  const dn = NUTRITION.dinners[dinnerIdx(date)];
  const tk = list.reduce((n, m) => n + m.kcal, 0), tp = list.reduce((n, m) => n + m.p, 0);
  return list.map(m => {
    const title = m.dinner ? dn.title : m.title;
    const items = m.dinner ? [dn.side] : (m.items || []);
    return `<div class="meal">
      <div class="when">${esc(m.meal)}${m.time ? `<div class="mut" style="font-weight:600;margin-top:4px;letter-spacing:.04em">${esc(m.time)}</div>` : ''}</div>
      <div><div class="what">${esc(title)}</div>
        ${items.length ? `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
        ${!compact && m.note ? `<div class="note">${esc(m.note)}</div>` : ''}</div>
      <div class="mac">${m.p}g<small>${m.kcal} kcal</small></div></div>`;
  }).join('') + `<div class="meal-total"><span class="lbl">Günlük toplam</span><span class="num">${tp} g protein · ${tk.toLocaleString('tr-TR')} kcal</span></div>`;
}

/* ===================== EŞİTLEME (gizli GitHub deposu) ===================== */
const TOKEN_KEY = 'b2b.syncToken';   /* anahtar yedeklere ve kayıtlara girmez */
const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } };
const setToken = v => { try { v ? localStorage.setItem(TOKEN_KEY, v) : localStorage.removeItem(TOKEN_KEY); } catch (e) { /* yok */ } };
let syncTimer = null, syncing = false;
function queueSync(ms = 3000) {
  S.syncDirty = true; save();
  if (!getToken()) return;
  clearTimeout(syncTimer); syncTimer = setTimeout(() => doSync(false), ms);
}
const b64 = str => { const by = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(bin); };
async function doSync(loud) {
  const token = getToken();
  if (!token) { if (loud) syncSheet(); return; }
  if (syncing) return;
  if (!navigator.onLine) { S.syncErr = 'İnternet yok — bağlanınca gönderilecek'; save(); if (loud) toast(S.syncErr); return; }
  syncing = true;
  const api = `https://api.github.com/repos/${SYNC_REPO}/contents/${SYNC_FILE}`;
  const hd = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  try {
    let sha;
    const g = await fetch(api + '?t=' + Date.now(), { headers: hd, cache: 'no-store' });
    if (g.status === 200) sha = (await g.json()).sha;
    else if (g.status !== 404) throw g;
    const body = {
      app: 'bell2bell', v: 1, version: APP_VERSION, synced: new Date().toISOString(),
      sessions: S.sessions, meas: S.meas, water: S.water, morning: S.morning, office: S.office,
    };
    const p = await fetch(api, { method: 'PUT', headers: { ...hd, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Kayıt eşitleme · ${today()} · ${S.sessions.length} antrenman`, content: b64(JSON.stringify(body, null, 1)), ...(sha ? { sha } : {}) }) });
    if (!p.ok) throw p;
    S.syncDirty = false; S.lastSync = Date.now(); S.syncErr = ''; save();
    if (loud) toast('Koça gönderildi ✓');
  } catch (r) {
    const st = r && r.status;
    S.syncErr = st === 401 ? 'Anahtar geçersiz ya da süresi dolmuş' : st === 403 || st === 404 ? 'Anahtarın bell2bell-data deposuna yazma izni yok' : st === 409 ? 'Çakışma — tekrar denenecek' : 'Gönderilemedi — sonra tekrar denenecek';
    save(); if (loud) toast(S.syncErr);
  } finally {
    syncing = false;
    if (S.tab === 'log' && !S.active) { const c = $('#syncCard'); if (c) c.outerHTML = syncCard(); }
  }
}
function syncCard() {
  const tok = !!getToken();
  const st = !tok ? ['', 'Kurulmadı — kayıtlar sadece bu telefonda'] : S.syncErr ? ['err', S.syncErr] : S.syncDirty ? ['wait', 'Gönderilmeyi bekleyen kayıt var'] : S.lastSync ? ['ok', `Son gönderim: ${relDay(dstr(new Date(S.lastSync)))} ${new Date(S.lastSync).toTimeString().slice(0, 5)}`] : ['wait', 'Henüz gönderilmedi'];
  return `<div class="card" id="syncCard"><div class="row"><span class="sync-dot ${st[0]}"></span><div class="grow sm">${esc(st[1])}</div></div>
    <div class="sm mut" style="margin-top:8px">Her antrenman, ölçü ve sabah rutini gizli <b>${esc(SYNC_REPO)}</b> deposuna otomatik gönderilir; koçun oradan okur.</div>
    <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">${tok ? '<button class="btn sm" data-act="syncNow">Şimdi gönder</button><button class="btn sm ghost" data-act="syncSetup">Ayarlar</button>' : '<button class="btn sm" data-act="syncSetup">Eşitlemeyi kur</button>'}</div></div>`;
}
function syncSheet() {
  const tok = !!getToken();
  openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:26px">Koça eşitleme</div>
    <p class="mut sm">Bir kerelik kurulum. Anahtar sadece bu telefonda saklanır, yedeklere girmez.</p>
    <ol class="steps">
      <li>GitHub'da (bakiozesmenn hesabı) <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">yeni anahtar sayfasını</a> aç.</li>
      <li><b>Token name:</b> <code>BELL2BELL</code> · <b>Expiration:</b> 1 yıl (Custom)</li>
      <li><b>Repository access:</b> Only select repositories → <code>bell2bell-data</code></li>
      <li><b>Permissions → Repository permissions → Contents:</b> <code>Read and write</code></li>
      <li><b>Generate token</b> → çıkan <code>github_pat_…</code> anahtarını kopyala, aşağıya yapıştır.</li>
    </ol>
    <div class="field" style="margin-top:12px"><span class="lbl">Anahtar</span><input id="syncToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${tok ? '•••••••• (kayıtlı — değiştirmek için yapıştır)' : 'github_pat_…'}"></div>
    <button class="btn block" style="margin-top:14px" data-act="syncSave">Kaydet ve gönder</button>
    ${tok ? '<div style="text-align:center;margin-top:12px"><button class="link" data-act="syncForget">Anahtarı bu telefondan sil</button></div>' : ''}`);
}

/* ===================== ÖLÇÜLER ===================== */
const fmtN = v => v == null || v === '' ? '–' : String(v).replace('.', ',');
function mDelta(k, a, b) {
  if (a == null || b == null || a === '' || b === '') return '';
  const x = Math.round((b - a) * 10) / 10; if (x === 0) return '<span class="delta">±0</span>';
  const good = GOOD_UP[k] ? x > 0 : x < 0;
  return `<span class="delta ${good ? 'up' : 'down'}">${x > 0 ? '+' : ''}${fmtN(x)}</span>`;
}
function renderMeas() {
  const M = [...S.meas].sort((a, b) => a.date.localeCompare(b.date));
  let h = `<div class="h1">Ölçüler</div><div class="mut sm">Başlangıç → bugün · ölçüm günü ${fmtD(MEASURE_DAY)}</div>
    <div class="grid2" style="margin-top:14px"><button class="btn" data-act="meas">+ Ölçü ekle</button><button class="btn ghost" data-act="measPdf" ${M.length ? '' : 'disabled style="opacity:.4"'}>PDF ↓</button></div>`;
  if (!M.length) { view.innerHTML = h + `<div class="card empty" style="margin-top:14px">Henüz ölçü yok. Sabah aç karnına kilo ve çevre ölçülerini gir.</div>`; return; }
  const f = M[0], l = M[M.length - 1];
  h += `<h2 class="h2">Son durum <small>${fmtD(l.date)}${M.length > 1 ? ` · ${fmtD(f.date)}'e göre` : ''}</small></h2><div class="mgrid">`;
  for (const [k, lab, u] of MFIELDS) {
    const last = [...M].reverse().find(m => m[k] != null && m[k] !== ''); if (!last) continue;
    const first = M.find(m => m[k] != null && m[k] !== '');
    h += `<div class="mcell"><span class="lbl">${lab}</span><div class="num">${fmtN(last[k])}<small>${u}</small></div>${first !== last ? mDelta(k, first[k], last[k]) : ''}</div>`;
  }
  h += `</div>`;
  /* kilo ve bel grafikleri */
  for (const [k, lab, u] of [['weight', 'Kilo', 'kg'], ['waist', 'Bel', 'cm']]) {
    const ws = M.filter(m => m[k] != null && m[k] !== ''); if (ws.length < 2) continue;
    const W = 340, H = 110, ys = ws.map(m => +m[k]), lo = Math.min(...ys) - .5, hi = Math.max(...ys) + .5;
    const t0 = parseD(ws[0].date), t1 = parseD(ws[ws.length - 1].date);
    const X = d => 20 + (t1 - t0 ? (parseD(d) - t0) / (t1 - t0) : .5) * (W - 40), Y = v => 10 + (1 - (v - lo) / (hi - lo)) * (H - 20);
    h += `<h2 class="h2">${lab} <small>${u}</small></h2><div class="card"><svg class="chart" viewBox="0 0 ${W} ${H}"><polyline fill="none" stroke="var(--lime)" stroke-width="2.5" stroke-linejoin="round" points="${ws.map(m => `${X(m.date)},${Y(+m[k])}`).join(' ')}"/>${ws.map(m => `<circle cx="${X(m.date)}" cy="${Y(+m[k])}" r="3.5" fill="var(--lime)"/>`).join('')}</svg></div>`;
  }
  /* tüm geçmiş */
  h += `<h2 class="h2">Geçmiş <small><button class="link" data-act="measAll">düzenle / sil</button></small></h2>
    <div class="card hscroll"><table class="mtable"><tr><th></th>${M.map(m => `<th>${fmtD(m.date)}</th>`).join('')}</tr>
    ${MFIELDS.filter(([k]) => M.some(m => m[k] != null && m[k] !== '')).map(([k, lab, u]) => `<tr><td>${lab}</td>${M.map(m => `<td>${fmtN(m[k])}</td>`).join('')}</tr>`).join('')}</table></div>`;
  view.innerHTML = h;
}

/* Ölçü PDF'i: tuval üzerine çizilip tek sayfalık A4 PDF'e (JPEG) dönüştürülür — telefonda, internetsiz çalışır */
async function measPdf() {
  const M = [...S.meas].sort((a, b) => a.date.localeCompare(b.date)); if (!M.length) return;
  toast('PDF hazırlanıyor…');
  try { await Promise.all(['800 40px "Barlow Condensed"', '600 20px "Barlow Condensed"', '400 20px "Barlow"', '600 20px "Barlow"'].map(f => document.fonts.load(f))); } catch (e) { /* sistem fontu */ }
  const W = 1240, H = 1754, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), ink = '#111512', mut = '#5d665f', line = '#d9ded6', lime = '#b8f019', limeD = '#5d8500';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const F = (w, s, fam = 'Barlow Condensed') => `${w} ${s}px "${fam}", Arial, sans-serif`;
  const T = (txt, x, y, font, col = ink, al = 'left') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(txt, x, y); };
  const L = 90, R = W - 90;
  /* başlık */
  try { const im = new Image(); im.src = 'icons/icon-192.png'; await im.decode(); g.save(); g.beginPath(); g.roundRect(L, 70, 64, 64, 14); g.clip(); g.drawImage(im, L, 70, 64, 64); g.restore(); } catch (e) { /* logosuz */ }
  T('BELL', L + 84, 118, F(800, 38)); const bw = g.measureText('BELL').width; T('2', L + 84 + bw, 118, F(800, 38), limeD); T('BELL', L + 84 + bw + g.measureText('2').width, 118, F(800, 38));
  T(`Hazırlandı: ${fmtDL(today())}`, R, 108, F(600, 20), mut, 'right');
  g.fillStyle = ink; g.fillRect(L, 156, R - L, 5);
  T('VÜCUT ÖLÇÜLERİ', L, 250, F(800, 76));
  const f = M[0], l = M[M.length - 1];
  T(`${fmtDL(f.date)} → ${fmtDL(l.date)} · ${M.length} ölçüm`, L, 296, F(400, 24, 'Barlow'), mut);
  /* özet kutuları */
  const fields = MFIELDS.filter(([k]) => M.some(m => m[k] != null && m[k] !== ''));
  const cols = 4, bwid = (R - L - (cols - 1) * 18) / cols, bh = 150; let y = 340;
  fields.forEach(([k, lab, u], i) => {
    const x = L + (i % cols) * (bwid + 18), yy = y + Math.floor(i / cols) * (bh + 18);
    const last = [...M].reverse().find(m => m[k] != null && m[k] !== ''), first = M.find(m => m[k] != null && m[k] !== '');
    g.fillStyle = '#f3f6ef'; g.beginPath(); g.roundRect(x, yy, bwid, bh, 18); g.fill();
    T(lab.toLocaleUpperCase('tr'), x + 20, yy + 40, F(600, 20), mut);
    T(fmtN(last[k]), x + 20, yy + 100, F(800, 54)); const nw = g.measureText(fmtN(last[k])).width; T(u, x + 26 + nw, yy + 100, F(600, 22, 'Barlow'), mut);
    if (first !== last) { const d = Math.round((last[k] - first[k]) * 10) / 10, good = GOOD_UP[k] ? d > 0 : d < 0;
      T(`${d > 0 ? '+' : ''}${fmtN(d)} ${u}`, x + 20, yy + 132, F(800, 24), d === 0 ? mut : good ? '#2f8a3e' : '#c2502c'); }
  });
  y += Math.ceil(fields.length / cols) * (bh + 18) + 40;
  /* tablo (ilk ölçüm + son 5) */
  const pick = M.length <= 6 ? M : [M[0], ...M.slice(-5)];
  T('ÖLÇÜM GEÇMİŞİ', L, y, F(800, 30)); y += 24;
  const c0 = 220, cw = (R - L - c0) / (pick.length + (M.length > 1 ? 1 : 0));
  g.fillStyle = ink; g.fillRect(L, y + 38, R - L, 3);
  pick.forEach((m, i) => T(fmtD(m.date) + (i === 0 ? ' (ilk)' : ''), L + c0 + i * cw, y + 28, F(600, 20), mut));
  if (M.length > 1) T('FARK', L + c0 + pick.length * cw, y + 28, F(600, 20), mut);
  y += 44;
  fields.forEach(([k, lab, u]) => {
    T(`${lab} (${u})`, L, y + 38, F(600, 23, 'Barlow'));
    pick.forEach((m, i) => T(fmtN(m[k]), L + c0 + i * cw, y + 38, F(400, 23, 'Barlow')));
    if (M.length > 1) { const a = f[k], b = l[k]; if (a != null && b != null && a !== '' && b !== '') { const d = Math.round((b - a) * 10) / 10, good = GOOD_UP[k] ? d > 0 : d < 0;
      T(`${d > 0 ? '+' : ''}${fmtN(d)}`, L + c0 + pick.length * cw, y + 38, F(800, 24), d === 0 ? mut : good ? '#2f8a3e' : '#c2502c'); } }
    g.fillStyle = line; g.fillRect(L, y + 56, R - L, 2); y += 58;
  });
  /* kilo grafiği */
  const ws = M.filter(m => m.weight); if (ws.length > 1 && y < H - 420) {
    y += 50; T('KİLO', L, y, F(800, 30)); y += 20;
    const gh = 260, ys = ws.map(m => +m.weight), lo = Math.min(...ys) - .5, hi = Math.max(...ys) + .5, t0 = parseD(ws[0].date), t1 = parseD(ws[ws.length - 1].date);
    const X = d => L + 40 + (t1 - t0 ? (parseD(d) - t0) / (t1 - t0) : .5) * (R - L - 80), Y = v => y + 20 + (1 - (v - lo) / (hi - lo)) * (gh - 40);
    g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(L, y, R - L, gh);
    g.strokeStyle = limeD; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); ws.forEach((m, i) => i ? g.lineTo(X(m.date), Y(+m.weight)) : g.moveTo(X(m.date), Y(+m.weight))); g.stroke();
    ws.forEach(m => { g.fillStyle = limeD; g.beginPath(); g.arc(X(m.date), Y(+m.weight), 8, 0, 7); g.fill(); T(fmtN(m.weight), X(m.date), Y(+m.weight) - 16, F(600, 20), ink, 'center'); });
  }
  T('Sabah, aç karnına ölçüldü · bakiozesmenn.github.io/bell2bell · ilk gongdan son gonga', W / 2, H - 70, F(400, 18, 'Barlow'), mut, 'center');
  g.fillStyle = lime; g.fillRect(0, H - 24, W, 24);
  /* JPEG → PDF */
  const jpg = await new Promise(r => cv.toBlob(r, 'image/jpeg', .9));
  const pdf = jpegPdf(new Uint8Array(await jpg.arrayBuffer()), W, H);
  const name = `BELL2BELL-Olculer-${today()}.pdf`;
  const file = new File([pdf], name, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Vücut ölçüleri' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/* tek JPEG görselden tek sayfalık A4 PDF */
function jpegPdf(jpg, w, h) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); (Array.isArray(body) ? body : [body]).forEach(put); put('\nendobj\n'); };
  const PW = 595.28, PH = 841.89, cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream']);
  obj(5, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
  const xref = len;
  put(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* ---------- haftalık PDF ---------- */
const pdfUrl = n => `pdf/bell2bell-hafta-${n}.pdf`;
function pdfButtons(wk) {
  const cur = wk.pre ? 1 : wk.n;
  return `<div class="pdfs">${WEEKS.map(w => `<a class="pdf ${w.n === cur ? 'on' : ''}" href="${pdfUrl(w.n)}" download="BELL2BELL-Hafta-${w.n}.pdf" target="_blank" rel="noopener">
    <span class="num">${w.n}</span><span class="lbl">${esc(w.title)}</span><span class="dl">PDF ↓</span></a>`).join('')}</div>`;
}

/* ---------- müzik ---------- */
const ytm = q => 'https://music.youtube.com/search?q=' + encodeURIComponent(q);
function musicHtml(short) {
  const list = short ? MUSIC.filter(m => m.rocky).slice(0, 3) : MUSIC;
  return `<div class="card music">${list.map(m => `<a class="track" href="${ytm(m.q)}" target="_blank" rel="noopener">
      <span class="tk-ic ${m.rocky ? 'rk' : ''}">${m.rocky ? '🥊' : '♪'}</span>
      <span class="grow"><span class="tk-t">${esc(m.title)}</span><span class="tk-s">${esc(m.sub)}</span></span><span class="tk-go">▶</span></a>`).join('')}
    ${short ? `<button class="link" style="margin-top:10px" data-act="music">Tüm listeler (${MUSIC.length})</button>` : ''}</div>`;
}
function musicSheet() {
  openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:26px">Antrenman müziği</div>
    <div class="mut sm" style="margin-bottom:12px">YouTube Music'te açılır. Rocky listeleri 🥊 işaretli.</div>${musicHtml(false)}
    <button class="btn block ghost" style="margin-top:14px" data-act="close">Kapat</button>`);
}

/* ---------- sabah rutini ---------- */
const morningKeys = () => MORNING.items.flatMap((it, i) => Array.from({ length: it.sets }, (_, k) => `${i}-${k}`));
const morningDone = d => { const m = S.morning[d] || {}; return morningKeys().every(k => m[k]); };
function morningHtml(t) {
  const m = S.morning[t] || {}, all = morningDone(t);
  return `<h2 class="h2">${esc(MORNING.title)} <small>${all ? 'tamam ✓' : 'uyanınca · ~8 dk'}</small></h2>
    <div class="card morning ${all ? 'all' : ''}">
      ${MORNING.items.map((it, i) => `<div class="mrow">
        <button class="grow mname" data-act="ex" data-ex="${it.ex}"><div style="font-weight:600">${esc(EX[it.ex].name)}</div><div class="sm mut">${it.sets} × ${esc(it.reps)}</div></button>
        <div class="mboxes">${Array.from({ length: it.sets }, (_, k) => `<button class="mbox ${m[i + '-' + k] ? 'on' : ''}" data-act="morning" data-k="${i}-${k}" aria-label="${esc(EX[it.ex].name)} set ${k + 1}">${k + 1}</button>`).join('')}</div></div>`).join('')}
      <div class="sm mut" style="margin-top:10px">${esc(MORNING.note)}</div></div>`;
}

/* ---------- PROGRAM ---------- */
function renderProgram() {
  const wk = weekInfo(), day = S.progDay || nextDay(), D = DAYS[day];
  let h = `<div class="h1">Program</div><div class="mut sm">${fmtD(PROGRAM_START)} – ${fmtD(addDays(PROGRAM_START, PROGRAM_WEEKS * 7 - 1))} · ölçüm ${fmtD(MEASURE_DAY)}</div>`;
  h += `<div class="phases" style="margin-top:16px">${WEEKS.map(w => `<div class="ph ${!wk.pre && !wk.post && w.n === wk.n ? 'now' : ''} ${(!wk.pre && w.n < wk.n) || wk.post ? 'past' : ''}"><div class="num">${w.n}</div><div class="t">${esc(w.title)}</div></div>`).join('')}</div>`;
  h += `<div class="card" style="margin-top:10px">${WEEKS.map(w => {
    const s0 = addDays(PROGRAM_START, (w.n - 1) * 7), now = !wk.pre && !wk.post && w.n === wk.n;
    return `<div class="wk ${now ? 'now' : ''}"><span class="n">${w.n}</span><div class="grow"><div class="row" style="justify-content:space-between;gap:8px"><b>${esc(w.title)}${now ? ' · bu hafta' : ''}</b><span class="sm mut">${fmtD(s0)} – ${fmtD(addDays(s0, 6))}</span></div><div class="sm">${esc(w.text)}</div></div></div>`;
  }).join('')}<div class="wk"><span class="n">✓</span><div class="grow"><div class="row" style="justify-content:space-between;gap:8px"><b>Ölçüm ve aylık değerlendirme</b><span class="sm mut">${fmtD(MEASURE_DAY)}</span></div><div class="sm">Sabah aç karnına kilo ve ölçüler — Kayıt sekmesinden gir.</div></div></div></div>`;

  h += `<h2 class="h2">Haftalık PDF <small>antrenman + beslenme</small></h2>${pdfButtons(wk)}`;
  h += `<div class="seg days" style="margin-top:22px">${ROTATION.map(k => `<button data-act="progDay" data-v="${k}" data-day="${k}" class="${k === day ? 'on' : ''}">${k}</button>`).join('')}</div>`;
  h += `<div data-day="${day}"><h2 class="h2" style="margin-top:18px">${esc(D.title)} <small>~${D.min} dk · ${D.items.length} hareket</small></h2>`;

  h += `<details class="card"><summary class="lbl" style="cursor:pointer;list-style:none">Isınma · ~6 dk ▾</summary><ul class="warm" style="margin-top:10px">${WARMUP.map((w, i) => `<li><span class="n">${i + 1}</span><span class="grow">${esc(w.t)}</span>${w.ex ? `<button class="link" data-act="ex" data-ex="${w.ex}">izle</button>` : ''}</li>`).join('')}</ul></details>`;

  h += `<div style="margin-top:10px">`;
  D.items.forEach((it, i) => {
    const ex = EX[it.ex], sets = setsFor(it, i, wk);
    h += `<button class="ex compact" style="width:100%;text-align:left" data-act="ex" data-ex="${it.ex}" data-day="${day}" data-i="${i}">
      ${vid(it.ex, '', '')}
      <div class="ex-b"><div class="ex-name">${esc(upName(ex.name))}</div><div class="ex-mus">${esc(ex.muscle)}</div>
      <div class="dose"><span class="hl">${sets} × ${esc(it.reps)}</span>${it.rest ? `<span class="soft">${it.rest} sn</span>` : ''}${ex.perSide ? '<span class="soft">tek taraf</span>' : ''}${it.optional ? '<span class="soft">ops.</span>' : ''}</div></div></button>`;
  });
  h += `</div><button class="btn block" style="margin-top:16px;background:var(--dc)" data-act="start" data-day="${day}">${IC.play} ${day} gününü başlat</button></div>`;

  h += `<h2 class="h2">Haftalık takvim</h2><div class="card">${[1, 2, 3, 4, 5, 6, 0].map(wd => { const k = SCHEDULE[wd], m = MORNING.days.includes(wd);
    return `<div class="dinner" ${k ? `data-day="${k}"` : ''}><span class="n" ${k ? 'style="background:var(--dc);color:#0a0c0b"' : ''}>${k || '–'}</span><div class="grow"><div style="font-weight:600">${WDL[wd]}</div><div class="sm">${k ? esc(DAYS[k].title) : 'Dinlenme · yürüyüş'}${m ? ' · sabah şınav + plank' : ''}</div></div></div>`; }).join('')}</div>`;
  h += `<h2 class="h2">Kurallar</h2><div class="card"><ul class="warm">${RULES.map((r, i) => `<li><span class="n">${i + 1}</span><span>${esc(r)}</span></li>`).join('')}</ul></div>`;
  view.innerHTML = h;
}

function exSheet(exId, dayKey, idx) {
  const ex = EX[exId], wk = weekInfo();
  const it = dayKey != null ? DAYS[dayKey].items[idx] : null;
  const hist = historyFor(exId);
  const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.yt + ' form');
  openSheet(`<div class="grab"></div>
    ${vid(exId)}
    <div class="ex-name" style="font-size:28px">${esc(upName(ex.name))}</div>
    <div class="ex-mus">${esc(ex.muscle)}</div>
    ${it ? `<div class="dose" data-day="${dayKey}"><span class="hl">${setsFor(it, idx, wk)} × ${esc(it.reps)}</span>${it.rest ? `<span>${it.rest} sn dinlenme</span>` : ''}<span class="soft">Hafta ${wk.n} · ${wk.rir} tekrar kala</span></div>` : ''}
    <ul class="cues">${(ex.cues || []).map(c => `<li>${esc(c)}</li>`).join('')}</ul>
    ${ex.side ? `<div class="side">${esc(ex.side)}</div>` : ''}
    ${hist.length ? `<div class="lbl" style="margin-top:18px">Geçmiş</div><div class="hist">${hist.map(x => `<div><span class="mut">${esc(relDay(x.date))}</span><span>${esc(setsText(x.sets, ex))}</span></div>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:18px;justify-content:space-between">
      <a class="link" href="${yt}" target="_blank" rel="noopener">YouTube'da izle</a>
      <button class="btn sm ghost" data-act="close">Kapat</button></div>`);
}

/* ---------- BESLENME ---------- */
function renderFood() {
  const N = NUTRITION, T = N.targets, t = today();
  const mode = S.foodMode || (S.office[t] ? 'office' : 'home');
  let h = `<div class="h1">Beslenme</div><div class="mut sm">Recomp: kas kazan, yağ oranını düşür</div>`;
  h += `<div class="macros" style="margin-top:16px">
    <div class="macro"><div class="num">${T.kcal}</div><div class="lbl">kcal</div></div>
    <div class="macro" style="background:#161c0c"><div class="num" style="color:var(--lime)">${T.protein}g</div><div class="lbl">Protein</div></div>
    <div class="macro"><div class="num">${T.carb}g</div><div class="lbl">Karb.</div></div>
    <div class="macro"><div class="num">${T.fat}g</div><div class="lbl">Yağ</div></div></div>`;

  h += `<h2 class="h2">Günlük plan</h2>
    <div class="seg"><button class="${mode === 'home' ? 'on' : ''}" data-act="foodMode" data-v="home">Ev günü</button><button class="${mode === 'office' ? 'on' : ''}" data-act="foodMode" data-v="office">Ofis günü</button></div>
    <div class="card" style="margin-top:10px">${mealsHtml(mode === 'office' ? N.office : N.home, t, false)}</div>`;

  const di = dinnerIdx(t);
  h += `<h2 class="h2">Akşam rotasyonu <small>bugün: ${di + 1}</small></h2><div class="card">${N.dinners.map((d, i) => `<div class="dinner ${i === di ? 'today' : ''}"><span class="n">${i + 1}</span><div class="grow"><div style="font-weight:600">${esc(d.title)}</div><div class="sm">${esc(d.side)}</div></div></div>`).join('')}</div>`;

  h += `<h2 class="h2">Pazar hazırlığı <small><button class="link" data-act="resetPrep">sıfırla</button></small></h2><div class="card">${N.prep.map((p, i) => checkHtml('prep', i, p, S.prep[i])).join('')}</div>`;

  const sh = N.shopping;
  h += `<h2 class="h2">Alışveriş <small><button class="link" data-act="resetShop">listeyi sıfırla</button></small></h2>
    <div class="card"><div class="lbl" style="margin-bottom:6px">Her hafta</div>${sh.weekly.map((x, i) => checkHtml('shop', 'w' + i, x, S.shop['w' + i])).join('')}</div>
    <div class="card"><div class="lbl" style="margin-bottom:6px">2–4 haftada bir</div>${sh.monthly.map((x, i) => checkHtml('shop', 'm' + i, x, S.shop['m' + i])).join('')}</div>
    <div class="mut sm" style="margin-top:8px">${esc(sh.budget)}</div>`;

  { const wk = weekInfo(), n = wk.pre ? 1 : wk.n;
    h += `<a class="btn block ghost" style="margin-top:16px" href="${pdfUrl(n)}" download="BELL2BELL-Hafta-${n}.pdf" target="_blank" rel="noopener">Hafta ${n} programı + beslenme · PDF ↓</a>`; }
  h += `<h2 class="h2">Notlar</h2><div class="card"><ul class="warm">${N.notes.map((n, i) => `<li><span class="n">${i + 1}</span><span>${esc(n)}</span></li>`).join('')}</ul></div>`;
  view.innerHTML = h;
}
function checkHtml(group, key, text, on) {
  return `<button class="check ${on ? 'on' : ''}" data-act="check" data-g="${group}" data-k="${key}"><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span>${esc(text)}</span></button>`;
}

/* ---------- KAYIT ---------- */
function renderLog() {
  const t = today(), mon = mondayOf(t);
  const list = sessionsDesc();
  const weekN = S.sessions.filter(s => s.date >= mon).length;
  const totalSets = S.sessions.reduce((n, s) => n + doneSets(s), 0);
  let h = `<div class="h1">Kayıt</div>`;
  h += `<div class="stats" style="margin-top:14px">
    <div class="stat"><div class="num">${S.sessions.length}</div><div class="lbl">Antrenman</div></div>
    <div class="stat"><div class="num">${weekN}<span class="mut" style="font-size:20px">/4</span></div><div class="lbl">Bu hafta</div></div>
    <div class="stat"><div class="num">${totalSets}</div><div class="lbl">Toplam set</div></div></div>`;

  /* hacim grafiği */
  const last = list.slice(0, 12).reverse();
  if (last.length) {
    const W = 340, H = 140, max = Math.max(...last.map(volumeOf), 1), bw = W / 12;
    const col = { A: 'var(--lime)', B: 'var(--coral)', C: 'var(--sky)', D: 'var(--violet)' };
    h += `<h2 class="h2">Hacim <small>kg × tekrar</small></h2><div class="card"><svg class="chart" viewBox="0 0 ${W} ${H + 18}">
      ${last.map((s, i) => { const v = volumeOf(s), bh = Math.max(3, v / max * H); return `<rect x="${i * bw + 4}" y="${H - bh}" width="${bw - 8}" height="${bh}" rx="4" fill="${col[s.day]}"/><text x="${i * bw + bw / 2}" y="${H + 14}" text-anchor="middle">${s.day}</text>`; }).join('')}
    </svg></div>`;
  }

  /* ölçüler */
  h += `<h2 class="h2">Koça eşitleme</h2>${syncCard()}`;

  /* rekorlar */
  const rec = records();
  if (rec.length) {
    h += `<h2 class="h2">En iyiler</h2><div class="card">${rec.map(r => `<div class="dinner"><div class="grow"><div style="font-weight:600">${esc(EX[r.ex].name)}</div><div class="sm">${esc(relDay(r.date))}</div></div><div class="num" style="font-size:20px">${r.kg} kg × ${r.reps}</div></div>`).join('')}</div>`;
  }

  /* geçmiş */
  h += `<h2 class="h2">Geçmiş</h2>`;
  h += list.length ? `<div class="card">${list.map(s => `<button class="sess" data-act="sess" data-id="${s.id}" data-day="${s.day}"><span class="l">${s.day}</span><div class="grow"><div style="font-weight:600">${esc(DAYS[s.day].title)}</div><div class="sm mut">${esc(relDay(s.date))} · ${doneSets(s)} set · ${clock(s.end - s.start)}${s.rpe ? ` · zorluk ${s.rpe}` : ''}</div></div><span class="num mut" style="font-size:18px">${volumeOf(s).toLocaleString('tr-TR')}</span></button>`).join('')}</div>`
    : `<div class="card empty">Henüz antrenman yok. İlk antrenmanı bitirince burada görünecek.</div>`;

  /* veri */
  h += `<h2 class="h2">Veri</h2><div class="card">
    <div class="sm mut">Kayıtların yalnızca bu telefonda saklanır. Arada bir yedek al.</div>
    <div class="row" style="margin-top:12px;flex-wrap:wrap;gap:8px">
      <button class="btn sm ghost" data-act="export">Yedek indir</button>
      <button class="btn sm ghost" data-act="import">Yedek yükle</button>
      <button class="btn sm ghost" data-act="credits">Video kaynakları</button></div></div>
    <div class="foot">BELL2BELL v${APP_VERSION} · ilk gongdan son gonga</div>`;
  view.innerHTML = h;
}

const MFIELDS = [['weight', 'Kilo', 'kg'], ['bf', 'Yağ oranı', '%'], ['waist', 'Bel', 'cm'], ['chest', 'Göğüs', 'cm'], ['armR', 'Sağ kol', 'cm'], ['armL', 'Sol kol', 'cm'], ['hip', 'Kalça', 'cm']];
const GOOD_UP = { chest: 1, armR: 1, armL: 1 };
function measHtml() {
  const M = [...S.meas].sort((a, b) => a.date.localeCompare(b.date));
  if (!M.length) return `<div class="card empty">Başlangıç ölçülerini ekle — 4 haftanın sonunda (${fmtD(MEASURE_DAY)}) farkı burada görürsün.</div>`;
  const f = M[0], l = M[M.length - 1];
  let rows = MFIELDS.filter(([k]) => M.some(m => m[k] != null && m[k] !== '')).map(([k, lab, u]) => {
    const a = f[k], b = l[k];
    let d = '';
    if (M.length > 1 && a != null && b != null && a !== '' && b !== '') {
      const x = Math.round((b - a) * 10) / 10;
      const good = GOOD_UP[k] ? x > 0 : x < 0;
      d = x === 0 ? '<span class="delta">±0</span>' : `<span class="delta ${good ? 'up' : 'down'}">${x > 0 ? '+' : ''}${String(x).replace('.', ',')}</span>`;
    }
    const n = v => v == null || v === '' ? '–' : String(v).replace('.', ',');
    return `<tr><td>${lab}</td><td>${n(a)} ${u}</td>${M.length > 1 ? `<td>${n(b)} ${u} ${d}</td>` : ''}</tr>`;
  }).join('');
  const ws = M.filter(m => m.weight);
  let chart = '';
  if (ws.length > 1) {
    const W = 340, H = 110, ys = ws.map(m => +m.weight), lo = Math.min(...ys) - .5, hi = Math.max(...ys) + .5;
    const t0 = parseD(ws[0].date), t1 = parseD(ws[ws.length - 1].date);
    const X = d => 20 + (t1 - t0 ? (parseD(d) - t0) / (t1 - t0) : .5) * (W - 40);
    const Y = v => 10 + (1 - (v - lo) / (hi - lo)) * (H - 20);
    chart = `<svg class="chart" viewBox="0 0 ${W} ${H}" style="margin-bottom:6px"><polyline fill="none" stroke="var(--lime)" stroke-width="2.5" stroke-linejoin="round" points="${ws.map(m => `${X(m.date)},${Y(+m.weight)}`).join(' ')}"/>${ws.map(m => `<circle cx="${X(m.date)}" cy="${Y(+m.weight)}" r="3.5" fill="var(--lime)"/>`).join('')}</svg>`;
  }
  return `<div class="card">${chart}<table class="mtable"><tr><th></th><th>${fmtD(f.date)}</th>${M.length > 1 ? `<th>${fmtD(l.date)}</th>` : ''}</tr>${rows}</table>
    <div style="margin-top:10px"><button class="link" data-act="measList">Tüm ölçümler (${M.length})</button></div></div>`;
}
function records() {
  const best = {};
  for (const s of S.sessions) for (const it of s.items) {
    const ex = EX[it.ex]; if (!ex || ex.bw || ex.timed || ex.cardio) continue;
    for (const x of it.sets) if (x.done && +x.kg > 0 && +x.reps > 0) {
      const e1 = +x.kg * (1 + x.reps / 30);
      if (!best[it.ex] || e1 > best[it.ex].e1) best[it.ex] = { ex: it.ex, kg: +x.kg, reps: +x.reps, date: s.date, e1 };
    }
  }
  return Object.values(best).sort((a, b) => b.e1 - a.e1).slice(0, 8);
}

/* ---------- ANTRENMAN ---------- */
function newActive(day) {
  const wk = weekInfo();
  return {
    day, week: wk.n, start: Date.now(),
    items: DAYS[day].items.map((it, i) => {
      const last = lastFor(it.ex), n = setsFor(it, i, wk);
      return {
        ex: it.ex, reps: it.reps, rest: it.rest, target: n,
        sets: Array.from({ length: n }, (_, k) => {
          const l = last && (last.sets[k] || last.sets[last.sets.length - 1]);
          return { kg: l && l.kg ? l.kg : '', reps: '', ph: l ? l.reps : '', done: false };
        }),
      };
    }),
  };
}
function renderWorkout() {
  const A = S.active, D = DAYS[A.day], wk = WEEKS[A.week - 1] || WEEKS[0];
  const tot = A.items.reduce((n, it) => n + it.sets.length, 0), done = A.items.reduce((n, it) => n + it.sets.filter(x => x.done).length, 0);
  let h = `<div data-day="${A.day}">
    <div class="wo-head"><span class="wo-letter">${A.day}</span>
      <div class="grow"><div class="ex-name" style="font-size:20px">${esc(D.title)}</div><div class="mut sm">Hafta ${A.week} · ${wk.rir} tekrar kala</div></div>
      <div style="text-align:right"><div class="wo-time" id="woTime">${clock(Date.now() - A.start)}</div><button class="link" style="font-size:13px" data-act="music">🥊 müzik</button></div></div>
    <div class="wo-prog"><i id="woBar" style="width:${tot ? done / tot * 100 : 0}%"></i></div>
    <details class="card" style="margin-bottom:10px"><summary class="lbl" style="cursor:pointer;list-style:none">Isınma · ~6 dk ▾</summary><ul class="warm" style="margin-top:10px">${WARMUP.map((w, i) => `<li><span class="n">${i + 1}</span><span class="grow">${esc(w.t)}</span>${w.ex ? `<button class="link" data-act="ex" data-ex="${w.ex}">izle</button>` : ''}</li>`).join('')}</ul></details>`;
  A.items.forEach((it, i) => { h += woCard(it, i); });
  h += `<button class="btn block" style="margin-top:18px;background:var(--dc)" data-act="finish">Antrenmanı bitir</button>
    <div style="text-align:center;margin-top:14px"><button class="link" data-act="discard">Antrenmanı iptal et</button></div></div>`;
  view.innerHTML = h;
}
function woCard(it, i) {
  const ex = EX[it.ex], last = lastFor(it.ex), tip = progressTip(it, last);
  const allDone = it.sets.length && it.sets.every(x => x.done);
  const kgCol = !(ex.bw || ex.timed || ex.cardio);
  const u = unitOf(ex);
  const cols = kgCol ? '30px 1fr 1fr 52px' : '30px 1fr 52px';
  let rows = `<div class="set hd" style="grid-template-columns:${cols}"><span></span>${kgCol ? '<span>kg</span>' : ''}<span>${u}${ex.perSide ? ' / taraf' : ''}</span><span></span></div>`;
  it.sets.forEach((x, k) => {
    rows += `<div class="set ${x.done ? 'done' : ''}" style="grid-template-columns:${cols}" data-i="${i}" data-k="${k}">
      <span class="sn">${k + 1}</span>
      ${kgCol ? `<input inputmode="decimal" data-f="kg" value="${esc(x.kg)}" placeholder="kg" aria-label="${k + 1}. set kilo">` : ''}
      <input inputmode="numeric" data-f="reps" value="${esc(x.reps)}" placeholder="${esc(x.ph || hiOf(it.reps) || '')}" aria-label="${k + 1}. set ${u}">
      <button class="ck" data-act="ck" aria-label="${k + 1}. seti tamamla">${IC.check}</button></div>`;
  });
  return `<article class="ex ${allDone ? 'done-all' : ''}" id="ex${i}">
    ${vid(it.ex, `<span class="idx">${i + 1}</span>`)}
    <div class="ex-b">
      <div class="row"><div class="grow"><div class="ex-name">${esc(upName(ex.name))}</div><div class="ex-mus">${esc(ex.muscle)}</div></div>
        <button class="link" data-act="ex" data-ex="${it.ex}">nasıl?</button></div>
      <div class="dose"><span class="hl">${it.target} × ${esc(it.reps)}</span>${it.rest ? `<span>${it.rest} sn</span>` : ''}${ex.perSide ? '<span class="soft">soldan başla</span>' : ''}</div>
      ${last ? `<div class="last"><span class="lbl">Geçen</span><b>${esc(setsText(last.sets, ex))}</b><span>${esc(relDay(last.date))}</span></div>` : ''}
      ${tip ? `<div class="tip">${esc(tip)}</div>` : ''}
      <div class="sets">${rows}</div>
      <div class="set-tools"><button data-act="addSet" data-i="${i}">+ set</button>${it.sets.length > 1 ? `<button data-act="rmSet" data-i="${i}">− set</button>` : ''}</div>
    </div></article>`;
}
function updateProgress() {
  const A = S.active; if (!A) return;
  const tot = A.items.reduce((n, it) => n + it.sets.length, 0), done = A.items.reduce((n, it) => n + it.sets.filter(x => x.done).length, 0);
  const b = $('#woBar'); if (b) b.style.width = (tot ? done / tot * 100 : 0) + '%';
}
function startWorkout(day) {
  if (S.active) { S.tab = 'today'; render(); return; }
  S.active = newActive(day);
  save(); closeSheet(); render();
  keepAwake(true);
}
function finishSheet() {
  const A = S.active, done = A.items.reduce((n, it) => n + it.sets.filter(x => x.done).length, 0);
  if (!done) { toast('Önce en az bir seti tamamla'); return; }
  const vol = volumeOf(A);
  openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:28px">Antrenman bitti</div>
    <div class="stats" style="margin-top:14px"><div class="stat"><div class="num">${clock(Date.now() - A.start)}</div><div class="lbl">Süre</div></div>
      <div class="stat"><div class="num">${done}</div><div class="lbl">Set</div></div><div class="stat"><div class="num">${vol.toLocaleString('tr-TR')}</div><div class="lbl">Hacim</div></div></div>
    <div class="lbl" style="margin:18px 0 8px">Ne kadar zorladı? (1–10)</div>
    <div class="rpe">${Array.from({ length: 10 }, (_, i) => `<button data-act="rpe" data-v="${i + 1}">${i + 1}</button>`).join('')}</div>
    <div class="field" style="margin-top:14px"><span class="lbl">Not</span><textarea id="woNote" placeholder="Ağrı, enerji, rekor…"></textarea></div>
    <button class="btn block" style="margin-top:16px" data-act="saveWo">Kaydet</button>
    <div style="text-align:center;margin-top:12px"><button class="link" data-act="close">Devam et</button></div>`);
}
let pendingRpe = null;
function saveWorkout() {
  const A = S.active;
  const items = A.items.map(it => ({ ex: it.ex, reps: it.reps, sets: it.sets.filter(x => x.done).map(({ kg, reps }) => ({ kg, reps, done: true })) })).filter(it => it.sets.length);
  S.sessions.push({ id: 's' + Date.now().toString(36), day: A.day, date: dstr(new Date(A.start)), week: A.week, start: A.start, end: Date.now(), items, rpe: pendingRpe, note: ($('#woNote') || {}).value || '' });
  S.active = null; S.tab = 'today'; pendingRpe = null;
  save(); stopRest(); closeSheet(); keepAwake(false); render(); queueSync(0);
  toast('Kaydedildi 💪');
}

/* ---------- dinlenme sayacı ---------- */
let rest = null, restTick = null;
const restEl = $('#rest');
function startRest(sec, label) {
  if (!sec) return;
  rest = { end: Date.now() + sec * 1000, total: sec * 1000, label, beeped: false };
  restEl.hidden = false; restEl.classList.remove('end');
  clearInterval(restTick); restTick = setInterval(drawRest, 250); drawRest();
}
function drawRest() {
  if (!rest) return;
  const left = rest.end - Date.now();
  if (left <= 0 && !rest.beeped) {
    rest.beeped = true; beep(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    restEl.classList.add('end');
    setTimeout(() => { if (rest && rest.beeped) stopRest(); }, 4000);
  }
  restEl.innerHTML = `<div><div class="lbl">${left > 0 ? 'Dinlen' : 'Sıradaki set!'} · ${esc(rest.label || '')}</div><div class="t">${clock(Math.max(0, left) + 999)}</div></div>
    <div class="ctl"><button data-act="restAdd" data-v="-15">−15</button><button data-act="restAdd" data-v="15">+15</button><button class="go" data-act="restSkip">Geç</button></div>
    <div class="rb"><i style="width:${Math.max(0, Math.min(100, left / rest.total * 100))}%"></i></div>`;
}
function stopRest() { rest = null; clearInterval(restTick); restEl.hidden = true; restEl.classList.remove('end'); }

let actx = null;
function unlockAudio() {
  if (actx) return;
  try { const C = window.AudioContext || window.webkitAudioContext; actx = new C(); const b = actx.createBuffer(1, 1, 22050), s = actx.createBufferSource(); s.buffer = b; s.connect(actx.destination); s.start(0); } catch (e) { actx = null; }
}
function beep() {
  if (!actx) return;
  try {
    if (actx.state === 'suspended') actx.resume();
    [0, .22, .44].forEach(t => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
      const at = actx.currentTime + t; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.4, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + .18);
      o.start(at); o.stop(at + .2);
    });
  } catch (e) { /* ses yoksa sessiz geç */ }
}
let lock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
    else if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { lock = null; }
}

/* ---------- sheet & toast ---------- */
const sheet = $('#sheet'), sheetBg = $('#sheetBg');
function openSheet(html) {
  unmountVideos(sheet);
  sheet.innerHTML = html; sheet.hidden = false; sheetBg.hidden = false; sheet.scrollTop = 0;
  document.body.style.overflow = 'hidden';
  mountVideos(sheet);
}
function closeSheet() {
  unmountVideos(sheet);
  sheet.hidden = true; sheetBg.hidden = true; sheet.innerHTML = ''; document.body.style.overflow = '';
}
let toastT = null;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms);
}
function confirmSheet(title, text, ok, fn, danger) {
  openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:26px">${esc(title)}</div><p class="mut">${esc(text)}</p>
    <div class="grid2" style="margin-top:14px"><button class="btn ghost" data-act="close">Vazgeç</button><button class="btn ${danger ? 'danger' : ''}" id="okBtn">${esc(ok)}</button></div>`);
  $('#okBtn').onclick = () => { closeSheet(); fn(); };
}

/* ---------- ölçü ---------- */
function measSheet() {
  const last = [...S.meas].sort((a, b) => b.date.localeCompare(a.date))[0] || {};
  openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:26px">Ölçü ekle</div>
    <div class="mut sm">Sabah, aç karnına, tuvaletten sonra ölç.</div>
    <div class="field" style="margin-top:14px"><span class="lbl">Tarih</span><input type="date" id="mDate" value="${today()}"></div>
    <div class="grid2" style="margin-top:10px">${MFIELDS.map(([k, lab, u]) => `<label class="field"><span class="lbl">${lab} (${u})</span><input inputmode="decimal" data-m="${k}" placeholder="${esc(last[k] ?? '')}"></label>`).join('')}</div>
    <button class="btn block" style="margin-top:16px" data-act="saveMeas">Kaydet</button>`);
}
function saveMeas() {
  const date = $('#mDate').value || today(), e = { date };
  let any = false;
  for (const inp of $$('[data-m]', sheet)) {
    const v = inp.value.trim().replace(',', '.');
    if (v !== '' && !isNaN(+v)) { e[inp.dataset.m] = +v; any = true; }
  }
  if (!any) { toast('En az bir ölçü gir'); return; }
  const i = S.meas.findIndex(m => m.date === date);
  if (i >= 0) S.meas[i] = { ...S.meas[i], ...e }; else S.meas.push(e);
  save(); closeSheet(); render(true); toast('Ölçü kaydedildi'); queueSync(0);
}
function measListSheet() {
  const M = [...S.meas].sort((a, b) => b.date.localeCompare(a.date));
  openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:26px">Tüm ölçümler</div>
    ${M.map(m => `<div class="card" style="margin-top:10px"><div class="row"><div class="grow lbl">${esc(fmtDL(m.date))}</div><button class="link" data-act="delMeas" data-d="${m.date}">sil</button></div>
      <div class="sm" style="margin-top:6px">${MFIELDS.filter(([k]) => m[k] != null).map(([k, lab, u]) => `${lab}: <b>${m[k]}</b> ${u}`).join(' · ')}</div></div>`).join('')}
    <button class="btn block ghost" style="margin-top:14px" data-act="close">Kapat</button>`);
}

function sessSheet(id) {
  const s = S.sessions.find(x => x.id === id); if (!s) return;
  openSheet(`<div class="grab"></div><div data-day="${s.day}"><div class="row"><span class="wo-letter">${s.day}</span><div class="grow"><div class="ex-name" style="font-size:24px">${esc(DAYS[s.day].title)}</div>
    <div class="mut sm">${esc(fmtDL(s.date))} · ${clock(s.end - s.start)}${s.rpe ? ` · zorluk ${s.rpe}/10` : ''}</div></div></div>
    <div class="hist" style="margin-top:12px">${s.items.map(it => `<div><span>${esc(EX[it.ex] ? EX[it.ex].name : it.ex)}</span><span class="mut" style="text-align:right">${esc(setsText(it.sets, EX[it.ex] || {}))}</span></div>`).join('')}</div>
    ${s.note ? `<div class="side" style="margin-top:12px">${esc(s.note)}</div>` : ''}
    <div class="grid2" style="margin-top:16px"><button class="btn ghost" data-act="close">Kapat</button><button class="btn danger" data-act="delSess" data-id="${s.id}">Sil</button></div></div>`);
}

async function creditsSheet() {
  let c = {};
  try { c = await (await fetch('media/credits.json')).json(); } catch (e) { /* çevrimdışı */ }
  const rows = Object.entries(c).map(([k, v]) => `<div><span>${esc(v.name)}</span><span class="mut" style="text-align:right">${esc(v.author)} · ${esc(v.license)}</span></div>`).join('');
  openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:26px">Video kaynakları</div>
    <p class="mut sm">Hareket videoları <a href="https://wger.de" target="_blank" rel="noopener">wger.de</a> topluluğundan (CC BY-SA 4.0) alınıp kısaltıldı; fotoğraf döngüleri <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener">free-exercise-db</a> (kamu malı) görsellerinden üretildi. Kısaltılmış videolar da CC BY-SA 4.0 lisanslıdır.</p>
    <p class="mut sm">Logo: Rocky heykeli fotoğrafından (Horcrux, <a href="https://commons.wikimedia.org/wiki/File:Rocky_Statue,_Philadelphia,_PA_2025-03.jpg" target="_blank" rel="noopener">Wikimedia Commons</a>, CC BY-SA 4.0) silüet olarak uyarlandı; logo da CC BY-SA 4.0.</p>
    <div class="hist">${rows || '<div class="mut">Liste yüklenemedi.</div>'}</div>
    <button class="btn block ghost" style="margin-top:14px" data-act="close">Kapat</button>`);
}

/* ---------- yedek ---------- */
function exportData() {
  const data = { app: 'bell2bell', v: 1, exported: new Date().toISOString(), sessions: S.sessions, meas: S.meas, water: S.water };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `bell2bell-yedek-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('#fileIn').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!['bell2bell', 'hacim'].includes(d.app) || !Array.isArray(d.sessions)) throw new Error('format');
    confirmSheet('Yedeği yükle', `${d.sessions.length} antrenman ve ${(d.meas || []).length} ölçüm yüklenecek. Bu telefondaki mevcut kayıtların yerini alır.`, 'Yükle', () => {
      S.sessions = d.sessions; S.meas = d.meas || []; S.water = d.water || {};
      save(); render(); toast('Yedek yüklendi');
    });
  } catch (err) { toast('Bu dosya bir BELL2BELL yedeği değil'); }
});

/* ---------------- olaylar ---------------- */
document.addEventListener('pointerdown', unlockAudio, { once: true });

$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]'); if (!b) return;
  S.tab = b.dataset.tab; save(); render();
});
sheetBg.addEventListener('click', closeSheet);

function onAct(e) {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, t = today();
  switch (a) {
    case 'start': startWorkout(el.dataset.day); break;
    case 'pickDay':
      openSheet(`<div class="grab"></div><div class="ex-name" style="font-size:26px">Hangi gün?</div><div class="mut sm">Takvime göre: ${nextDay()}</div>
        ${ROTATION.map(k => `<button class="sess" data-act="start" data-day="${k}"><span class="l">${k}</span><div class="grow"><div style="font-weight:600">${esc(DAYS[k].title)}</div><div class="sm mut">${DAYS[k].items.length} hareket · ~${DAYS[k].min} dk</div></div></button>`).join('')}`);
      break;
    case 'water': {
      const i = +el.dataset.i, w = S.water[t] || 0;
      S.water[t] = (i + 1 === w) ? i : i + 1; save(); render(true); queueSync(); break;
    }
    case 'morning': {
      const m = S.morning[t] || (S.morning[t] = {}), k = el.dataset.k; m[k] = !m[k]; save(); queueSync();
      const wasAll = el.closest('.morning').classList.contains('all');
      if (morningDone(t) !== wasAll) render(true); else el.classList.toggle('on', !!m[k]);
      if (m[k] && MORNING.items[+k.split('-')[0]].ex === 'plank') startRest(60, 'Plank · 60 sn');
      break;
    }
    case 'office': S.office[t] = el.dataset.v === '1'; save(); render(true); break;
    case 'foodMode': S.foodMode = el.dataset.v; save(); render(true); break;
    case 'progDay': S.progDay = el.dataset.v; save(); render(true); break;
    case 'ex': exSheet(el.dataset.ex, el.dataset.day ?? null, el.dataset.i != null ? +el.dataset.i : null); break;
    case 'close': closeSheet(); break;
    case 'check': {
      const g = el.dataset.g, k = el.dataset.k; S[g][k] = !S[g][k]; save();
      el.classList.toggle('on', !!S[g][k]); break;
    }
    case 'resetShop': S.shop = {}; save(); render(true); break;
    case 'resetPrep': S.prep = {}; save(); render(true); break;
    case 'meas': measSheet(); break;
    case 'saveMeas': saveMeas(); break;
    case 'measList': measListSheet(); break;
    case 'delMeas': S.meas = S.meas.filter(m => m.date !== el.dataset.d); save(); closeSheet(); render(true); queueSync(); break;
    case 'sess': sessSheet(el.dataset.id); break;
    case 'delSess': {
      const id = el.dataset.id;
      confirmSheet('Antrenmanı sil', 'Bu kayıt kalıcı olarak silinecek.', 'Sil', () => { S.sessions = S.sessions.filter(s => s.id !== id); save(); render(true); queueSync(); }, true);
      break;
    }
    case 'export': exportData(); break;
    case 'import': $('#fileIn').click(); break;
    case 'credits': creditsSheet(); break;
    case 'music': musicSheet(); break;
    case 'syncSetup': syncSheet(); break;
    case 'syncSave': {
      const v = ($('#syncToken') || {}).value || '';
      if (v.trim()) setToken(v.trim());
      closeSheet(); S.syncDirty = true; save(); render(true); doSync(true); break;
    }
    case 'syncNow': S.syncDirty = true; save(); doSync(true); break;
    case 'syncForget': confirmSheet('Anahtarı sil', 'Bu telefon kayıtları göndermeyi bırakır. Depodaki kayıtlar silinmez.', 'Sil', () => { setToken(''); render(true); }, true); break;
    case 'measPdf': measPdf(); break;
    case 'measAll': measListSheet(); break;
    /* antrenman */
    case 'ck': {
      const row = el.closest('.set'), i = +row.dataset.i, k = +row.dataset.k, it = S.active.items[i], x = it.sets[k];
      x.done = !x.done;
      if (x.done && x.reps === '') { const prev = k > 0 ? it.sets[k - 1].reps : ''; x.reps = String(prev || x.ph || hiOf(it.reps) || '');const inp = row.querySelector('[data-f="reps"]'); if (inp) inp.value = x.reps; }
      row.classList.toggle('done', x.done);
      $('#ex' + i).classList.toggle('done-all', it.sets.every(s => s.done));
      save(); updateProgress();
      if (x.done) {
        const nextUndone = it.sets.findIndex(s => !s.done);
        if (it.rest) startRest(it.rest, nextUndone >= 0 ? `${EX[it.ex].name} · set ${nextUndone + 1}` : 'Sıradaki hareket');
        if (nextUndone >= 0 && x.kg !== '') { /* sonraki setin kilosu boşsa aynı kiloyla doldur */
          const n = it.sets[nextUndone]; if (n.kg === '') { n.kg = x.kg; const r = $(`.set[data-i="${i}"][data-k="${nextUndone}"] [data-f="kg"]`); if (r) r.value = x.kg; save(); }
        }
      }
      break;
    }
    case 'addSet': {
      const it = S.active.items[+el.dataset.i], l = it.sets[it.sets.length - 1];
      it.sets.push({ kg: l ? l.kg : '', reps: '', ph: l ? (l.reps || l.ph) : '', done: false }); save(); render(true); break;
    }
    case 'rmSet': { const it = S.active.items[+el.dataset.i]; if (it.sets.length > 1) it.sets.pop(); save(); render(true); break; }
    case 'finish': finishSheet(); break;
    case 'rpe': pendingRpe = +el.dataset.v; $$('.rpe button', sheet).forEach(b => b.classList.toggle('on', b === el)); break;
    case 'saveWo': saveWorkout(); break;
    case 'discard':
      confirmSheet('Antrenmanı iptal et', 'Bu antrenmandaki setler kaydedilmeyecek.', 'İptal et', () => { S.active = null; save(); stopRest(); keepAwake(false); render(); }, true);
      break;
    case 'restAdd': if (rest) { rest.end += (+el.dataset.v) * 1000; rest.total = Math.max(rest.total, rest.end - Date.now()); rest.beeped = false; restEl.classList.remove('end'); drawRest(); } break;
    case 'restSkip': stopRest(); break;
  }
}
document.addEventListener('click', onAct);

view.addEventListener('input', e => {
  const inp = e.target.closest('input[data-f]'); if (!inp || !S.active) return;
  const row = inp.closest('.set'), x = S.active.items[+row.dataset.i].sets[+row.dataset.k];
  x[inp.dataset.f] = inp.value.replace(',', '.').trim();
  save();
});

/* süre sayacı */
setInterval(() => {
  if (!S.active) return;
  const el = $('#woTime'); if (el) el.textContent = clock(Date.now() - S.active.start);
}, 1000);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (S.active) keepAwake(true);
    if (rest) drawRest();
    if (swReg) swReg.update().catch(() => {});
    if (S.syncDirty) queueSync(500);
    /* gün değiştiyse ekranı tazele */
    if (!S.active && view.dataset.date !== today()) render(true);
  }
});

/* ---------------- service worker (çevrimdışı + otomatik güncelleme) ---------------- */
let swReg = null;
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => { swReg = r; r.update().catch(() => {}); }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadCtrl || reloading) return;
    if (S.active) { toast('Yeni sürüm hazır — antrenmandan sonra açılacak'); return; }
    reloading = true; location.reload();
  });
}

/* ---------------- açılış: logo + motivasyon cümlesi ---------------- */
(function splash() {
  const el = $('#splash'); if (!el) return;
  let i = Math.floor(Math.random() * QUOTES.length);
  try { const last = +localStorage.getItem('b2b.q'); if (i === last) i = (i + 1) % QUOTES.length; localStorage.setItem('b2b.q', i); } catch (e) { /* önemsiz */ }
  $('#spQuote').textContent = QUOTES[i];
  const hide = () => { if (el.classList.contains('out')) return; el.classList.add('out'); document.body.classList.remove('splashing'); setTimeout(() => el.remove(), 600); };
  el.addEventListener('click', hide);
  setTimeout(hide, 2600);
})();

render();
if (S.syncDirty && getToken()) queueSync(1500);
if (S.active) { keepAwake(true); }
