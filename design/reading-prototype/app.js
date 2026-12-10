"use strict";

const main = document.querySelector("#main");
const shell = document.querySelector("#shell");
const footer = document.querySelector("#footer");
const overlay = document.querySelector("#overlay");
const storeKey = "reading-04r-v1";
const letters = ["A", "B", "C", "D"];
const modes = { full: "Full Reading Test", practice: "Practice", mini: "Mini Reading", retry: "Luyện lại câu sai" };
let storageOk = true;
let state = { attempts: [], session: null, published: [], saved: [], words: [], reports: [], drafts: [] };
try {
  const raw = localStorage.getItem(storeKey);
  if (raw) state = { ...state, ...JSON.parse(raw) };
} catch { storageOk = false; }

let settings = { query: "", level: "", sort: "title", collection: "", status: "" };
let config = { mode: "practice", parts: [5, 6, 7], timed: true, time: 15, error: "" };
let reviewFilter = { status: "all", part: "all" };
let libraryState = "ready";
let toastTimer;
let busy = false;
let outcome = "";
let analyticsMode = "all";
let submissionFailure = false;
let configTest = "";
let reviewQuestion = null;

const escapeText = (value = "") => String(value).replace(/[&<>"']/g, char => (
  { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]
));
const route = () => location.hash.slice(1).split("/");
const testList = () => [...DEMO.tests, ...state.published];
const collectionList = () => [...new Map([
  ...DEMO.collections.map(c=>[c.id,c]),
  ...state.published.filter(t=>!DEMO.collections.some(c=>c.id===t.collection))
    .map(t=>[t.collection,{id:t.collection,title:t.collection,description:"Bộ đề tạo trong Admin DEMO."}])
]).values()];
const getTest = id => testList().find(test => test.id === id);
const getAttempt = id => state.attempts.find(item => item.id === id);
const partInfo = id => DEMO.parts.find(part => part.id === id);
const link = (path, label, kind = "") => `<a class="btn ${kind}" href="#${path}">${label}</a>`;
const action = (name, label, kind = "", extras = "") => `<button type="button" class="btn ${kind}" data-action="${name}" ${extras}>${label}</button>`;
const chip = (text, kind = "") => `<span class="chip ${kind}">${text}</span>`;
const dateLabel = value => new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(value);
const identifier = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const statusOf = test => state.session?.test.id === test.id && state.session.status === "working" ? "Đang làm" :
  state.attempts.some(attempt => attempt.test.id === test.id) ? "Đã hoàn thành" : "Chưa làm";
const missing = (title, text, actions = "") => `<section class="card empty"><h2>${title}</h2><p>${text}</p>${actions}</section>`;

function save() {
  try { localStorage.setItem(storeKey, JSON.stringify(state)); storageOk = true; }
  catch { storageOk = false; }
}
function announce(message) {
  const region = document.querySelector("#announcement");
  region.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { region.textContent = ""; }, 2700);
}
function go(path) {
  if (location.hash === "#" + path) render(true);
  else location.hash = path;
}
function pageHead(title, sub = "", actions = "") {
  return `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div>${actions ? `<div class="actions">${actions}</div>` : ""}</div>`;
}
function crumbs(items) {
  return `<div class="breadcrumb" aria-label="Đường dẫn">${items.join('<span aria-hidden="true">/</span>')}</div>`;
}
function nav(path, label, active) {
  return `<a href="#${path}" ${active === path ? 'aria-current="page"' : ""}>${label}</a>`;
}
function drawShell(active) {
  if (active === "exam") {
    shell.innerHTML = "";
    footer.innerHTML = "";
    return;
  }
  shell.innerHTML = `<div class="shell-bar"><div class="top"><a class="brand" href="#home">
    <span class="brand-emblem" aria-hidden="true">R</span><span>TOEIC Practice<small>READING STUDIO</small></span></a>
    <nav class="nav" aria-label="Điều hướng chính">
      ${nav("home","Trang chủ",active)}${nav("library","Kho đề",active)}${nav("history","Lịch sử",active)}${nav("analytics","Thống kê",active)}
      <details><summary>Tài khoản</summary><div class="menu">
      ${nav("profile","Tổng quan",active)}${nav("notebook","Sổ câu sai",active)}${nav("vocabulary","Sổ từ vựng",active)}${nav("admin","Quản trị DEMO",active)}
      </div></details>
    </nav></div></div>`;
  footer.innerHTML = `<div class="footer-bar"><div class="wrap split-label"><span>TOEIC Practice · Reading</span><span>Prototype 04R · Nội dung DEMO tự tạo</span></div></div>`;
}

function homePage() {
  const choices = DEMO.parts.map(p => `<a class="card part-tile" href="#quick/${p.id}">
    <span class="part-index">P${p.id}</span><h3>${p.title}</h3><p>${p.english} · ${p.count} câu trong Full Reading</p></a>`).join("");
  const example = DEMO.tests[0].questions[0];
  return `<div class="wrap page">
    <section class="hero"><div><p class="hero-label">TOEIC READING · PART 5–7</p>
      <h1>Luyện Reading<br> theo nhịp của bạn.</h1><p>Thử sức với Full Reading 75 phút, luyện từng Part hoặc tiếp tục từ câu bạn đã dừng.</p>
      <div class="actions">${link("library","Mở kho đề →","accent")}${state.session?.status === "working" ? link("exam","Tiếp tục bài dở","outline") : link("quick/5","Luyện Part 5","outline")}</div>
    </div><div class="preview-sheet" aria-label="Mẫu câu hỏi Part 5"><div class="split-label">
      ${chip("PART 5")}<small>DEMO · Câu ${example.id}</small></div><h2 lang="en">${escapeText(example.prompt)}</h2>
      <ol lang="en">${example.options.map((o,i) => `<li>${letters[i]} · ${escapeText(o)}</li>`).join("")}</ol></div></section>
    <section class="section"><div class="split-label"><h2>Luyện theo Part</h2>${link("library","Xem tất cả đề")}</div>
    <div class="grid-3">${choices}</div></section>
    <section class="section"><h2>Bài luyện đề xuất</h2>${testCard(DEMO.tests[0])}</section></div>`;
}
function testCard(test) {
  const status = statusOf(test);
  return `<article class="card test-row"><div class="test-mark" aria-hidden="true">R</div><div>
    <div class="inline">${chip("DEMO")}${chip(status,status === "Đã hoàn thành" ? "success" : "neutral")}</div>
    <h2>${escapeText(test.title)}</h2><p class="muted">${escapeText(test.description || "Đề nhập trong prototype.")}</p>
    <small>${test.full ? "100 vị trí · 75 phút" : `${test.questions.length} câu mẫu`} · ${escapeText(test.difficulty)} · v${test.version}</small>
  </div>${link("detail/" + test.id,"Xem đề →","primary")}</article>`;
}
function libraryPage() {
  return `<div class="wrap page">${crumbs(['<a href="#home">Trang chủ</a>','Kho đề'])}
    ${pageHead("Kho đề Reading","Chọn đề, xem cấu trúc và chọn cách luyện.")}
    <div class="grid-3" aria-label="Bộ đề">${collectionList().map(c => `<div class="card"><h2>${escapeText(c.title)}</h2><p>${escapeText(c.description)}</p>
      ${action("collection", "Xem bộ đề", "", `data-id="${escapeText(c.id)}"`)}</div>`).join("")}</div>
    <section class="section"><h2>Danh sách đề</h2>
    <div class="filter">
      <label class="field">Tìm đề<input id="search" type="search" placeholder="Ví dụ: Reading Set" value="${escapeText(settings.query)}"></label>
      <label class="field">Độ khó<select data-filter="level"><option value="">Tất cả</option>${["Cơ bản","Trung bình","Nâng cao"].map(v=>`<option ${v === settings.level ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="field">Tiến trình<select data-filter="status"><option value="">Tất cả</option>${["Chưa làm","Đang làm","Đã hoàn thành"].map(v=>`<option ${v === settings.status ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="field">Sắp xếp<select data-filter="sort"><option value="title">Tên đề</option><option value="recent" ${settings.sort === "recent" ? "selected" : ""}>Mới thêm</option></select></label>
    </div><div id="library-list" class="results-list" aria-live="polite">${libraryList()}</div>
    <details class="section"><summary>Kiểm tra trạng thái kho đề DEMO</summary><div class="actions">
      ${action("library-state","Đang tải","",'data-value="loading"')}${action("library-state","Kho trống","",'data-value="empty"')}${action("library-state","Lỗi tải","",'data-value="error"')}${action("library-state","Phục hồi dữ liệu","",'data-value="ready"')}</div></details>
    </section></div>`;
}
function libraryList() {
  if (libraryState === "loading") return '<div class="skeleton" role="status" aria-label="Đang tải danh sách đề"></div>';
  if (libraryState === "error") return `<div class="notice error" role="alert"><p>Không tải được kho đề DEMO.</p>${action("library-state","Thử lại","",'data-value="ready"')}</div>`;
  if (libraryState === "empty") return missing("Kho đề đang trống","Các đề đã xuất bản sẽ xuất hiện ở đây.");
  const needle = settings.query.trim().toLocaleLowerCase("vi");
  const filtered = testList().filter(t =>
    t.title.toLocaleLowerCase("vi").includes(needle) &&
    (!settings.collection || t.collection === settings.collection) &&
    (!settings.level || settings.level === t.difficulty) &&
    (!settings.status || settings.status === statusOf(t))
  );
  const sorted = settings.sort === "recent" ? filtered.reverse() : filtered.sort((a,b)=>a.title.localeCompare(b.title,"vi"));
  return sorted.length ? sorted.map(testCard).join("") :
    missing("Không có kết quả phù hợp","Hãy đổi từ khóa hoặc bộ lọc.",action("clear-search","Xóa bộ lọc"));
}
function detailPage(test) {
  return `<div class="wrap page">${crumbs(['<a href="#library">Kho đề</a>',escapeText(test.title)])}
    ${pageHead(escapeText(test.title), escapeText(test.description || "Đề Reading DEMO."), link("configure/" + test.id,"Chọn chế độ →","primary"))}
    <div class="side-layout"><section class="card"><div class="inline">${chip("DEMO")}${chip(escapeText(test.difficulty),"neutral")}${chip("v" + test.version,"neutral")}</div>
    <h2 class="section">Cấu trúc Reading</h2><table><thead><tr><th scope="col">Part</th><th scope="col">Nội dung</th><th scope="col">${test.full ? "Chuẩn Full" : "Câu mẫu"}</th></tr></thead><tbody>
      ${DEMO.parts.map(p=>`<tr><td>Part ${p.id}</td><td>${p.title}</td><td>${test.full ? p.count : test.questions.filter(q=>q.part===p.id).length}</td></tr>`).join("")}</tbody></table></section>
      <aside class="card"><h2>Trước khi bắt đầu</h2><p>${test.full ? "Full Reading có 100 vị trí, 75 phút. Prototype chấm trên " : "Bản xuất bản mô phỏng có "}<strong>${test.questions.length} câu có nội dung DEMO.</strong></p>
      <p>Kết quả và bài làm dở được lưu trên trình duyệt này.</p>${state.session?.test.id === test.id && state.session.status === "working" ? link("exam","Tiếp tục bài dở","primary") : ""}</aside></div></div>`;
}
function configPage(test) {
  const menu = [["practice","Luyện một hoặc nhiều Part"],...(test.full ? [["full","100 vị trí · 75 phút"]] : []),...(test.mini ? [["mini",`${test.mini.ids.length} câu · ${test.mini.minutes} phút`]] : [])];
  const possible = DEMO.parts.filter(p=>test.questions.some(q=>q.part===p.id));
  const selected = test.questions.filter(q=>config.parts.includes(q.part)).length;
  const count = config.mode === "full" ? test.questions.length : config.mode === "mini" ? test.mini.ids.length : selected;
  return `<div class="wrap page">${crumbs(['<a href="#library">Kho đề</a>',`<a href="#detail/${test.id}">${escapeText(test.title)}</a>`,'Cấu hình'])}${pageHead("Cấu hình bài luyện", escapeText(test.title))}
    <div class="side-layout"><form id="config-form" class="card config-form"><fieldset><legend>Chế độ</legend><div class="mode-options">
    ${menu.map(([key,label])=>`<label class="choice"><input type="radio" name="mode" value="${key}" ${config.mode===key?"checked":""}><span><strong>${modes[key]}</strong>${label}</span></label>`).join("")}
    </div></fieldset>
    ${config.mode === "practice" ? `<fieldset><legend>Part được chọn</legend><div class="mode-options">${possible.map(p=>`<label class="choice"><input type="checkbox" name="part" value="${p.id}" ${config.parts.includes(p.id)?"checked":""}><span><strong>Part ${p.id}</strong>${p.title}</span></label>`).join("")}</div></fieldset>
    <fieldset><legend>Thời gian</legend><div class="actions"><label class="choice"><input type="radio" name="timed" value="yes" ${config.timed?"checked":""}>Có giới hạn</label><label class="choice"><input type="radio" name="timed" value="no" ${!config.timed?"checked":""}>Không giới hạn</label></div>
    ${config.timed ? `<label class="field">Số phút<input type="number" name="minutes" min="1" max="120" required value="${config.time}"></label>` : ""}</fieldset>` : ""}
    ${config.error ? `<p class="notice error" role="alert">${config.error}</p>` : ""}
    <div class="actions"><button class="btn primary" type="submit">Bắt đầu làm bài →</button>${state.session?.status === "working" ? link("exam","Tiếp tục phiên đang làm") : ""}</div></form>
    <aside class="card"><h2>Phạm vi đã chọn</h2><p><strong>${modes[config.mode]}</strong> · ${count} câu DEMO</p>
    <p>${config.mode === "full" ? "Bảng điều hướng có đủ 100 vị trí. Các vị trí chưa có nội dung sẽ bị khóa và không tính điểm." : "Điểm tính trên số câu DEMO trong phạm vi bạn chọn."}</p>
    <small>Đáp án hiển thị khi chữa bài sau nộp.</small></aside></div></div>`;
}
function begin(test, mode, questions, minutes) {
  state.session = { id: identifier(), test: structuredClone(test), mode, ids: questions.map(q => q.id), current: questions[0].id,
    answers: {}, flags: {}, scroll: {}, started: Date.now(), deadline: minutes ? Date.now() + minutes * 60000 : null, status: "working" };
  submissionFailure = false;
  save();
  go("exam");
}
function elapsed(session) { return Math.max(0, Date.now() - session.started); }
function remaining(session) { return session.deadline === null ? null : Math.max(0, session.deadline - Date.now()); }
function asClock(ms) {
  const secs = Math.max(0, Math.floor(ms / 1000));
  const two = n => String(n).padStart(2,"0");
  return `${two(Math.floor(secs / 3600))}:${two(Math.floor(secs / 60) % 60)}:${two(secs % 60)}`;
}
function currentQuestion(session) { return session.test.questions.find(q => q.id === session.current); }
function passageBlock(text, question, test, review) {
  return escapeText(text).replace(/\[\[(\d+)\]\]/g, (_, idText) => {
    const id = Number(idText);
    const other = test.questions.find(q => q.id === id);
    return `<span class="blank ${id===question.id?"active":""}">${review && other ? escapeText(other.options[other.key]) : `[${id}] ____`}</span>`;
  });
}
function passage(question, test, review = false) {
  const group = test.groups[question.group];
  if (!group) return "";
  return `<section id="passage" class="card passage-pane" tabindex="0" aria-label="Văn bản đọc">
    <div class="split-label">${chip(question.part === 6 ? "Đoạn văn chung" : ["","Văn bản đơn","Văn bản kép","Văn bản ba"][group.passages.length])}
    ${!review ? '<a href="#question" data-jump="question" class="btn">Tới câu hỏi ↓</a>' : ""}</div>
    ${group.passages.length > 1 ? `<nav class="doc-jump" aria-label="Đến văn bản">${group.passages.map((_,i)=>`<a class="btn" href="#document-${i}" data-jump="document-${i}">Văn bản ${i+1}</a>`).join("")}</nav>` : ""}
    ${group.passages.map((p,i)=>`<article class="document" id="document-${i}" tabindex="-1">
      <small>${escapeText(p.kind)}</small><h2 lang="en">${escapeText(p.title)}</h2>
      ${p.blocks.map((b,j)=>`<p lang="en">${review && question.evidence?.[0]===i && question.evidence?.[1]===j ? `<mark>${passageBlock(b,question,test,review)}</mark>` : passageBlock(b,question,test,review)}</p>`).join("")}
      ${p.table ? `<div class="table-wrap" tabindex="0" aria-label="Bảng lịch trình"><table lang="en">
      <thead><tr>${p.table.headers.map(h=>`<th scope="col">${escapeText(h)}</th>`).join("")}</tr></thead><tbody>${p.table.rows.map(row=>`<tr>${row.map(c=>`<td>${escapeText(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
      ${review ? `<details><summary>Bản dịch văn bản</summary><p>${escapeText(p.translation || "Chưa có bản dịch cho văn bản này.")}</p></details>` : ""}</article>`).join("")}</section>`;
}
function palette(session) {
  const defined = new Set(session.test.questions.map(q=>q.id));
  const inScope = new Set(session.ids);
  return `<aside class="card navigator" aria-label="Bảng câu hỏi"><h2>Bảng câu hỏi</h2>
    <p class="muted"><small>Viền xanh: đang xem · ✓: đã trả lời · chấm cam: đã đánh dấu · nền xám: ngoài phạm vi hoặc chưa có nội dung.</small></p>
    ${DEMO.parts.map(part=>`<details class="navigator-part" open><summary>Part ${part.id} · ${session.ids.filter(id=>session.test.questions.find(q=>q.id===id)?.part===part.id).length} câu DEMO</summary>
      <div class="navigator-grid">${Array.from({length:part.count},(_,i)=>part.first+i).map(id=>{
        const picked = session.answers[id] !== undefined;
        const flag = !!session.flags[id];
        const enabled = inScope.has(id);
        const description = !defined.has(id) ? "chưa có nội dung DEMO" : !enabled ? "ngoài phạm vi" : [picked?"đã trả lời":"chưa trả lời",flag?"đã đánh dấu":""].filter(Boolean).join(", ");
        return `<button class="cell ${picked?"answered":""} ${flag?"flagged":""}" type="button" data-action="question" data-id="${id}" ${enabled?"":"disabled"} ${session.current===id?'aria-current="true"':""} aria-label="Câu ${id}, ${description}">${id}${picked?"✓":""}</button>`;
      }).join("")}</div></details>`).join("")}</aside>`;
}
function examPage(session) {
  const q = currentQuestion(session);
  const index = session.ids.indexOf(q.id);
  const count = Object.keys(session.answers).length;
  const answer = session.answers[q.id];
  const disabled = session.status !== "working" ? "disabled" : "";
  const duration = remaining(session);
  return `<header class="exam-header"><div class="wrap exam-bar">
    <div class="exam-meta"><strong>${escapeText(session.test.title)}</strong><small>${modes[session.mode]} · Part ${q.part} · <span id="answered-count">${count}/${session.ids.length}</span> DEMO · <span id="save-status">${storageOk?"Đã lưu trên thiết bị":"Lưu cục bộ không khả dụng"}</span></small></div>
    <time class="clock" id="clock" aria-label="${duration===null?"Thời gian đã luyện":"Thời gian còn lại"}">${asClock(duration ?? elapsed(session))}</time>
    <div class="actions">${action("navigator","Bảng câu","nav-small")}${action("exit","Thoát")}${action("submit-dialog","Nộp bài","primary",disabled)}</div>
  </div><progress id="exam-progress" class="exam-progress" value="${count}" max="${session.ids.length}" aria-label="Tiến độ trả lời"></progress></header>
  <div class="wrap workbench">
    ${session.status === "locked" ? `<div class="notice warning" role="status">Bài đã khóa. ${action("commit","Thử nộp lại","primary")}</div>` : ""}
    <div class="exam-layout"><div class="exam-context ${q.group?"with-passage":""}">${passage(q,session.test)}
      <section id="question" class="card question-pane" tabindex="-1" aria-label="Câu ${q.id}">
        <div class="split-label">${chip(`Part ${q.part} · Câu ${q.id}`)}${action("flag",session.flags[q.id]?"Đã đánh dấu":"Đánh dấu","",`id="flag-button" aria-pressed="${!!session.flags[q.id]}" ${disabled}`)}</div>
        <h1 class="question-text" lang="${q.part===6?"vi":"en"}">${escapeText(q.prompt)}</h1>
        ${q.group ? '<a href="#passage" data-jump="passage" class="btn">↑ Về văn bản</a>' : ""}
        <fieldset class="question-bottom"><legend>Chọn một phương án</legend><div class="options">
        ${q.options.map((option,i)=>`<label class="option ${i===answer?"selected":""}"><input type="radio" name="answer" value="${i}" ${i===answer?"checked":""} ${disabled}><span class="key" aria-hidden="true">${letters[i]}</span><span lang="en">${escapeText(option)}</span></label>`).join("")}</div></fieldset>
        <div class="actions">${action("previous","← Câu trước","",index<=0?"disabled":"")}${action("next","Câu tiếp →","primary",index>=session.ids.length-1?"disabled":"")}${action("clear","Bỏ chọn","",`id="clear-answer" ${answer===undefined||disabled?"disabled":""}`)}</div>
        <p class="muted section"><small>Phím A–D để chọn · ← / → để chuyển · F để đánh dấu</small></p>
      </section></div>${palette(session)}</div></div>`;
}
function moveQuestion(id, focus = true) {
  const session = state.session;
  if (!session || !session.ids.includes(id)) return;
  const previous = currentQuestion(session);
  const passagePane = document.querySelector("#passage");
  if (previous.group && passagePane) session.scroll[previous.group] = passagePane.scrollTop;
  session.current = id;
  save();
  if (overlay.open) overlay.close();
  render(false);
  if (focus) document.querySelector("#question")?.focus({preventScroll:true});
}
function patchAnswers() {
  const session = state.session;
  const current = currentQuestion(session);
  const value = session.answers[current.id];
  main.querySelectorAll('input[name="answer"]').forEach(radio => {
    radio.checked = Number(radio.value) === value;
    radio.closest(".option").classList.toggle("selected",radio.checked);
  });
  document.querySelector("#clear-answer").disabled = value === undefined;
  const count = Object.keys(session.answers).length;
  document.querySelector("#answered-count").textContent = `${count}/${session.ids.length}`;
  document.querySelector("#save-status").textContent = storageOk ? "Đã lưu trên thiết bị" : "Lưu cục bộ không khả dụng";
  document.querySelector("#exam-progress").value = count;
  const old = main.querySelector(".navigator");
  const collapsed = Array.from(old.querySelectorAll("details")).map(x => !x.open);
  old.outerHTML = palette(session);
  main.querySelectorAll(".navigator details").forEach((el,i)=>{ el.open = !collapsed[i]; });
  const flag = document.querySelector("#flag-button");
  flag.textContent = session.flags[current.id] ? "Đã đánh dấu" : "Đánh dấu";
  flag.setAttribute("aria-pressed",String(!!session.flags[current.id]));
}
function changeAnswer(value) {
  const session = state.session;
  if (!session || session.status !== "working") return;
  if (remaining(session) === 0) { commit(); return; }
  if (value === null) delete session.answers[session.current];
  else session.answers[session.current] = value;
  save();
  patchAnswers();
}
function counts(attempt, ids = attempt.ids) {
  let right = 0, wrong = 0, blank = 0;
  ids.forEach(id=>{
    const question = attempt.test.questions.find(q=>q.id===id);
    const answer = attempt.answers[id];
    if (answer === undefined) blank++;
    else if (answer === question.key) right++;
    else wrong++;
  });
  return {right,wrong,blank,total:ids.length,accuracy:ids.length?Math.round(100*right/ids.length):0};
}
function showDialog(title, content) {
  overlay.innerHTML = `<h2 id="dialog-title">${title}</h2>${content}`;
  if (!overlay.open) overlay.showModal();
  overlay.focus();
}
function submitDialog() {
  const session = state.session;
  const total = session.ids.length;
  const answered = Object.keys(session.answers).length;
  const flags = Object.values(session.flags).filter(Boolean).length;
  showDialog("Nộp bài Reading?", `<dl class="stats"><div class="stat"><dt>Đã trả lời</dt><dd>${answered}/${total}</dd></div>
    <div class="stat"><dt>Bỏ trống</dt><dd>${total-answered}</dd></div><div class="stat"><dt>Đánh dấu</dt><dd>${flags}</dd></div></dl>
    <p>${session.deadline===null?"Thời gian luyện":"Thời gian còn lại"}: ${asClock(remaining(session) ?? elapsed(session))}. Sau khi nộp, các đáp án sẽ được khóa.</p>
    <div class="actions">${action("dialog-close","Quay lại làm bài")}${action("commit","Xác nhận nộp","primary")}</div>
    <details class="section"><summary>Kiểm tra lỗi nộp DEMO</summary><label class="choice"><input id="simulate-submit-error" type="checkbox">Giả lập lần gửi đầu thất bại</label></details>`);
}
async function commit() {
  const session = state.session;
  if (!session || busy) return;
  if (getAttempt(session.id)) { if (overlay.open) overlay.close(); go("result/"+session.id); return; }
  if (!["working","locked"].includes(session.status)) return;
  busy = true;
  session.status = "locked";
  save();
  const simulate = document.querySelector("#simulate-submit-error")?.checked && !submissionFailure;
  showDialog("Đang nộp bài", '<p role="status">Đang gửi kết quả DEMO…</p>');
  await new Promise(resolve=>setTimeout(resolve,250));
  if (simulate) {
    submissionFailure = true;
    busy = false;
    render(false);
    showDialog("Gửi bài thất bại",`<p role="alert">Đáp án đã khóa. Bạn có thể gửi lại cùng phiên.</p><div class="actions">${action("dialog-close","Đóng")}${action("commit","Thử nộp lại","primary")}</div>`);
    return;
  }
  showDialog("Đã nộp bài", '<p role="status">Đang chấm từ đáp án DEMO…</p>');
  await new Promise(resolve=>setTimeout(resolve,230));
  const attempt = { ...structuredClone(session), status: "completed", submitted: Date.now(), duration: session.deadline ? Math.min(elapsed(session),session.deadline-session.started) : elapsed(session) };
  state.attempts.unshift(attempt);
  state.session = null;
  save();
  busy = false;
  if (overlay.open) overlay.close();
  go("result/"+attempt.id);
}
function stats(attempt) {
  const score = counts(attempt);
  return `<div class="stats">${[["Đúng",score.right],["Sai",score.wrong],["Bỏ trống",score.blank]].map(([label,value])=>`<div class="stat"><div class="stat-number">${value}</div><small>${label}</small></div>`).join("")}</div>`;
}
function partTable(attempt) {
  return `<table><thead><tr><th scope="col">Part</th><th scope="col">Đúng</th><th scope="col">Sai</th><th scope="col">Bỏ trống</th><th scope="col">Chính xác</th></tr></thead><tbody>
  ${DEMO.parts.map(p=>{
    const ids=attempt.ids.filter(id=>attempt.test.questions.find(q=>q.id===id)?.part===p.id);
    const score=counts(attempt,ids);
    return `<tr><th scope="row">Part ${p.id}</th><td>${ids.length?score.right:"—"}</td><td>${ids.length?score.wrong:"—"}</td><td>${ids.length?score.blank:"—"}</td><td>${ids.length?score.accuracy+"%":"—"}</td></tr>`;
  }).join("")}</tbody></table>`;
}
function resultPage(attempt) {
  const score = counts(attempt);
  return `<div class="wrap page">${crumbs(['<a href="#history">Lịch sử</a>','Kết quả'])}
  ${pageHead("Kết quả Reading",escapeText(attempt.test.title) + " · " + modes[attempt.mode],
    link("review/"+attempt.id,"Chữa đề →","primary")+link("configure/"+attempt.test.id,"Làm lại"))}
  <div class="side-layout"><section class="card"><div class="split-label"><h2>Điểm thô DEMO</h2>${chip("Đã hoàn thành","success")}</div>
  <p class="stat-number">${score.right}/${score.total} <small>· ${score.accuracy}%</small></p>${stats(attempt)}
  <p class="muted section">Thời gian làm: <time>${asClock(attempt.duration)}</time>. Chưa có bảng quy đổi Reading hợp lệ cho dữ liệu mẫu.</p></section>
  <section class="card"><h2>Kết quả theo Part</h2><div class="table-wrap">${partTable(attempt)}</div></section></div>
  <section class="card section"><div class="split-label"><h2>Danh sách câu hỏi</h2>${score.wrong ? action("retry","Luyện lại câu sai","",`data-id="${attempt.id}"`) : ""}</div>
    <div class="actions">${attempt.ids.map(id=>link("review/"+attempt.id+"/"+id,`Câu ${id}`)).join("")}</div></section></div>`;
}
function questionOutcome(attempt,q) {
  const answer = attempt.answers[q.id];
  return answer === undefined ? "blank" : answer === q.key ? "right" : "wrong";
}
function reviewPage(attempt, urlQuestion) {
  const filtered = attempt.test.questions.filter(q=>attempt.ids.includes(q.id) &&
    (reviewFilter.part==="all" || q.part===Number(reviewFilter.part)) &&
    (reviewFilter.status==="all" || (reviewFilter.status==="flag" ? attempt.flags[q.id] : questionOutcome(attempt,q)===reviewFilter.status))
  );
  const q = filtered.find(item=>item.id===Number(urlQuestion || reviewQuestion)) || filtered[0];
  reviewQuestion = q?.id;
  const filter = (key, values) => `<select data-review="${key}" aria-label="${key==="part"?"Part":"Trạng thái"}">${values.map(([v,label])=>`<option value="${v}" ${reviewFilter[key]===v?"selected":""}>${label}</option>`).join("")}</select>`;
  return `<div class="wrap page">${crumbs([`<a href="#result/${attempt.id}">Kết quả</a>`,'Chữa đề'])}${pageHead("Chữa đề Reading",escapeText(attempt.test.title))}
    <div class="filter"><label class="field">Trạng thái${filter("status",[["all","Tất cả"],["right","Câu đúng"],["wrong","Câu sai"],["blank","Câu bỏ trống"],["flag","Đã đánh dấu"]])}</label><label class="field">Part${filter("part",[["all","Tất cả Part"],["5","Part 5"],["6","Part 6"],["7","Part 7"]])}</label>
    ${q ? `<label class="field">Câu hỏi<select data-review="question" aria-label="Câu hỏi">${filtered.map(item=>`<option value="${item.id}" ${item.id===q.id?"selected":""}>Câu ${item.id}</option>`).join("")}</select></label>`:""}</div>
    ${!q ? missing("Không có câu phù hợp","Thử đổi bộ lọc.") : `<div class="exam-context ${q.group?"with-passage":""}">
    ${passage(q,attempt.test,true)}<section class="card"><div class="split-label">${chip(`Part ${q.part} · Câu ${q.id}`)}
    ${chip({right:"Đúng",wrong:"Sai",blank:"Bỏ trống"}[questionOutcome(attempt,q)],{right:"success",wrong:"error",blank:"neutral"}[questionOutcome(attempt,q)])}</div>
    <h2 class="question-text">${escapeText(q.prompt)}</h2><div class="options">${q.options.map((o,i)=>`<div class="option ${q.key===i?"correct":attempt.answers[q.id]===i?"wrong":""}"><span class="key">${letters[i]}</span><span lang="en">${escapeText(o)}</span>${q.key===i?chip("Đáp án đúng","success"):""}${attempt.answers[q.id]===i?chip("Bạn chọn","neutral"):""}</div>`).join("")}</div>
    <h3>Giải thích</h3><p>${escapeText(q.explanation || "Chưa có lời giải cho câu này.")}</p>
    ${q.rationales ? `<details><summary>Giải thích từng phương án</summary><ol type="A">${q.rationales.map(item=>`<li>${escapeText(item)}</li>`).join("")}</ol></details>`:""}
    <h3>Dịch câu hỏi</h3><p>${escapeText(q.translation || "Chưa có bản dịch câu hỏi.")}</p>
    ${q.group && !q.evidence ? '<p class="muted">Chưa có tham chiếu dẫn chứng riêng cho câu này.</p>' : ""}
    ${q.vocabulary ? `<p><strong>${escapeText(q.vocabulary.word)}</strong> · ${escapeText(q.vocabulary.meaning)}</p>` : ""}
    <div class="actions">${action("save-question","Lưu câu hỏi","",`data-id="${attempt.id}" data-question="${q.id}"`)}
    ${q.vocabulary ? action("save-word","Lưu từ","",`data-id="${attempt.id}" data-question="${q.id}"`) : ""}
    ${action("report","Báo lỗi nội dung","",`data-id="${attempt.id}" data-question="${q.id}"`)}</div></section></div>`}</div>`;
}
function historyPage() {
  return `<div class="wrap page">${pageHead("Lịch sử làm bài","Các bài đã làm trên trình duyệt này.",link("analytics","Xem thống kê"))}
    ${state.session?.status === "working" ? `<div class="notice split-label"><span>Bài đang làm · ${escapeText(state.session.test.title)}</span>${link("exam","Tiếp tục","primary")}</div>` : ""}
    <section class="section results-list">${state.attempts.length ? state.attempts.map(a=>`<article class="card test-row"><div class="test-mark" aria-hidden="true">R</div><div>
    <h2>${escapeText(a.test.title)}</h2><p>${modes[a.mode]} · v${a.test.version} · ${dateLabel(a.submitted)}</p><small>${counts(a).right}/${a.ids.length} câu đúng</small></div>${link("result/"+a.id,"Xem kết quả")}</article>`).join("") : missing("Chưa có bài đã nộp","Kết quả đầu tiên sẽ xuất hiện sau khi bạn nộp bài.",link("library","Mở kho đề","primary"))}</section></div>`;
}
function analyticsPage(profile = false) {
  const items = state.attempts.filter(a=>analyticsMode==="all"||a.mode===analyticsMode);
  const total=items.reduce((t,a)=>t+a.ids.length,0);
  const minutes=Math.floor(items.reduce((t,a)=>t+a.duration,0)/60000);
  const accuracy=total ? Math.round(100*items.reduce((t,a)=>t+counts(a).right,0)/total) : 0;
  return `<div class="wrap page">${pageHead(profile?"Tổng quan cá nhân":"Thống kê Reading","Tổng hợp từ các lần làm DEMO của bạn.",profile ? link("history","Mở lịch sử") : "")}
    ${profile ? `<div class="actions">${link("notebook","Sổ câu sai")}${link("vocabulary","Sổ từ vựng")}${link("admin","Quản trị DEMO")}${state.session?.status==="working"?link("exam","Tiếp tục bài dở","primary"):""}</div>` : ""}
    <section class="section card"><div class="filter"><label class="field">Chế độ<select id="analytics-mode"><option value="all">Tất cả chế độ</option>
    ${Object.entries(modes).map(([k,l])=>`<option value="${k}" ${k===analyticsMode?"selected":""}>${l}</option>`).join("")}</select></label></div>
    <div class="stats">${[["Lượt đã làm",items.length],["Câu đã luyện",total],["Thời gian",minutes+" phút"]].map(([l,v])=>`<div class="stat"><div class="stat-number">${v}</div><small>${l}</small></div>`).join("")}</div>
    <p class="section">Tỷ lệ chính xác: <strong>${items.length?accuracy+"%":"—"}</strong> · Điểm Reading ước tính gần nhất và cao nhất: <strong>chưa có dữ liệu</strong>.</p>
    <label class="field">Mục tiêu Reading (5–495, tự đặt)<input id="goal-score" type="number" step="5" min="5" max="495" value="${state.goal || ""}"></label></section>
    ${items.length ? `<div class="grid-2 section"><section class="card"><h2>Độ chính xác theo lần làm</h2>
    ${items.slice(0,8).reverse().map(a=>`<p><small>${dateLabel(a.submitted)} · ${modes[a.mode]}</small><br><progress max="100" value="${counts(a).accuracy}" aria-label="Độ chính xác"></progress> ${counts(a).accuracy}%</p>`).join("")}</section>
    <section class="card"><h2>Thống kê Part 5–7</h2>${DEMO.parts.map(p=>{
      const rows = items.map(a=>counts(a,a.ids.filter(id=>a.test.questions.find(q=>q.id===id)?.part===p.id)));
      const sum=rows.reduce((t,row)=>t+row.total,0);
      const right=rows.reduce((t,row)=>t+row.right,0);
      return `<p>Part ${p.id} · ${p.title}<br><strong>${sum ? `${right}/${sum} đúng · ${Math.round(100*right/sum)}%` : "Chưa luyện"}</strong></p>`;
    }).join("")}</section></div>` : `<div class="section">${missing("Chưa có dữ liệu cho chế độ này","Hãy hoàn thành một bài để xem tiến độ.",link("library","Mở kho đề","primary"))}</div>`}</div>`;
}
function notebookPage(vocab = false) {
  const wrong = state.attempts.flatMap(a=>a.ids.filter(id=>questionOutcome(a,a.test.questions.find(q=>q.id===id))==="wrong").map(id=>({attempt:a.id,id,key:a.test.id+"/"+a.test.version+"/"+id})));
  const rows = vocab ? state.words : [...new Map([...wrong,...state.saved].map(x=>[x.key,x])).values()];
  return `<div class="wrap page">${pageHead(vocab?"Sổ từ vựng":"Sổ câu sai",vocab?"Từ bạn đã lưu khi chữa đề.":"Câu sai và câu đã lưu từ bài chữa.")}
  ${rows.length ? `<div class="results-list">${rows.map(row=> {
    const attempt=getAttempt(row.attempt);
    const q=attempt?.test.questions.find(item=>item.id===row.id);
    return `<article class="card split-label"><div><h2>${escapeText(vocab ? q.vocabulary.word : `Câu ${q.id} · Part ${q.part}`)}</h2>
      <p>${escapeText(vocab ? q.vocabulary.meaning : q.prompt)}</p></div>${link("review/"+attempt.id+"/"+q.id,"Mở bài chữa")}</article>`;
  }).join("")}</div>` : missing("Sổ đang trống","Mở bài chữa để lưu nội dung cần ôn.",link("history","Xem lịch sử"))}</div>`;
}
function missingPage() {
  return `<div class="wrap page">${missing("Không tìm thấy nội dung","Đường dẫn này chưa có dữ liệu DEMO.",link("library","Về kho đề","primary"))}</div>`;
}
function render(focus = false) {
  const [page = "home",id,q] = route();
  const active = page || "home";
  drawShell(active);
  const test = getTest(id);
  const attempt = getAttempt(id);
  if (active === "quick") {
    config = { mode:"practice",parts:[Number(id)],timed:true,time:15,error:"" };
    configTest = DEMO.tests[0].id;
    go("configure/"+configTest);
    return;
  }
  if (active === "configure" && configTest !== id) {
    configTest = id;
    config = { mode:"practice",parts:[5,6,7],timed:true,time:15,error:"" };
  }
  const pages = {
    home:homePage, library:libraryPage, detail:()=>test?detailPage(test):missingPage(),
    configure:()=>test?configPage(test):missingPage(), exam:()=>state.session?examPage(state.session):missingPage(),
    result:()=>attempt?resultPage(attempt):missingPage(), review:()=>attempt?reviewPage(attempt,q):missingPage(),
    history:historyPage, analytics:()=>analyticsPage(), profile:()=>analyticsPage(true), notebook:()=>notebookPage(), vocabulary:()=>notebookPage(true),
    admin:()=>adminPage(id,q)
  };
  main.innerHTML = (pages[active] || missingPage)();
  if (active === "exam" && state.session) {
    const pane = document.querySelector("#passage");
    if (pane) pane.scrollTop=state.session.scroll[currentQuestion(state.session).group] || 0;
    const navigator = main.querySelector(".navigator");
    const selectedCell = navigator.querySelector('[aria-current="true"]');
    if (selectedCell && navigator.clientHeight) {
      const offset = selectedCell.getBoundingClientRect().bottom - navigator.getBoundingClientRect().bottom;
      if (offset > -16) navigator.scrollTop += offset + 16;
    }
    tick();
  }
  document.title = (main.querySelector("h1")?.textContent || "Reading") + " · TOEIC Practice";
  if (focus) { window.scrollTo(0,0); main.focus({preventScroll:true}); }
}
function tick() {
  const session=state.session;
  const clock=document.querySelector("#clock");
  if (!session || !clock || session.status!=="working") return;
  const left=remaining(session);
  clock.textContent=asClock(left ?? elapsed(session));
  clock.classList.toggle("low",left !== null && left<=300000);
  if (left===0) commit();
}
window.addEventListener("hashchange",()=>{
  if (overlay.open && !busy) overlay.close();
  const [page,id]=route();
  if (page==="review" && outcome!==id) {
    outcome=id;
    reviewFilter={status:"all",part:"all"};
    reviewQuestion=null;
  }
  render(true);
});
document.addEventListener("input",event=>{
  if (event.target.id==="search") {
    settings.query=event.target.value;
    document.querySelector("#library-list").innerHTML=libraryList();
  }
  if (event.target.name==="minutes") config.time=event.target.value;
});
document.addEventListener("change",event=>{
  const t=event.target;
  if (t.name==="answer") changeAnswer(Number(t.value));
  if (t.dataset.filter) { settings[t.dataset.filter]=t.value; document.querySelector("#library-list").innerHTML=libraryList(); }
  if (t.closest("#config-form") && ["mode","part","timed"].includes(t.name)) {
    if (t.name==="mode") config.mode=t.value;
    if (t.name==="part") config.parts=[...document.querySelectorAll('input[name="part"]:checked')].map(input=>Number(input.value));
    if (t.name==="timed") config.timed=t.value==="yes";
    config.error="";
    render(false);
    document.querySelector(`input[name="${t.name}"][value="${t.value}"]`)?.focus();
  }
  if (t.dataset.review) {
    const key=t.dataset.review;
    if (key==="question") go(`review/${route()[1]}/${t.value}`);
    else { reviewFilter[key]=t.value; render(false); document.querySelector(`[data-review="${key}"]`)?.focus(); }
  }
  if (t.id==="analytics-mode") { analyticsMode=t.value; render(false); document.querySelector("#analytics-mode")?.focus(); }
  if (t.id==="goal-score" && (t.value==="" || t.validity.valid)) { state.goal=t.value; save(); announce("Đã lưu mục tiêu Reading."); }
});
document.addEventListener("submit",event=>{
  if (event.target.id==="config-form") {
    event.preventDefault();
    const test=getTest(route()[1]);
    const questions = config.mode==="full" ? test.questions : config.mode==="mini" ?
      test.questions.filter(q=>test.mini.ids.includes(q.id)) : test.questions.filter(q=>config.parts.includes(q.part));
    if (!questions.length) { config.error="Hãy chọn ít nhất một Part có câu mẫu."; render(false); return; }
    const minutes=config.mode==="full"?test.minutes:config.mode==="mini"?test.mini.minutes:config.timed?Number(config.time):null;
    if (state.session?.status==="working") {
      showDialog("Bắt đầu một phiên mới?",`<p>Phiên DEMO đang làm trên trình duyệt sẽ được thay thế.</p>
      <div class="actions">${action("dialog-close","Quay lại")}${action("start-new","Bắt đầu phiên mới","primary")}</div>`);
      pendingStart=()=>begin(test,config.mode,questions,minutes);
    } else begin(test,config.mode,questions,minutes);
  }
});
let pendingStart;
document.addEventListener("click",event=>{
  const jump=event.target.closest("[data-jump]");
  if (jump) {
    event.preventDefault();
    const target=document.getElementById(jump.dataset.jump);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"start"});
    return;
  }
  const button=event.target.closest("[data-action]");
  if (!button || button.disabled) return;
  const {action:key,id,value,question}=button.dataset;
  const session=state.session;
  if (key==="library-state") {
    libraryState=value; document.querySelector("#library-list").innerHTML=libraryList();
    if(value==="loading") setTimeout(()=>{ if(libraryState==="loading"){libraryState="ready"; const slot=document.querySelector("#library-list");if(slot)slot.innerHTML=libraryList();} },650);
  }
  if (key==="collection") { settings.collection=id; render(false); document.querySelector("#search")?.focus(); }
  if (key==="clear-search") { settings={query:"",level:"",sort:"title",collection:"",status:""}; render(false); document.querySelector("#search")?.focus(); }
  if (key==="start-new") { overlay.close(); pendingStart?.(); pendingStart=null; }
  if (key==="dialog-close") overlay.close();
  if (key==="question") moveQuestion(Number(id));
  if (key==="previous" || key==="next") {
    const next=session?.ids[session.ids.indexOf(session.current)+(key==="next"?1:-1)];
    if(next!==undefined) moveQuestion(next);
  }
  if (key==="clear") changeAnswer(null);
  if (key==="flag" && session?.status==="working") {
    session.flags[session.current]=!session.flags[session.current]; save(); patchAnswers();
    announce(session.flags[session.current]?"Đã đánh dấu câu.":"Đã bỏ đánh dấu.");
  }
  if (key==="navigator") showDialog("Điều hướng câu hỏi",palette(session).replace('class="card navigator"','class="navigator"'));
  if (key==="exit") { save(); go("detail/"+session.test.id); }
  if (key==="submit-dialog") submitDialog();
  if (key==="commit") commit();
  if (key==="retry") {
    const a=getAttempt(id);
    const wrong=a.test.questions.filter(q=>a.ids.includes(q.id)&&questionOutcome(a,q)==="wrong");
    if(wrong.length) {
      if (state.session?.status==="working") {
        pendingStart=()=>begin(a.test,"retry",wrong,null);
        showDialog("Bắt đầu phiên luyện lại?", `<p>Phiên đang làm sẽ được thay thế. Kết quả đã nộp vẫn được giữ.</p><div class="actions">${action("dialog-close","Quay lại")}${action("start-new","Bắt đầu phiên mới","primary")}</div>`);
      } else begin(a.test,"retry",wrong,null);
    }
  }
  if (key==="save-question" || key==="save-word") {
    const a=getAttempt(id);
    const keyValue=a.test.id+"/"+a.test.version+"/"+question;
    const list=key==="save-word"?state.words:state.saved;
    if (!list.some(item=>item.key===keyValue)) list.push({key:keyValue,attempt:id,id:Number(question)});
    save(); announce("Đã lưu trong sổ DEMO.");
  }
  if (key==="report") showDialog("Báo lỗi nội dung",`<label class="field">Mô tả<textarea id="report-note"></textarea></label>
  <div class="actions section">${action("dialog-close","Hủy")}${action("send-report","Gửi báo lỗi","primary",`data-id="${id}" data-question="${question}"`)}</div>`);
  if (key==="send-report") {
    const note=document.querySelector("#report-note");
    if (!note.value.trim()) { note.focus(); announce("Nhập mô tả lỗi trước khi gửi."); return; }
    state.reports.push({id,question,note:note.value.trim()}); save(); overlay.close(); announce("Đã lưu báo lỗi DEMO.");
  }
});
document.addEventListener("keydown",event=>{
  if (route()[0]!=="exam" || overlay.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      ["INPUT","SELECT","TEXTAREA","BUTTON","A","SUMMARY"].includes(event.target.tagName)) return;
  const session=state.session;
  if (!session || session.status!=="working") return;
  if (/^[abcd]$/i.test(event.key)) { event.preventDefault(); changeAnswer(letters.indexOf(event.key.toUpperCase())); }
  if (/^f$/i.test(event.key)) { event.preventDefault(); document.querySelector("#flag-button").click(); }
  if (["ArrowLeft","ArrowRight"].includes(event.key)) {
    event.preventDefault();
    const id=session.ids[session.ids.indexOf(session.current)+(event.key==="ArrowRight"?1:-1)];
    if(id!==undefined) moveQuestion(id);
  }
});
overlay.addEventListener("cancel",event=>{ if(busy) event.preventDefault(); });
window.addEventListener("DOMContentLoaded",()=>{
  render(false);
  setInterval(tick,250);
});
