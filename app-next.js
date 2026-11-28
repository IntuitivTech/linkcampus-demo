// LinkCampus v3 client: two-sided profiles, startups, opportunities for you, warm intros, profile strength, hires.
// Loaded after app.js and app-plus.js; it replaces some of their views and then starts the app.
'use strict';

Object.assign(P, {
  rocket: '<path d="M5 15c-1.5 1.3-2 4-2 6 2 0 4.7-.5 6-2"/><path d="M9 18 6 15c1.5-5 5-10 14-12-1.5 9-6.5 12.5-11.5 14z"/><circle cx="14.5" cy="9.5" r="1.6"/>',
  intro: '<circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="12" r="2.5"/><circle cx="12" cy="5" r="2.5"/><path d="M7 10.5 10 7M17 10.5 14 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
});

const PARTNER = `<span class="chip partner" title="A company, hotel or university checked by LinkCampus">${icon('check', 'width="12" height="12"')} Verified partner</span>`;
const daysUntil = d => d ? Math.ceil((new Date(d + 'T23:59') - Date.now()) / 864e5) : null;
const closing = o => { const n = daysUntil(o.deadline); return n !== null && n >= 0 && n <= 3; };
const typeLabel = t => ({ 'Side job': 'Side jobs', Startup: 'Startups', Internship: 'Internships', Job: 'Jobs', Project: 'Projects', Event: 'Events', Scholarship: 'Scholarships' }[t] || t);
const lookChips = u => (u.openTo || []).map(o => `<span class="chip want">Looking for: ${esc(o)}</span>`).join('');
const offerChips = u => (u.offers || []).map(o => `<span class="chip offer">Offers: ${esc(o)}</span>`).join('');

// ---------------------------------------------------------------- people cards and filter
personCard = function (u) {
  const html = basePersonCard(u);
  const chips = [...(u.offers || []).slice(0, 1).map(o => `<span class="chip offer">${esc(o)}</span>`), ...(u.openTo || []).slice(0, 2).map(o => `<span class="chip want">${esc(o)}</span>`)].slice(0, 2).join('');
  const badge = u.partner ? PARTNER : '';
  return chips || badge ? html.replace('<div class="head">', `<div class="chips">${badge}${chips}</div><div class="head">`) : html;
};
viewPeople = async function () {
  await basePeople();
  const f = $('.filters'); if (!f || $('#want')) return;
  const M = state.meta;
  let saved = ''; try { saved = sessionStorage.getItem('peopleWant') || ''; } catch {}
  f.insertAdjacentHTML('beforeend', `<select class="input" id="want" aria-label="Show people who…"><option value="">Anyone</option>
      <optgroup label="Can offer">${M.canOffer.map(o => `<option value="o:${esc(o)}" ${saved === 'o:' + o ? 'selected' : ''}>Offers: ${esc(o)}</option>`).join('')}</optgroup>
      <optgroup label="Is looking for">${M.openTo.map(o => `<option value="l:${esc(o)}" ${saved === 'l:' + o ? 'selected' : ''}>Looking for: ${esc(o)}</option>`).join('')}</optgroup></select>
    <label class="check tandem" title="People who speak a language you're learning and want to learn one you speak"><input type="checkbox" id="tandem"> Language tandems</label>`);
  const reload = async () => {
    const w = $('#want').value; try { sessionStorage.setItem('peopleWant', w); } catch {}
    const params = { q: $('#q').value, role: $('#role').value, interest: $('#interest').value, campus: $('#campus')?.value || '', tandem: $('#tandem').checked ? '1' : '' };
    if (w.startsWith('o:')) params.offers = w.slice(2); else if (w.startsWith('l:')) params.openTo = w.slice(2);
    const { users, total } = await api('/users?' + new URLSearchParams(params));
    if (!$('#res')) return;
    $('#res').innerHTML = users.length ? `<p class="small muted" style="margin:-6px 0 12px">${total} ${total === 1 ? 'person' : 'people'}</p><div class="grid">${users.map(personCard).join('')}</div>`
      : empty('🔎', 'No one found', $('#tandem').checked ? 'Add the languages you speak and learn in Settings to find tandem partners.' : 'Try a different search or filter.');
  };
  let timer;
  $('#q').oninput = () => { clearTimeout(timer); timer = setTimeout(reload, 250); };
  $$('.filters select').forEach(s => s.onchange = reload); $('#tandem').onchange = reload;
  if (saved) reload().catch(fail);
};

// ---------------------------------------------------------------- profile strength
function profileStrength(me) {
  const steps = [
    [!!me.avatar, 'Add a profile photo', '#/settings'],
    [!!(me.headline && me.headline.length > 8), 'Write a headline', '#/settings'],
    [!!(me.bio && me.bio.length > 40), 'Write a short bio', '#/settings'],
    [(me.openTo || []).length + (me.offers || []).length > 0, 'Say what you\'re looking for or can offer', '#/settings'],
    [(me.interests || []).length >= 3, 'Pick at least 3 interests', '#/settings'],
    [!!(me.skills || me.experience), 'Add skills or experience', '#/settings'],
    [me.role !== 'student' || !!me.cv, 'Upload your CV', '#/settings'],
    [(me.langsSpeak || []).length > 0, 'Add the languages you speak', '#/settings'],
  ];
  const done = steps.filter(s => s[0]).length;
  return { pct: Math.round(done / steps.length * 100), next: steps.find(s => !s[0]) };
}
function strengthCard(me, compact) {
  const s = profileStrength(me);
  if (s.pct >= 100) return '';
  return `<div class="card strength"><div class="row between"><h3>Profile strength</h3><b class="small">${s.pct}%</b></div>
    <div class="meter" role="progressbar" aria-valuenow="${s.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Profile strength"><span style="width:${s.pct}%"></span></div>
    <p class="small muted" style="margin-top:8px">${compact ? '' : 'Complete profiles get better matches and more replies. '}Next: <a href="${s.next[2]}">${esc(s.next[1])}</a></p></div>`;
}

// ---------------------------------------------------------------- home: opportunities for you
function oppMini(o) {
  return `<a class="list-item opp-mini" href="#/opportunities" data-open-opp="${o.id}" style="color:inherit">
    <span class="opp-ic">${icon(o.type === 'Startup' ? 'rocket' : 'brief', 'width="18" height="18"')}</span>
    <div class="grow"><b class="small">${esc(o.title)}</b><div class="tiny muted">${esc(o.org)} · ${esc(o.type)}${o.location ? ' · ' + esc(o.location) : ''}</div></div>
    ${closing(o) ? '<span class="chip soon">Closing soon</span>' : o.partner ? PARTNER : ''}</a>`;
}
const plusFeed = viewFeed;
viewFeed = async function () {
  await plusFeed();
  const tabs = $('#main .cols > div > .tabs'); if (!tabs) return;
  tabs.insertAdjacentHTML('beforebegin', `<div id="homeExtra">${strengthCard(state.me, true)}</div>`);
  try {
    const { opportunities } = await api('/opportunities/for-you');
    if (!opportunities.length || !$('#homeExtra')) return;
    $('#homeExtra').insertAdjacentHTML('beforeend', `<div class="card for-you"><div class="row between"><h3>${icon('spark', 'width="18" height="18"')} Opportunities for you</h3><a class="small" href="#/opportunities" data-foryou>See all</a></div>
      <div class="list" style="margin-top:6px">${opportunities.map(oppMini).join('')}</div></div>`);
  } catch {}
};
document.addEventListener('click', e => {
  if (e.target.closest('[data-foryou],[data-open-opp]')) { try { sessionStorage.setItem('oppF', JSON.stringify({ type: 'foryou' })); } catch {} }
});

// ---------------------------------------------------------------- phone tab bar: Opportunities replaces Groups once there are enough listings
const nextBaseShell = shell;
shell = function (h) {
  nextBaseShell(h);
  const M = state.meta || {}, bar = $('.tabbar'); if (!bar) return;
  const g = $('[data-tab="#/groups"]', bar);
  if (g && M.oppCount >= (M.oppTabThreshold || 30)) { g.outerHTML = `<a href="#/opportunities" data-tab="#/opportunities">${icon('brief')}Jobs</a>`; }
  $$('.tabbar [data-tab]').forEach(a => a.classList.toggle('on', h.startsWith(a.dataset.tab) && a.dataset.tab !== '#/feed' || (a.dataset.tab === '#/feed' && (h === '#/' || h === '#/feed'))));
};

// ---------------------------------------------------------------- opportunities
viewOpps = async function () {
  let f; try { f = JSON.parse(sessionStorage.getItem('oppF') || '{"type":""}'); } catch { f = { type: '' }; }
  const types = state.meta.oppTypes;
  main().innerHTML = `<div class="page-head"><div><h1>Opportunities</h1><p class="muted">Internships, jobs, startups and projects, shared in the network first.</p></div>
    <div class="row"><a class="btn ghost" href="#/applications">My applications</a><button class="btn primary" data-act="newopp">${icon('plus', 'width="18" height="18"')} Post</button></div></div>
    <div class="tabs scroll-x" id="otabs"></div><div class="filters"><div class="search">${icon('search')}<input class="input" id="q" placeholder="Search title, company, location" aria-label="Search opportunities"></div></div><div id="ol">${loading()}</div>`;
  let timer;
  const tabs = () => { $('#otabs').innerHTML = [['foryou', 'For you'], ['', 'All'], ...types.map(t => [t, typeLabel(t)]), ['saved', 'Saved']].map(([v, l]) => `<button class="tab ${f.type === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('');
    $$('#otabs .tab').forEach(t => t.onclick = () => { f.type = t.dataset.v; try { sessionStorage.setItem('oppF', JSON.stringify(f)); } catch {} tabs(); load(); }); };
  const load = async () => {
    let list;
    if (f.type === 'foryou') {
      list = (await api('/opportunities/for-you?limit=20')).opportunities;
      const q = $('#q').value.toLowerCase(); if (q) list = list.filter(o => [o.title, o.org, o.location, o.description].join(' ').toLowerCase().includes(q));
    } else list = (await api('/opportunities?' + new URLSearchParams({ q: $('#q').value, ...(f.type === 'saved' ? { saved: '1' } : { type: f.type }) }))).opportunities;
    if (!$('#ol')) return;
    const none = {
      foryou: ['✨', 'Nothing matched yet', 'Tell us what you\'re looking for in Settings and we\'ll show listings that fit here, and let you know when new ones arrive.', '<a class="btn primary" href="#/settings">Update what you\'re looking for</a>'],
      saved: ['🔖', 'Nothing saved', 'Tap the bookmark on any listing to save it. We remind you 3 days before it closes.'],
      Startup: ['🚀', 'No startups yet', 'Building something? Post your startup and the roles you need.', '<button class="btn primary" data-act="newopp" data-type="Startup">Post your startup</button>'],
    }[f.type] || ['💼', 'No opportunities yet', 'Alumni and partners post here first. Know of one? Share it.'];
    $('#ol').innerHTML = list.length ? list.map(oppCard).join('') : empty(...none);
  };
  tabs();
  $('#q').oninput = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
  load().catch(fail);
};
oppCard = function (o) {
  const team = o.type === 'Startup' || o.type === 'Project';
  const left = daysUntil(o.deadline);
  return `<div class="card opp ${o.featured ? 'featured' : ''} ${o.type === 'Startup' ? 'startup' : ''}" data-opp="${o.id}"><div class="row" style="align-items:flex-start"><div class="grow">
    <span class="row wrap" style="gap:6px"><span class="type">${o.type === 'Startup' ? icon('rocket', 'width="13" height="13"') + ' ' : ''}${esc(o.type)}</span>${o.featured ? '<span class="chip feat">★ Featured</span>' : ''}${o.partner ? PARTNER : ''}
      ${closing(o) ? `<span class="chip soon">${icon('clock', 'width="12" height="12"')} ${left === 0 ? 'Closes today' : left === 1 ? 'Closes tomorrow' : `Closes in ${left} days`}</span>` : ''}${o.applied ? `<span class="chip shared">${STATUS_LABEL[o.applied]}</span>` : ''}</span>
    <h3 style="margin-top:8px">${esc(o.title)}</h3><div class="small" style="font-weight:600">${esc(o.org)}${o.stage ? ` <span class="muted" style="font-weight:500">· ${esc(o.stage)}</span>` : ''}</div></div>
    <button class="btn icon" data-act="save" data-id="${o.id}" aria-label="${o.saved ? 'Unsave' : 'Save'}" style="color:${o.saved ? 'var(--blue)' : 'inherit'}">${icon('bookmark', o.saved ? 'fill="currentColor"' : '')}</button></div>
    ${team && o.roles ? `<div class="chips" style="margin-top:10px"><span class="small muted" style="align-self:center">Looking for:</span>${o.roles.split(',').map(r => r.trim()).filter(Boolean).slice(0, 6).map(r => `<span class="chip want">${esc(r)}</span>`).join('')}</div>` : ''}
    <div class="meta">${o.location ? `<span>📍 ${esc(o.location)}</span>` : ''}${o.deadline ? `<span>⏳ Apply by ${fmtDate(o.deadline)}</span>` : ''}<span>Shared by <a href="#/u/${o.poster.id}">${esc(o.poster.name)}</a> · ${ago(o.createdAt)}</span></div>
    <div class="desc">${linkify(o.description)}</div>
    <div class="row wrap" style="margin-top:14px">
      ${o.mine ? `<a class="btn primary sm" href="#/applications/${o.id}">${o.applications} application${o.applications === 1 ? '' : 's'}</a><span class="small muted">${o.views} views · ${o.clicks} link clicks</span>`
        : o.applied ? '' : `<button class="btn primary sm" data-act="apply2" data-id="${o.id}" data-title="${esc(o.title)}" data-org="${esc(o.org)}">${team ? 'Get in touch' : 'Apply with profile'}</button>`}
      ${o.link && !o.mine ? `<button class="btn ghost sm" data-act="apply" data-id="${o.id}" data-link="${esc(o.link)}">${team ? 'Website' : 'Company link'} ${icon('external', 'width="15" height="15"')}</button>` : ''}
      <span class="grow"></span>
      ${state.me.isAdmin ? `<button class="btn ghost sm" data-act="feature" data-id="${o.id}">${o.featured ? 'Unfeature' : 'Feature'}</button>` : ''}
      ${o.mine || state.me.isAdmin ? `<button class="btn danger sm" data-act="delopp" data-id="${o.id}">Remove</button>` : `<button class="btn icon" data-act="report" data-type="opportunity" data-id="${o.id}" aria-label="Report">${icon('flag')}</button>`}</div></div>`;
};
ACT.newopp = function (b) {
  const M = state.meta, pre = (b && b.dataset && b.dataset.type) || 'Internship';
  modal(`<h2>Share an opportunity</h2><form id="of">
      <div class="field"><label for="ot">Type</label><select class="input" id="ot" name="type">${M.oppTypes.map(c => `<option ${c === pre ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="field"><label for="otl" id="otlL">Title</label><input class="input" id="otl" name="title" maxlength="120" required></div>
      <div class="field"><label for="oo" id="ooL">Organisation</label><input class="input" id="oo" name="org" maxlength="120" required></div>
      <div id="teamF"><div class="field"><label for="ost">Stage</label><select class="input" id="ost" name="stage"><option value="">Choose a stage</option>${M.oppStages.map(s => `<option>${s}</option>`).join('')}</select></div>
        <div class="field"><label for="orl">Who you're looking for</label><input class="input" id="orl" name="roles" maxlength="200" placeholder="e.g. Tech co-founder, Marketing intern, Designer"><p class="tiny muted" style="margin-top:4px">Separate roles with commas.</p></div></div>
      <div class="row"><div class="field grow"><label for="olc">Location</label><input class="input" id="olc" name="location" maxlength="120" placeholder="City / remote"></div><div class="field grow"><label for="odl">Apply by</label><input class="input" id="odl" type="date" name="deadline"></div></div>
      <div class="field"><label for="ods" id="odsL">Description</label><textarea class="input" id="ods" name="description" maxlength="3000" required></textarea></div>
      <div class="field"><label for="olk">Apply link or email</label><input class="input" id="olk" name="link" maxlength="500" placeholder="https://… or mailto:…"></div>
      <p class="tiny muted">People looking for this kind of opportunity get notified when you publish.</p>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Publish</button></div></form>`, (m, close) => {
    const sync = () => {
      const t = $('#ot', m).value, team = t === 'Startup' || t === 'Project';
      $('#teamF', m).hidden = !team;
      $('#ooL', m).textContent = t === 'Startup' ? 'Startup name' : t === 'Project' ? 'Project or team' : 'Organisation';
      $('#otl', m).placeholder = { Startup: 'e.g. Looking for a tech co-founder for our booking app', Project: 'e.g. Student team for the hospitality case challenge', 'Side job': 'e.g. Weekend waiter at a wine bar' }[t] || 'e.g. F&B Management Intern';
      $('#ods', m).placeholder = team ? 'What you\'re building, how far you are, what you offer (equity, pay, credits) and time commitment' : 'Role, requirements, dates, pay';
    };
    $('#ot', m).onchange = sync; sync();
    $('#of', m).onsubmit = async e => { e.preventDefault(); const f = formObj(e.target);
      if (f.link && !/^(https?:|mailto:)/i.test(f.link)) f.link = f.link.includes('@') ? 'mailto:' + f.link : 'https://' + f.link;
      await busy(e.submitter, async () => { try { await api('/opportunities', { method: 'POST', body: f }); close(); toast('Published. Matching people were notified.'); sessionStorage.setItem('oppF', JSON.stringify({ type: f.type === 'Startup' ? 'Startup' : '' })); state.meta = await api('/meta'); if (location.hash === '#/opportunities') route(); else go('#/opportunities'); } catch (err) { fail(err); } }); };
  });
};

// ---------------------------------------------------------------- my applications: hired confirmation and deadlines
const plusApplications = viewApplications;
viewApplications = async function (oppId) {
  if (oppId) return plusApplications(oppId);
  const { applications } = await api('/applications/mine');
  main().innerHTML = `<div class="narrow"><div class="page-head"><div><h1>My applications</h1><p class="muted">Track where you applied and what happened.</p></div><a class="btn ghost" href="#/opportunities">Browse opportunities</a></div>
    <div class="card">${applications.length ? `<div class="list">${applications.map(a => `<div class="list-item app-row"><div class="grow"><div style="font-weight:700">${esc(a.title)}</div><div class="small muted">${esc(a.org)} · ${esc(a.type)} · applied ${ago(a.createdAt)}</div>
        ${a.status === 'accepted' && !a.hired ? `<div class="hire-ask"><span class="small">Did you take the role?</span><button class="btn green sm" data-act="hired" data-id="${a.id}">Yes, I'm joining 🎉</button></div>` : ''}</div>
      ${a.hired ? '<span class="chip hired">Hired 🎉</span>' : `<span class="chip status-${a.status}">${STATUS_LABEL[a.status]}</span>`}${a.status === 'submitted' ? `<button class="btn ghost sm" data-act="withdraw" data-id="${a.id}">Withdraw</button>` : ''}</div>`).join('')}</div>`
      : empty('📄', 'No applications yet', 'Apply with your profile on any listing and track it here.', '<a class="btn primary" href="#/opportunities">Find opportunities</a>')}</div>
    ${applications.length ? `<p class="tiny muted" style="text-align:center;margin-top:12px">Got an offer through LinkCampus? Confirming it helps us show universities that the network works.</p>` : ''}</div>`;
};
ACT.hired = async b => { await api(`/applications/${b.dataset.id}/hired`, { method: 'POST', body: { hired: true } }); toast('Congratulations on the new role! 🎉'); route(); };

// ---------------------------------------------------------------- profile: looking for / can offer, partner badge, mutuals, warm intros
const plusProfile = viewProfile;
viewProfile = async function (id) {
  await plusProfile(id);
  let d; try { d = await api('/users/' + Number(id)); } catch { return; }
  const u = d.user, mine = u.id === state.me.id, card = $('.profile-card'); if (!card) return;
  const old = $$('.chips', card).find(c => c.querySelector('.chip.open')); if (old) old.remove();
  const sides = lookChips(u) + offerChips(u);
  const actions = $$('.row.wrap', card).pop();
  if (sides) actions.insertAdjacentHTML('beforebegin', `<div class="chips" style="margin-top:12px">${sides}</div>`);
  if (u.partner) $('h1', card).insertAdjacentHTML('beforeend', ` ${PARTNER}`);
  $$('#main dl.kv dt').forEach(dt => { if (dt.textContent === 'Looking for') dt.textContent = 'Goal'; });
  if (!mine && d.mutuals && d.mutuals.length) {
    actions.insertAdjacentHTML('beforebegin', `<div class="mutuals small muted"><span class="avs">${d.mutuals.slice(0, 3).map(m => av(m, 24)).join('')}</span>
      <span>${esc(d.mutuals[0].name)}${d.mutualCount > 1 ? ` and ${d.mutualCount - 1} other${d.mutualCount > 2 ? 's' : ''}` : ''} you know</span></div>`);
    const st = u.connection && u.connection.status;
    if ((!st || st === 'none') && !d.blocked) {
      let asked = false; try { asked = (await api('/intros')).outgoing.some(i => i.to.id === u.id && i.status === 'pending'); } catch {}
      actions.insertAdjacentHTML('afterbegin', asked ? `<button class="btn ghost" disabled>Intro requested</button>`
        : `<button class="btn ghost" data-act="askintro" data-id="${u.id}" data-name="${esc(u.name)}">${icon('intro', 'width="16" height="16"')} Ask for an intro</button>`);
    }
    state.introMutuals = d.mutuals;
  }
  if (mine) { const s = strengthCard(state.me); const aside = $('#main .cols > aside'); if (s && aside) aside.insertAdjacentHTML('afterbegin', s); }
};
ACT.askintro = b => {
  const ms = state.introMutuals || [];
  modal(`<h2>Ask for an introduction to ${esc(b.dataset.name)}</h2><p class="small muted">Pick someone you both know. If they agree, ${esc(b.dataset.name)} gets your connection request with their recommendation.</p>
    <form id="inf" style="margin-top:12px"><div class="field"><span class="lbl">Who should introduce you?</span><div class="list">${ms.map((m, i) => `<label class="list-item pick"><input type="radio" name="viaId" value="${m.id}" ${i ? '' : 'checked'}>${av(m, 34)}<div class="grow"><b class="small">${esc(m.name)}</b><div class="tiny muted">${esc(m.headline || m.campusName)}</div></div></label>`).join('')}</div></div>
    <div class="field"><label for="inn">Why do you want to meet?</label><textarea class="input" id="inn" name="note" maxlength="500" required placeholder="e.g. I'm applying for F&B internships in Geneva and would love 15 minutes of advice."></textarea></div>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Send request</button></div></form>`, (m, close) => {
    $('#inf', m).onsubmit = async e => { e.preventDefault(); const f = formObj(e.target);
      await busy(e.submitter, async () => { try { await api('/intros', { method: 'POST', body: { toId: Number(b.dataset.id), viaId: Number(f.viaId), note: f.note } }); close(); toast('Request sent. We\'ll let you know when they reply.'); } catch (err) { fail(err); } }); };
  });
};

// ---------------------------------------------------------------- network: introduction requests
const plusNetwork = viewNetwork;
viewNetwork = async function () {
  await plusNetwork();
  let d; try { d = await api('/intros'); } catch { return; }
  const head = $('.page-head'); if (!head) return;
  const label = { pending: 'Waiting', accepted: 'Introduced', declined: 'Not now' };
  let html = '';
  if (d.incoming.length) html += `<div class="card intro-card"><h3>Introduction requests (${d.incoming.length})</h3><div class="list">${d.incoming.map(i => `<div class="list-item" style="align-items:flex-start">${av(i.from, 44)}<div class="grow">
      <div class="small"><b>${uname(i.from)}</b> would like to meet <b>${uname(i.to)}</b></div><p class="small req-note" style="margin:6px 0 0">“${esc(i.note)}”</p>
      <div class="row wrap" style="margin-top:10px"><button class="btn ghost sm" data-act="introno" data-id="${i.id}">Not now</button><button class="btn primary sm" data-act="introyes" data-id="${i.id}" data-to="${esc(i.to.name)}" data-from="${esc(i.from.name)}">Introduce them</button></div></div></div>`).join('')}</div></div>`;
  if (d.outgoing.length) html += `<div class="card"><h3>Introductions you asked for</h3><div class="list">${d.outgoing.slice(0, 8).map(i => `<div class="list-item">${av(i.to, 36)}<div class="grow small"><b>${uname(i.to)}</b><div class="tiny muted">via ${esc(i.via.name)} · ${ago(i.createdAt)}</div></div><span class="chip ${i.status === 'accepted' ? 'shared' : ''}">${label[i.status]}</span></div>`).join('')}</div></div>`;
  if (html) head.insertAdjacentHTML('afterend', html);
};
Object.assign(ACT, {
  introyes(b) {
    modal(`<h2>Introduce ${esc(b.dataset.from)} to ${esc(b.dataset.to)}</h2><p class="small muted">${esc(b.dataset.to)} gets a connection request from ${esc(b.dataset.from)} with your note on top.</p>
      <form id="iyf" style="margin-top:12px"><div class="field"><label for="iyn">Your note (optional)</label><textarea class="input" id="iyn" name="note" maxlength="300" placeholder="e.g. ${esc(b.dataset.from.split(' ')[0])} is one of the sharpest students in my year. Worth 15 minutes."></textarea></div>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Introduce</button></div></form>`, (m, close) => {
      $('#iyf', m).onsubmit = async e => { e.preventDefault();
        await busy(e.submitter, async () => { try { await api(`/intros/${b.dataset.id}/accept`, { method: 'POST', body: formObj(e.target) }); close(); toast('Introduction made. Thank you!'); route(); } catch (err) { fail(err); } }); };
    });
  },
  async introno(b) { await api(`/intros/${b.dataset.id}/decline`, { method: 'POST' }); toast('Declined. We let them know kindly.'); route(); },
});

// ---------------------------------------------------------------- settings: looking for / can offer
const plusSettings = viewSettings;
viewSettings = async function () {
  await plusSettings();
  const pf = $('#pf'); if (!pf) return;
  const me = state.me, M = state.meta;
  const openField = $('#openTo', pf) && $('#openTo', pf).closest('.field');
  if (openField) openField.outerHTML = `<div class="field"><span class="lbl">I'm looking for</span>${selectChips('openTo', M.openTo, me.openTo)}</div>
    <div class="field"><span class="lbl">I can offer</span>${selectChips('offers', M.canOffer, me.offers || [])}<p class="tiny muted" style="margin-top:6px">This decides who we match you with, and who gets alerts about new listings.</p></div>`;
  const lf = $('#lf', pf); if (lf) { $('label[for="lf"]', pf).textContent = 'Your goal in one line'; lf.placeholder = 'e.g. A summer F&B internship in Geneva'; }
  ['openTo', 'offers'].forEach(i => bindChips(pf, i));
  pf.insertAdjacentHTML('beforebegin', strengthCard(me));
  pf.onsubmit = async e => {
    e.preventDefault(); const f = formObj(e.target);
    const body = { ...f, interests: readInterests(pf), mentorOpen: !!f.mentorOpen, openTo: readChips(pf, 'openTo'), offers: readChips(pf, 'offers'), langsSpeak: readChips(pf, 'speak'), langsLearn: readChips(pf, 'learn') };
    await busy(e.submitter, async () => { try { await api('/me', { method: 'PUT', body }); await loadMe(); state.meta = await api('/meta'); toast('Profile saved.'); const s = $('.strength'); if (s) s.outerHTML = strengthCard(state.me); } catch (err) { fail(err); } });
  };
};

// ---------------------------------------------------------------- admin: verified partners
const plusAdmin = viewAdmin;
viewAdmin = async function () {
  await plusAdmin();
  const ul = $('#ul'); if (!ul) return;
  const decorate = () => $$('#ul .list-item').forEach(row => {
    const ban = $('[data-act="ban"]', row); if (!ban || $('[data-act="partner"]', row)) return;
    ban.insertAdjacentHTML('beforebegin', `<button class="btn ghost sm" data-act="partner" data-id="${ban.dataset.id}">Partner</button>`);
  });
  new MutationObserver(decorate).observe(ul, { childList: true, subtree: true }); decorate();
};
ACT.partner = async b => { const r = await api(`/admin/users/${b.dataset.id}/partner`, { method: 'POST' }); toast(r.partner ? 'Marked as verified partner. Their listings show the badge.' : 'Partner badge removed.'); };

// ---------------------------------------------------------------- start
for (const r of ROUTES) { const n = r[1].name; if (n && typeof window[n] === 'function' && window[n] !== r[1]) r[1] = window[n]; }
boot().then(() => { window.removeEventListener('hashchange', baseRoute); window.addEventListener('hashchange', route); });
