/* French Scroll: a vertical, swipeable feed of cards built from the class notes. */
(() => {
  const feedEl = document.getElementById("feed");
  const modeEl = document.getElementById("mode");
  const topicEl = document.getElementById("topic");
  const flipBtn = document.getElementById("flipAll");
  const hintEl = document.getElementById("hint");
  const tpl = document.getElementById("cardTpl");

  const TYPE_LABEL = { vocab: "Vocab", sentence: "Phrase", conj: "Conjugation", transform: "Transform",
    table: "Table", rule: "Rule", exercise: "Practice", link: "Listen" };

  // Browser storage can be unavailable (private mode, embedded views): fail quietly.
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  };

  let data = null, queue = [], rendered = 0, infinite = false, counter = 0;
  let saved = new Set(store.get("fs.saved", []));
  let enFirst = store.get("fs.enFirst", false);

  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function setParam(name, value) {
    const u = new URL(location.href);
    if (value) u.searchParams.set(name, value); else u.searchParams.delete(name);
    history.replaceState(null, "", u);
  }

  function fillTopics() {
    const byDate = new Map();
    for (const t of data.topics) { if (!byDate.has(t.date)) byDate.set(t.date, []); byDate.get(t.date).push(t); }
    const dates = [...byDate.keys()].sort().reverse();
    for (const d of dates) {
      const group = document.createElement("optgroup");
      const cls = data.classes.find((c) => c.date === d);
      group.label = `Class of ${cls ? cls.label : d}`;
      for (const t of byDate.get(d)) {
        const o = document.createElement("option");
        o.value = t.key; o.textContent = `${t.name} (${t.cards})`;
        group.appendChild(o);
      }
      topicEl.appendChild(group);
    }
  }

  // Endless shuffle: every card once in random order, then reshuffle and go again.
  function* shuffleAll() {
    while (true) yield* shuffle([...data.cards]);
  }

  let gen = null;
  function buildQueue() {
    const mode = modeEl.value, topic = topicEl.value;
    infinite = false; gen = null;
    if (topic) {
      queue = data.cards.filter((c) => c.topicKey === topic);
    } else if (mode === "latest") {
      const latest = data.classes[data.classes.length - 1].date;
      queue = data.cards.filter((c) => c.date === latest);
    } else if (mode === "saved") {
      queue = data.cards.filter((c) => saved.has(c.id));
    } else {
      infinite = true; gen = shuffleAll(); queue = [];
    }
    rendered = 0; counter = 0;
    feedEl.innerHTML = "";
    feedEl.scrollTop = 0;
    renderMore(12);
  }

  function nextCard() {
    if (infinite) return gen.next().value;
    return rendered < queue.length ? queue[rendered] : null;
  }

  function renderMore(n) {
    let added = 0;
    for (let k = 0; k < n; k++) {
      const c = nextCard();
      if (!c) break;
      feedEl.appendChild(makeCard(c, ++counter));
      rendered++; added++;
    }
    if (!infinite && rendered >= queue.length && !feedEl.querySelector(".end")) {
      const end = document.createElement("div");
      end.className = "empty end";
      end.innerHTML = queue.length
        ? `<div><p>🎉 That's every card in this list (${queue.length}).</p><p>Pick another topic, or switch to <b>Shuffle all</b> to keep scrolling.</p></div>`
        : modeEl.value === "saved" && !topicEl.value
          ? `<div><p>No saved cards yet.</p><p>Tap ♡ on any card to save it here.</p></div>`
          : `<div><p>No cards here yet.</p></div>`;
      feedEl.appendChild(end);
    }
    const last = feedEl.querySelector(".card:last-of-type");
    if (last && added) observer.observe(last);
  }

  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { observer.unobserve(e.target); renderMore(10); }
    }
  }, { root: feedEl, rootMargin: "200% 0px" });

  function makeCard(c, index) {
    const el = tpl.content.firstElementChild.cloneNode(true);
    el.classList.add(`t-${c.type}`);
    el.dataset.id = c.id;
    el.querySelector(".date").textContent = c.dateLabel;
    el.querySelector(".topicName").textContent = c.topic;
    el.querySelector(".kind").textContent = TYPE_LABEL[c.type] || c.type;

    const front = el.querySelector(".front"), back = el.querySelector(".back");
    const swap = enFirst && c.en && ["vocab", "sentence"].includes(c.type);
    front.textContent = swap ? c.en : c.fr;
    back.textContent = swap ? c.fr : (c.en || "");
    if ((front.textContent || "").length > 90) el.classList.add("long");

    const forms = el.querySelector(".forms");
    if (c.forms) for (const f of c.forms) { const li = document.createElement("li"); li.textContent = f; forms.appendChild(li); }
    else forms.remove();

    const extra = el.querySelector(".extra");
    if (c.extra) extra.textContent = c.extra; else extra.remove();

    const link = el.querySelector(".link");
    if (c.url) { link.href = c.url; link.textContent = "▶ Open the activity"; }
    if (c.type === "transform" && c.en) back.textContent = "→ " + c.en;
    if (!back.textContent) el.classList.add("no-back", "revealed");

    el.querySelector(".count").textContent = infinite ? `#${index}` : `${index} / ${queue.length}`;

    const saveBtn = el.querySelector(".save");
    const paintSave = () => { const on = saved.has(c.id); saveBtn.textContent = on ? "♥" : "♡"; saveBtn.classList.toggle("on", on); };
    paintSave();
    saveBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      saved.has(c.id) ? saved.delete(c.id) : saved.add(c.id);
      store.set("fs.saved", [...saved]); paintSave();
    });
    el.querySelector(".speak").addEventListener("click", (ev) => { ev.stopPropagation(); speak(c.forms ? [c.fr, ...c.forms].join(". ") : c.fr); });
    el.querySelector(".share").addEventListener("click", (ev) => { ev.stopPropagation(); share(c); });
    el.addEventListener("click", () => { if (!el.classList.contains("no-back")) el.classList.toggle("revealed"); });
    return el;
  }

  let frVoice = null;
  function pickVoice() {
    const voices = speechSynthesis.getVoices();
    frVoice = voices.find((v) => /^fr(-|_)(FR|CA)/i.test(v.lang)) || voices.find((v) => /^fr/i.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\([^)]*\)/g, "").replace(/_+/g, "…"));
    u.lang = frVoice ? frVoice.lang : "fr-FR";
    if (frVoice) u.voice = frVoice;
    u.rate = 0.9;
    speechSynthesis.speak(u);
  }

  async function share(c) {
    const url = new URL(location.href);
    url.searchParams.set("topic", c.topicKey);
    const text = `${c.fr}${c.en ? " — " + c.en : ""}`;
    try {
      if (navigator.share) await navigator.share({ title: "French Scroll", text, url: url.toString() });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); toast("Link copied"); }
    } catch { /* cancelled */ }
  }

  function toast(msg) { hintEl.textContent = msg; hintEl.classList.remove("gone"); setTimeout(() => hintEl.classList.add("gone"), 1600); }

  function current() {
    const cards = [...feedEl.querySelectorAll(".card")];
    const top = feedEl.scrollTop;
    return cards.find((c) => Math.abs(c.offsetTop - top) < c.offsetHeight / 2);
  }

  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "SELECT") return;
    const h = feedEl.clientHeight;
    if (["ArrowDown", "j", "PageDown"].includes(e.key)) { e.preventDefault(); feedEl.scrollBy({ top: h, behavior: "smooth" }); }
    if (["ArrowUp", "k", "PageUp"].includes(e.key)) { e.preventDefault(); feedEl.scrollBy({ top: -h, behavior: "smooth" }); }
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); current()?.classList.toggle("revealed"); }
  });

  feedEl.addEventListener("scroll", () => hintEl.classList.add("gone"), { once: true });

  modeEl.addEventListener("change", () => { topicEl.value = ""; setParam("topic", ""); setParam("mode", modeEl.value === "mix" ? "" : modeEl.value); buildQueue(); });
  topicEl.addEventListener("change", () => { setParam("topic", topicEl.value); buildQueue(); });
  flipBtn.addEventListener("click", () => {
    enFirst = !enFirst; store.set("fs.enFirst", enFirst);
    flipBtn.setAttribute("aria-pressed", String(enFirst)); buildQueue();
  });
  flipBtn.setAttribute("aria-pressed", String(enFirst));

  fetch(`data/feed.json?v=${Date.now()}`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((json) => {
      data = json;
      fillTopics();
      const p = new URLSearchParams(location.search);
      if (p.get("mode") && [...modeEl.options].some((o) => o.value === p.get("mode"))) modeEl.value = p.get("mode");
      if (p.get("topic") && data.topics.some((t) => t.key === p.get("topic"))) topicEl.value = p.get("topic");
      const latest = data.classes[data.classes.length - 1];
      document.title = `French Scroll · up to ${latest.label}`;
      buildQueue();
      setTimeout(() => hintEl.classList.add("gone"), 5000);
    })
    .catch(() => { feedEl.innerHTML = `<div class="empty"><p>Couldn't load the cards. Pull down to refresh.</p></div>`; });
})();
