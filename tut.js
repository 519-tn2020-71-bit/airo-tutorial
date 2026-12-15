// 강원아이로 화면 튜토리얼 틀
// window.TUT = { id, title, sub, lead(html), steps:[{ img, size:[w,h], title, when, src, acts:[{kind:'click'|'type'|'hint', box:[x,y,w,h](%), text(html)}], tips:[html], warn:[html] }], next(html) }
(function () {
  const T = window.TUT, KEY = 'airo-tut:' + T.id;
  // 쪽 뼈대(머리·연수장 화면)가 없으면 넣는다
  if (!document.getElementById('doc')) document.body.insertAdjacentHTML('afterbegin', `
<header class="top"><div class="in"><a class="home" href="index.html" title="목차">☰ 목차</a><h1 id="ttl"></h1>
<div class="modes"><button data-m="doc" class="on">혼자 해 보기</button><button data-m="stage">연수장 화면</button></div></div>
<div class="bar" id="bar"><i></i></div></header>
<main class="doc" id="doc"></main>
<div class="stage" id="stage">
<div class="sh"><h2 id="stTitle"></h2><span class="cnt" id="stCnt"></span><button id="zoomBtn">확대·끌기 (Z)</button><button id="close">닫기 (Esc)</button></div>
<div class="mid" id="stMid"></div>
<div class="cap"><span class="n" id="capN"></span><div class="t" id="capT"></div>
<div class="nav"><button id="prev" aria-label="앞으로">←</button><button id="nextBtn" aria-label="다음">→</button></div></div></div>`);
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  const save = () => localStorage.setItem(KEY, JSON.stringify(saved));
  const narrow = () => innerWidth < 760;
  // 번호는 click·type 만 차례로, hint 는 '?' 로
  T.steps.forEach(s => { let n = 0; s.acts.forEach(a => { a.n = a.kind === 'hint' ? '?' : ++n; }); });

  // 표시가 있는 둘레를 넉넉히 잘라 보기(휴대폰)
  function cropOf(s) {
    if (s.crop) return s.crop;
    const main = s.acts.filter(a => a.kind !== "hint"), list = main.length ? main : s.acts;
    if (!list.length) return [0, 0, 100, 100];
    let x0 = 100, y0 = 100, x1 = 0, y1 = 0;
    list.forEach(a => { const [x, y, w, hh] = a.box; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + hh); });
    const pw = Math.max(8, (x1 - x0) * .25), ph = Math.max(8, (y1 - y0) * .25);
    x0 = Math.max(0, x0 - pw); y0 = Math.max(0, y0 - ph); x1 = Math.min(100, x1 + pw); y1 = Math.min(100, y1 + ph);
    if (x1 - x0 > 80 && y1 - y0 > 80) return [0, 0, 100, 100];
    return [x0, y0, x1 - x0, y1 - y0];
  }

  // 그림 + 표시 한 벌
  function shot(s, crop) {
    const [W, H] = s.size, c = crop || [0, 0, 100, 100];
    const box = h('div', 'shot');
    const ar = (c[2] * W) / (c[3] * H);
    box.style.aspectRatio = ar.toFixed(4);
    box.style.setProperty('--ar', ar.toFixed(4));
    const L = h('div', 'layer');
    L.style.width = (100 / c[2] * 100) + '%';
    L.style.left = (-c[0] / c[2] * 100) + '%';
    L.style.top = (-c[1] / c[3] * 100) + '%';
    const img = h('img'); img.src = s.img; img.alt = s.title; img.loading = 'lazy'; img.width = W; img.height = H;
    L.appendChild(img);
    s.acts.forEach((a, i) => {
      const m = h('div', 'mk ' + a.kind);
      const [x, y, w, hh] = a.box;
      Object.assign(m.style, { left: x + '%', top: y + '%', width: w + '%', height: hh + '%' });
      m.appendChild(h('span', 'bd', String(a.n)));
      m.dataset.i = i;
      L.appendChild(m);
    });
    const cur = h('div', 'cur'); cur.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2l15 11-6.5 1.2L16 21l-3 1.4-3.3-6.8L4 20z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    cur.style.opacity = 0; L.appendChild(cur);
    box.appendChild(L);
    return box;
  }

  // ---------- 확대·끌기 보기 ----------
  let zvOpen = null;
  function viewer(s, startCrop) {
    const ov = h('div', 'zv');
    ov.innerHTML = '<div class="zv-bar"><b class="zv-t"></b><button data-z="-" aria-label="작게">−</button><span class="zv-p">100%</span><button data-z="+" aria-label="크게">+</button><button data-z="f">누를 곳으로</button><button data-z="0">전체</button><button data-z="x">닫기 (Esc)</button></div><div class="zv-area"></div><div class="zv-help">끌어서 옮기기 · 휠이나 두 손가락으로 확대 · 두 번 눌러 크게/전체</div>';
    ov.querySelector('.zv-t').textContent = s.title;
    const area = ov.querySelector('.zv-area'), sh = shot(s, null); sh.classList.add('zv-shot'); area.appendChild(sh);
    document.body.appendChild(ov); zvOpen = ov;
    const [W, H] = s.size, ar = W / H;
    let bw, bh, k = 1, tx = 0, ty = 0;
    const fit = () => { const r = area.getBoundingClientRect(); bw = Math.min(r.width, r.height * ar); bh = bw / ar; sh.style.width = bw + 'px'; };
    const apply = () => {
      const r = area.getBoundingClientRect(), sw = bw * k, sh2 = bh * k;
      // 그림이 화면보다 작으면 가운데, 크면 가장자리가 안쪽으로 들어오지 않게
      tx = sw <= r.width ? (r.width - sw) / 2 : Math.min(0, Math.max(r.width - sw, tx));
      ty = sh2 <= r.height ? (r.height - sh2) / 2 : Math.min(0, Math.max(r.height - sh2, ty));
      sh.style.transform = `translate(${tx}px,${ty}px) scale(${k})`; sh.style.setProperty('--k', k);
      ov.querySelector('.zv-p').textContent = Math.round(k * 100) + '%';
    };
    const zoomAt = (nk, px, py) => { nk = Math.max(1, Math.min(8, nk)); tx = px - (px - tx) * nk / k; ty = py - (py - ty) * nk / k; k = nk; apply(); };
    const toCrop = c => { const r = area.getBoundingClientRect(); k = Math.max(1, Math.min(8, Math.min(r.width / (bw * c[2] / 100), r.height / (bh * c[3] / 100)) * .92)); tx = r.width / 2 - bw * k * (c[0] + c[2] / 2) / 100; ty = r.height / 2 - bh * k * (c[1] + c[3] / 2) / 100; apply(); };
    const mid = () => { const r = area.getBoundingClientRect(); return [r.width / 2, r.height / 2]; };
    fit();
    const fc = cropOf(s);
    if (fc[2] >= 100) ov.querySelector('[data-z="f"]').style.display = 'none';
    startCrop && startCrop[2] < 100 ? toCrop(startCrop) : apply();
    ov.querySelector('.zv-bar').onclick = e => {
      const z = e.target.dataset && e.target.dataset.z; if (!z) return;
      if (z === 'x') close(); else if (z === '0') { k = 1; apply(); } else if (z === 'f') toCrop(fc);
      else zoomAt(k * (z === '+' ? 1.5 : 1 / 1.5), ...mid());
    };
    const pos = e => { const r = area.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    area.addEventListener('wheel', e => { e.preventDefault(); zoomAt(k * Math.exp(-e.deltaY * .0018), ...pos(e)); }, { passive: false });
    const pts = new Map(); let last = null, pinch = null, lastTap = 0;
    area.addEventListener('pointerdown', e => {
      area.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e));
      if (pts.size === 1) {
        last = pos(e); const now = Date.now();
        if (now - lastTap < 300) { k > 1.4 ? (k = 1, apply()) : zoomAt(2.5, ...last); lastTap = 0; } else lastTap = now;
      }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k }; }
    });
    area.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const p = pos(e); pts.set(e.pointerId, p);
      if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; zoomAt(pinch.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      else if (pts.size === 1 && last) { tx += p[0] - last[0]; ty += p[1] - last[1]; last = p; apply(); area.classList.add('drag'); }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; last = pts.size === 1 ? [...pts.values()][0] : null; if (!pts.size) area.classList.remove('drag'); };
    area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);
    const onKey = e => {
      if (e.key === 'Escape') close();
      else if (e.key === '+' || e.key === '=') zoomAt(k * 1.5, ...mid());
      else if (e.key === '-') zoomAt(k / 1.5, ...mid());
      else if (e.key === '0') { k = 1; apply(); }
      else return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    addEventListener('keydown', onKey, true);
    const onRz = () => { const r = k; fit(); k = r; apply(); }; addEventListener('resize', onRz);
    function close() { removeEventListener('keydown', onKey, true); removeEventListener('resize', onRz); ov.remove(); zvOpen = null; }
  }

  // ---------- 복습 보기 ----------
  function buildDoc() {
    const root = $('#doc'); root.innerHTML = '';
    const toc = h('nav', 'toc'); toc.appendChild(h('div', 'toc-h', '이 장의 차례'));
    const tl = h('ol');
    T.steps.forEach((s, i) => { const li = h('li'); const a = h('a', saved[i] ? 'done' : '', '<span class="tn">' + String(i + 1).padStart(2, '0') + '</span><span class="tt">' + s.title + '</span>'); a.href = '#s' + (i + 1); li.appendChild(a); tl.appendChild(li); });
    toc.appendChild(tl);
    toc.appendChild(h('a', 'toc-home', '← 전체 목차')).href = 'index.html';
    const doc = h('div', 'main'); root.appendChild(toc); root.appendChild(doc);
    const m = T.title.match(/^([\d-]+\+?)\.\s*(.*)$/);
    doc.appendChild(h('header', 'chap', '<p class="kick">' + (m ? '강원아이로 · ' + m[1] + '장' : '강원아이로') + '</p><h1>' + (m ? m[2] : T.title) + '</h1>' + (T.sub ? '<p class="sub">' + T.sub + '</p>' : '')));
    if (T.lead) doc.appendChild(h('div', 'lead', T.lead));
    T.steps.forEach((s, si) => {
      const st = h('section', 'step' + (saved[si] ? ' done' : '')); st.id = 's' + (si + 1);
      const hd = h('div', 'step-h');
      hd.appendChild(h('span', 'no', String(si + 1).padStart(2, '0')));
      hd.appendChild(h('h2', '', s.title));
      if (s.when) hd.appendChild(h('span', 'when', s.when));
      st.appendChild(hd);
      const b = h('div', 'step-b');
      const fig = h('div', 'fig');
      const draw = () => {
        fig.innerHTML = '';
        const sh = shot(s, null); sh.classList.add('zoomable'); sh.title = '눌러서 확대해 보기'; sh.onclick = () => viewer(s, null); fig.appendChild(sh);
        const tl = h('div', 'tools');
        tl.appendChild(h('span', 'src', s.src ? '화면: ' + s.src : ''));
        const zb = h('button', 'zbtn', '확대·끌기'); zb.onclick = () => viewer(s, null); tl.appendChild(zb);
        fig.appendChild(tl);
      };
      draw();
      b.appendChild(fig);
      const ac = h('div', 'acts');
      const ol = h('ol');
      s.acts.forEach(a => { const li = h('li', a.kind); li.appendChild(h('span', 'n', String(a.n))); li.appendChild(h('div', '', a.text)); ol.appendChild(li); });
      ac.appendChild(ol);
      (s.warn || []).forEach(t => ac.appendChild(h('div', 'tip warn', '<b class="lbl">주의</b>' + t)));
      (s.tips || []).forEach(t => ac.appendChild(h('div', 'tip', '<b class="lbl">참고</b>' + t)));
      const ck = h('label', 'check'); const cb = h('input'); cb.type = 'checkbox'; cb.checked = !!saved[si];
      cb.onchange = () => { saved[si] = cb.checked; save(); st.classList.toggle('done', cb.checked); const ta = toc.querySelectorAll('a')[si]; if (ta) ta.classList.toggle('done', cb.checked); bar(); };
      ck.appendChild(cb); ck.appendChild(document.createTextNode(s.doneText || '이 단계를 따라 했어요'));
      ac.appendChild(ck);
      b.appendChild(ac);
      st.appendChild(b);
      doc.appendChild(st);
    });
    if (T.next) doc.appendChild(h('div', 'next', T.next));
    // 지금 읽는 단계를 차례에 표시
    const links = [...toc.querySelectorAll('ol a')];
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const i = +e.target.id.slice(1) - 1; links.forEach((l, j) => l.classList.toggle('on', j === i)); } }), { rootMargin: '-30% 0px -60% 0px' });
      doc.querySelectorAll('.step').forEach(st => io.observe(st));
    }
    bar();
  }
  function bar() { const n = T.steps.filter((_, i) => saved[i]).length; $('#bar i').style.width = (n / T.steps.length * 100) + '%'; }

  // ---------- 연수장 보기 ----------
  let si = T.lead ? -1 : 0, ai = -1; // ai -1 = 전체 보기
  const stage = $('#stage');
  const seq = s => (s.warn || []).map(x => ({ note: 'warn', text: x }))
    .concat(s.acts.filter(a => a.kind !== 'hint'), (s.tips || []).map(x => ({ note: 'tip', text: x })));
  function show() {
    const mid0 = $('#stMid');
    if (si < 0) { // 장 첫머리 안내
      stage.classList.remove('has-notes');
      $('#stTitle').innerHTML = T.title; $('#stCnt').textContent = '시작';
      mid0.innerHTML = '<div class="intro">' + (T.sub ? '<p class="isub">' + T.sub + '</p>' : '') + (T.lead || '') + '</div>';
      $('#capN').className = 'n over'; $('#capN').textContent = '안내';
      $('#capT').innerHTML = '→ 를 누르면 1단계부터 시작해요.';
      return;
    }
    const s = T.steps[si];
    $('#stTitle').innerHTML = (si + 1) + '. ' + s.title + (s.when ? ' <span class="when">' + s.when + '</span>' : '');
    $('#stCnt').textContent = (si + 1) + ' / ' + T.steps.length;
    const mid = $('#stMid'); mid.innerHTML = '';
    const sh = shot(s, s.crop || null); mid.appendChild(sh);
    const all = seq(s), it = all[ai], a = it && !it.note ? it : null;
    const acts = s.acts.filter(x => x.kind !== 'hint');
    sh.querySelectorAll('.mk').forEach(m => {
      const me = s.acts[+m.dataset.i];
      if (me.kind === 'hint') m.style.display = ai < 0 ? '' : 'none';
      if (a) { m.classList.toggle('focus', me === a); m.classList.toggle('dim', me !== a && me.kind !== 'hint'); }
      else if (it) m.classList.add('dim');
    });
    const n = $('#capN'), t = $('#capT');
    if (a) { n.className = 'n ' + a.kind; n.textContent = a.n; t.innerHTML = a.text; moveCur(sh, a); }
    else if (it) {
      const lb = it.note === 'warn' ? '주의' : '참고';
      n.className = 'n note ' + it.note; n.textContent = lb;
      t.innerHTML = it.note === 'warn' ? '누르기 전에 꼭 알아 둘 점이에요.' : '알아 두면 좋은 점이에요.';
      mid.appendChild(h('div', 'pop ' + it.note, '<b class="lbl">' + lb + '</b>' + it.text));
    }
    else { n.className = 'n over'; n.textContent = '전체'; t.innerHTML = s.say || (acts.length ? '누를 곳이 ' + acts.length + '군데예요. → 를 누르면 하나씩 짚어요.' + ((s.warn || []).length ? ' 먼저 주의할 점부터 볼게요.' : '') : s.acts.map(x => x.text).join(' ')); }
  }
  let lastPos = null;
  function moveCur(sh, a) {
    const cur = sh.querySelector('.cur'); const [x, y, w, hh] = a.box;
    const to = [x + Math.min(w * .5, w - 1), y + hh * .62];
    cur.style.transition = 'none';
    const from = lastPos || [to[0] + 8, to[1] + 14];
    cur.style.left = from[0] + '%'; cur.style.top = from[1] + '%'; cur.style.opacity = 1;
    cur.offsetWidth;
    cur.style.transition = '';
    requestAnimationFrame(() => { cur.style.left = to[0] + '%'; cur.style.top = to[1] + '%'; });
    if (a.kind === 'click') setTimeout(() => { cur.classList.remove('tap'); cur.offsetWidth; cur.classList.add('tap'); }, 720);
    lastPos = to;
  }
  function go(d) {
    if (si < 0) { if (d > 0) { si = 0; ai = -1; } show(); return; }
    const acts = seq(T.steps[si]).length;
    ai += d;
    if (ai >= acts) { if (si < T.steps.length - 1) { si++; ai = -1; lastPos = null; } else ai = acts - 1; }
    if (ai < -1) { if (si > 0) { si--; ai = seq(T.steps[si]).length - 1; lastPos = null; } else { ai = -1; if (T.lead) si = -1; } }
    show();
  }
  function mode(m) {
    document.querySelectorAll('.modes button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    stage.classList.toggle('on', m === 'stage');
    document.body.style.overflow = m === 'stage' ? 'hidden' : '';
    if (m === 'stage') { const v = location.hash.match(/^#s(\d+)/); if (v) { si = Math.min(T.steps.length, +v[1]) - 1; ai = -1; } show(); }
    history.replaceState(null, '', m === 'stage' ? '#stage' : location.pathname + location.search);
  }

  document.title = T.title + ' · 강원아이로 따라 하기';
  $('#ttl').innerHTML = T.title + (T.sub ? '<small>' + T.sub + '</small>' : '');
  document.querySelectorAll('.modes button').forEach(b => b.onclick = () => mode(b.dataset.m));
  $('#prev').onclick = () => go(-1); $('#nextBtn').onclick = () => go(1);
  $('#close').onclick = () => mode('doc');
  const stageZoom = () => { if (si < 0) return; const s = T.steps[si], it = seq(s)[ai], a = it && !it.note ? it : null; viewer(s, a ? cropOf({ acts: [a] }) : s.crop || null); };
  if ($('#zoomBtn')) $('#zoomBtn').onclick = stageZoom;
  $('#stMid').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); go(e.clientX < r.left + r.width * .25 ? -1 : 1); };
  addEventListener('keydown', e => {
    if (zvOpen || !stage.classList.contains('on')) return;
    if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); stageZoom(); return; }
    if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
    if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1); }
    if (e.key === 'Escape') mode('doc');
  });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!stage.classList.contains('on')) buildDoc(); }, 200); });
  buildDoc();
  if (location.hash === '#stage') mode('stage');
})();
