/* 사춘기, 어떻게 말 걸까 — 화면 동작
   - 서버 없음, 저장 없음(대화 기록을 브라우저에 남기지 않음)
   - 상태는 메모리에만 있음
*/
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var chat = $("#chat");
  var choicesEl = $("#choices");
  var actionsEl = $("#actions");
  var stepsEl = $("#steps");
  var miniEl = $("#miniActions");
  var backBtn = $("#backBtn");
  var brandEl = $("#topbarBrand");
  var subEl = $("#topbarSub");
  var toastEl = $("#toast");

  var state = { scenario: null, taps: 0 };
  var runId = 0;
  var toastTimer = null;

  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ── 화면 전환 ── */
  function show(name) {
    ["home", "topics", "talk"].forEach(function (n) {
      $("#screen-" + n).classList.toggle("is-active", n === name);
    });
    backBtn.hidden = (name === "home");
    stepsEl.hidden = (name !== "talk");
    if (name === "home") {
      brandEl.textContent = "사춘기, 어떻게 말 걸까";
      subEl.hidden = true;
    }
    if (name === "topics") {
      brandEl.textContent = "고민 고르기";
      subEl.hidden = true;
    }
    window.scrollTo(0, 0);
  }

  /* ── 고민 목록 ── */
  function renderTopics() {
    var grid = $("#topicGrid");
    grid.innerHTML = "";
    SCENARIOS.forEach(function (sc) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "card";
      b.setAttribute("data-id", sc.id);
      b.innerHTML =
        '<span class="card__icon" aria-hidden="true">' + sc.icon + "</span>" +
        '<span class="card__title">' + esc(sc.title) + "</span>" +
        '<span class="card__sub">' + esc(sc.sub) + "</span>";
      b.addEventListener("click", function () { startScenario(sc.id); });
      grid.appendChild(b);
    });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ── 말풍선 ── */
  function scrollBottom() {
    requestAnimationFrame(function () { chat.scrollTop = chat.scrollHeight; });
  }
  function addBubble(text, who) {
    var d = document.createElement("div");
    d.className = "bub bub--" + who;
    d.textContent = text;
    chat.appendChild(d);
    scrollBottom();
    return d;
  }

  function setSteps(n) {
    var items = stepsEl.querySelectorAll("i");
    for (var i = 0; i < items.length; i++) items[i].classList.toggle("is-on", i < n);
  }

  /* ── 시작 ── */
  function startScenario(id) {
    var sc = null;
    for (var i = 0; i < SCENARIOS.length; i++) if (SCENARIOS[i].id === id) sc = SCENARIOS[i];
    if (!sc) return;

    state.scenario = sc;
    state.taps = 0;
    runId++;

    chat.innerHTML = "";
    choicesEl.innerHTML = "";
    actionsEl.hidden = true;
    actionsEl.innerHTML = "";
    miniEl.hidden = false;
    brandEl.textContent = sc.title;
    subEl.textContent = sc.sub;
    subEl.hidden = false;
    setSteps(1);
    show("talk");
    window.scrollTo(0, 0);

    var my = runId;
    (async function () {
      for (var k = 0; k < sc.intro.length; k++) {
        if (my !== runId) return;
        addBubble(sc.intro[k], "bot");
        await sleep(460);
      }
      if (my !== runId) return;
      goNode(sc.start, my);
    })();
  }

  /* ── 노드 진행 ── */
  async function goNode(nodeId, my) {
    my = my || runId;
    var sc = state.scenario;
    var node = sc.nodes[nodeId];
    if (!node) return;

    choicesEl.innerHTML = "";
    actionsEl.hidden = true;

    if (node.b) {
      for (var i = 0; i < node.b.length; i++) {
        if (my !== runId) return;
        addBubble(node.b[i], "bot");
        await sleep(430);
      }
    }
    if (my !== runId) return;

    if (node.result) {
      renderResult(node.result);
      return;
    }

    if (node.check) {
      addBubble(sc.check.q, "bot");
      await sleep(260);
      if (my !== runId) return;
      renderChoices(sc.check.c);
      return;
    }

    if (node.c) renderChoices(node.c);
  }

  function renderChoices(list) {
    choicesEl.innerHTML = "";
    list.forEach(function (opt, idx) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "choice";
      b.textContent = opt.t;
      b.style.animationDelay = idx * 45 + "ms";
      b.addEventListener("click", function () {
        if (choicesEl.dataset.busy === "1") return;
        choicesEl.dataset.busy = "1";
        choicesEl.innerHTML = "";
        addBubble(opt.t, "me");
        state.taps = Math.min(3, state.taps + 1);
        setSteps(Math.max(1, state.taps));
        goNode(opt.n);
      });
      choicesEl.appendChild(b);
    });
    choicesEl.dataset.busy = "0";
    scrollBottom();
  }

  /* ── 결과 카드 ── */
  function renderResult(r) {
    var wrap = document.createElement("div");
    wrap.className = "result";

    var head = document.createElement("div");
    head.className = "result__head" + (r.safety ? " is-safety" : "");
    head.innerHTML =
      (r.safety ? '<span class="tag tag--safety">도움이 필요할 수 있어요</span>' : "") +
      "<h3>" + esc(r.head) + "</h3>" +
      "<p>" + esc(r.summary) + "</p>" +
      (r.note ? '<p class="note-line">' + esc(r.note) + "</p>" : "");
    wrap.appendChild(head);

    if (r.signs && r.signs.length) {
      var sg = document.createElement("div");
      sg.className = "sect sect--sign";
      sg.innerHTML = "<h4>이런 모습이 함께 있다면</h4><ul class=\"sign-list\">" +
        r.signs.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>";
      wrap.appendChild(sg);
    }

    if (r.say && r.say.length) {
      wrap.appendChild(sect("sect--say", "오늘 쓸 수 있는 말", r.say, true));
    }
    if (r.avoid && r.avoid.length) {
      wrap.appendChild(sect("sect--avoid", "하면 안 되는 말", r.avoid, false));
    }

    if (r.contacts && r.contacts.length) {
      var box = document.createElement("div");
      box.className = "sect sect--sign contacts";
      box.innerHTML = "<h4>연결할 곳</h4>" + r.contacts.map(function (key) {
        var c = CONTACTS[key];
        if (!c) return "";
        return '<div class="contact"><div class="contact__body">' +
          '<div class="contact__name">' + esc(c.name) + "</div>" +
          '<p class="contact__desc">' + esc(c.desc) + "</p></div>" +
          (c.tel ? '<a class="contact__call" href="tel:' + esc(c.tel) + '">전화</a>' : "") +
          "</div>";
      }).join("");
      wrap.appendChild(box);
    }

    if (r.tomorrow) {
      var tm = document.createElement("div");
      tm.className = "sect sect--tmr";
      tm.innerHTML = "<h4>내일 이어 갈 한 가지</h4><p class=\"tmr-text\">" + esc(r.tomorrow) + "</p>";
      wrap.appendChild(tm);
    }

    chat.appendChild(wrap);
    miniEl.hidden = true;
    setSteps(3);
    setTimeout(function () {
      try { wrap.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) { scrollBottom(); }
    }, 60);
    renderActions(r);
  }

  function sect(cls, title, items, mark) {
    var d = document.createElement("div");
    d.className = "sect " + cls;
    var html = "<h4>" + esc(title) + "</h4>";
    items.forEach(function (it, i) {
      html += '<div class="item">' +
        '<p class="item__line"><span class="item__mark">' + (i + 1) + "</span>" + esc(it.line) + "</p>" +
        '<p class="item__why">' + esc(it.why) + "</p>" +
        "</div>";
    });
    d.innerHTML = html;
    return d;
  }

  function renderActions(r) {
    actionsEl.innerHTML = "";
    actionsEl.hidden = false;

    var copy = mkBtn("결과 텍스트 복사", "btn btn--dark", function () {
      copyText(buildText(r)).then(function (ok) {
        toast(ok ? "결과를 복사했어요. 카톡에 붙여 보세요." : "복사가 안 됐어요. 화면을 길게 눌러 복사해 주세요.");
      });
    });

    var link = mkBtn("링크 복사", "btn", function () {
      var base = location.origin === "null" || !location.origin
        ? location.href.split("?")[0]
        : location.origin + location.pathname;
      copyText(base + "?s=" + state.scenario.id).then(function (ok) {
        toast(ok ? "이 고민의 링크를 복사했어요." : "링크 복사가 안 됐어요.");
      });
    });

    var again = mkBtn("처음부터", "btn", function () { startScenario(state.scenario.id); });
    var other = mkBtn("다른 고민", "btn", function () { show("topics"); });

    actionsEl.appendChild(copy);
    actionsEl.appendChild(link);
    actionsEl.appendChild(again);
    actionsEl.appendChild(other);
    scrollBottom();
  }

  function mkBtn(label, cls, fn) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = label;
    b.addEventListener("click", fn);
    return b;
  }

  /* ── 복사용 텍스트 ── */
  function buildText(r) {
    var sc = state.scenario;
    var L = [];
    L.push("[사춘기, 어떻게 말 걸까 · " + sc.title + "]");
    L.push(r.head);
    L.push("");
    L.push(r.summary);
    if (r.signs && r.signs.length) {
      L.push("");
      L.push("▪ 이런 모습이 함께 있다면");
      r.signs.forEach(function (s) { L.push("  - " + s); });
    }
    if (r.say && r.say.length) {
      L.push("");
      L.push("✅ 오늘 쓸 수 있는 말");
      r.say.forEach(function (s, i) { L.push((i + 1) + ". " + s.line); L.push("   → " + s.why); });
    }
    if (r.avoid && r.avoid.length) {
      L.push("");
      L.push("✕ 하면 안 되는 말");
      r.avoid.forEach(function (s, i) { L.push((i + 1) + ". " + s.line); L.push("   → " + s.why); });
    }
    if (r.contacts && r.contacts.length) {
      L.push("");
      L.push("☎ 연결할 곳");
      r.contacts.forEach(function (k) {
        var c = CONTACTS[k];
        if (c) L.push("- " + c.name + (c.tel ? " (" + c.tel + ")" : "") + " : " + c.desc);
      });
    }
    if (r.tomorrow) {
      L.push("");
      L.push("🌱 내일 이어 갈 한 가지");
      L.push(r.tomorrow);
    }
    L.push("");
    L.push("이 앱은 의학적 진단이나 치료를 대신하지 않습니다. 아이가 위험하다고 느껴지면 1388, 109로 연락하세요.");
    return L.join("\n");
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallback(text); });
    }
    return Promise.resolve(fallback(text));
  }
  function fallback(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-on"); }, 2400);
  }

  /* ── 이벤트 ── */
  $("#startBtn").addEventListener("click", function () { show("topics"); });

  $("#miniAgain").addEventListener("click", function () { startScenario(state.scenario.id); });
  $("#miniOther").addEventListener("click", function () {
    runId++;
    choicesEl.innerHTML = "";
    actionsEl.hidden = true;
    chat.innerHTML = "";
    show("topics");
  });

  backBtn.addEventListener("click", function () {
    runId++;
    if ($("#screen-talk").classList.contains("is-active")) {
      choicesEl.innerHTML = "";
      actionsEl.hidden = true;
      chat.innerHTML = "";
      show("topics");
    } else if ($("#screen-topics").classList.contains("is-active")) {
      show("home");
    }
  });

  /* ── 시작 ── */
  renderTopics();
  show("home");

  var params = new URLSearchParams(location.search);
  var deep = params.get("s");
  if (deep) {
    var found = SCENARIOS.some(function (s) { return s.id === deep; });
    if (found) startScenario(deep);
  }
})();
