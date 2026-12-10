"use strict";

let importState = { step: 1, format: "JSON", pkg: null, name: "", error: "" };
let issueResult = null;
let adminPart = 5;
let adminPassageCount = 1;

const draftFor = id => state.drafts.find(d => d.id === id);
const activeVersion = draft => state.published.find(t=>t.id===draft.id);
function adminNavigation(page) {
  return `<nav aria-label="Quản trị" class="admin-nav">${[["admin","Tổng quan"],["admin/editor","Test Editor"],["admin/import","Import Center"],["admin/validate","Validation Center"]].map(([url,name]) =>
    `<a href="#${url}" class="btn" ${page===url.split("/")[1]?'aria-current="page"':""}>${name}</a>`).join("")}</nav>`;
}
function adminFrame(title, sub, path, body) {
  return `<div class="wrap page">${crumbs(['<a href="#home">Trang chủ</a>','Quản trị DEMO'])}
    ${pageHead(title,sub)}${adminNavigation(path)}${body}</div>`;
}
function adminDashboard() {
  const published = testList();
  const choices = [["Bộ đề",collectionList().length],["Đề đã xuất bản",published.length],["Câu hỏi đang hiển thị",published.reduce((n,t)=>n+t.questions.length,0)],
    ["Bản nháp",state.drafts.filter(d=>d.status==="Draft").length],["Sẵn sàng",state.drafts.filter(d=>d.status==="Ready").length],["Có lỗi",state.drafts.filter(d=>d.errors>0).length]];
  return adminFrame("Quản trị Reading","Soạn nội dung mẫu, kiểm tra và xuất bản trên trình duyệt này.",undefined,
    `<div class="grid-3">${choices.map(([name,count])=>`<div class="card"><div class="stat-number">${count}</div><small>${name}</small></div>`).join("")}</div>
    <section class="section card"><div class="split-label"><h2>Đề và bản nháp</h2><div class="actions">${link("admin/editor","Tạo đề Reading","primary")}${link("admin/import","Nhập đề DEMO")}</div></div>
    <div class="table-wrap"><table><thead><tr><th scope="col">Đề</th><th scope="col">Trạng thái</th><th scope="col">Phiên bản</th><th scope="col">Hành động</th></tr></thead><tbody>
    ${published.map(t=>`<tr><td>${escapeText(t.title)}</td><td>${chip("Published","success")}</td><td>v${t.version}</td><td>${link("detail/"+t.id,"Xem đề")}</td></tr>`).join("")}
    ${state.drafts.map(d=>`<tr><td>${escapeText(d.title)}</td><td>${chip(d.status,d.status==="Ready"?"success":"warning")}</td><td>v${d.version}</td><td>${link("admin/editor/"+d.id,"Sửa bản nháp")}</td></tr>`).join("")}
    </tbody></table></div></section>
    <section class="section card"><h2>Cập nhật gần đây</h2>${state.published.length ? `<p>Xuất bản mô phỏng gần nhất: <strong>${escapeText(state.published.at(-1).title)}</strong> · ${dateLabel(state.published.at(-1).publishedAt)}</p>` : "<p>Chưa có lần xuất bản từ Admin trên thiết bị này.</p>"}
    <h3>Báo lỗi DEMO</h3>${state.reports.length ? `<ul class="list">${state.reports.map(r=>`<li>Câu ${escapeText(r.question)} · ${escapeText(r.note)}</li>`).join("")}</ul>` : "<p>Chưa có báo lỗi.</p>"}</section>`);
}
function adminQuestionForm() {
  const bounds=partInfo(adminPart);
  return `<form id="admin-question" class="config-form">
  <div class="grid-2"><label class="field">Part<select id="editor-part" name="part">${DEMO.parts.map(p=>`<option value="${p.id}" ${p.id===adminPart?"selected":""}>Part ${p.id} · ${p.title}</option>`).join("")}</select></label>
  <label class="field">Số câu<input type="number" name="ordinal" min="${bounds.first}" max="${bounds.first+bounds.count-1}" required></label></div>
  ${adminPart===5?"":`<label class="field">Mã nhóm<input name="group" placeholder="Ví dụ: nhom-1" pattern="[a-zA-Z0-9](?:[a-zA-Z0-9_]|-)*" required></label>
  <small>Dùng cùng mã nhóm cho các câu cùng ngữ cảnh. Chỉ cần nhập văn bản ở câu đầu tiên của nhóm.</small>
  ${adminPart===7?`<label class="field">Số văn bản<select id="passage-count">${[1,2,3].map(n=>`<option ${n===adminPassageCount?"selected":""}>${n}</option>`).join("")}</select></label>`:""}
  ${Array.from({length:adminPart===6?1:adminPassageCount},(_,i)=>`<div class="grid-2">
  <label class="field">Tiêu đề văn bản ${i+1}<input name="title-${i}"></label>
  <label class="field">Nội dung văn bản ${i+1}<textarea name="passage-${i}" placeholder="${adminPart===6?"Dùng [[số câu]] ở các chỗ trống":"Tách đoạn bằng dòng trống"}"></textarea></label></div>`).join("")}
  ${adminPart===7?`<label class="field">Bảng trong văn bản đầu (tùy chọn)<textarea name="table" placeholder="Mỗi dòng một hàng, phân cách ô bằng dấu |. Dòng đầu là tiêu đề."></textarea></label>
  <div class="grid-2"><label class="field">Số văn bản chứa dẫn chứng<input name="evidence-doc" type="number" min="1" max="3"></label>
  <label class="field">Số đoạn dẫn chứng<input name="evidence-row" type="number" min="1"></label></div>`:""}`}
  <label class="field">Nội dung câu hỏi<textarea name="prompt" required></textarea></label>
  <div class="grid-2">${letters.map((letter,i)=>`<label class="field">Phương án ${letter}<input name="option-${i}" required></label>`).join("")}</div>
  <div class="grid-2"><label class="field">Đáp án đúng<select name="key">${letters.map((l,i)=>`<option value="${i}">${l}</option>`).join("")}</select></label>
  <label class="field">Từ vựng (tùy chọn)<input name="word"></label></div>
  <div class="grid-2"><label class="field">Lời giải<textarea name="explanation"></textarea></label><label class="field">Bản dịch<textarea name="translation"></textarea></label></div>
  <button type="submit" class="btn primary">Lưu câu vào bản nháp</button></form>`;
}
function adminEditor(draft) {
  if (!draft) return adminFrame("Test Editor","Tạo đề Reading thử nghiệm.","editor",`<form id="admin-create" class="card config-form">
  <label class="field">Tên bộ đề<input name="collection" required value="Reading Studio"></label>
  <label class="field">Tên đề Reading<input name="title" required maxlength="100"></label>
  <label class="field">Mô tả<textarea name="description"></textarea></label>
  <button class="btn primary" type="submit">Tạo bản nháp</button></form>`);
  return adminFrame("Test Editor",escapeText(draft.title) + " · v" + draft.version,"editor",
    `<div class="side-layout"><section class="card"><h2>Question / Passage Editor</h2>${adminQuestionForm()}</section>
    <aside class="card"><div class="split-label"><h2>Bản nháp v${draft.version}</h2>${chip(draft.status,"neutral")}</div>
      <p>${draft.questions.length} câu DEMO · ${Object.keys(draft.groups).length} nhóm văn bản.</p>
      ${draft.questions.length?`<ul class="list">${draft.questions.map(q=>`<li>Câu ${q.id} · Part ${q.part}</li>`).join("")}</ul>`:"<p>Chưa có câu. Thêm câu và văn bản ở trình soạn.</p>"}
      <div class="actions">${link("admin/validate/"+draft.id,"Kiểm tra dữ liệu","primary")}${link("admin/preview/"+draft.id,"Xem trước")}</div>
    </aside></div>`);
}
function adminImport() {
  const staged=importState.pkg;
  const validation=staged ? validate(staged) : null;
  const steps=["Tệp dữ liệu","Ánh xạ & ảnh","Kiểm tra","Xem trước"];
  let stage="";
  if (importState.step===1) stage=`<label class="field">Định dạng<select id="import-format"><option ${importState.format==="JSON"?"selected":""}>JSON</option><option ${importState.format==="Excel"?"selected":""}>Excel</option></select></label>
    <label class="field">Chọn tệp<input id="import-file" type="file" accept="${importState.format==="JSON"?".json":".xlsx,.xls"}"></label>
    <p class="muted">JSON đọc tệp mẫu cục bộ; Excel mô phỏng dữ liệu hàng và bước ánh xạ.</p><div class="actions">
    ${action("import-example","Dùng gói mẫu","",'data-value="valid"')}${action("import-example","Dùng gói có lỗi","",'data-value="invalid"')}
    ${action("import-next","Đi tới ánh xạ →","primary",staged?"":"disabled")}</div>`;
  if (importState.step===2) stage=`<h2>Ánh xạ dữ liệu và tài nguyên</h2><p>${escapeText(importState.name)}</p>
    <div class="table-wrap"><table><thead><tr><th scope="col">Nguồn</th><th scope="col">Trường Reading</th></tr></thead>
    <tbody><tr><td>questions</td><td>Câu hỏi, Part, vị trí</td></tr><tr><td>options / key</td><td>Bốn phương án và chỉ số đáp án 0–3</td></tr>
    <tr><td>groups / passages</td><td>Nhóm và văn bản theo thứ tự</td></tr><tr><td>requiredImage / media</td><td>Tham chiếu ảnh trong manifest DEMO</td></tr></tbody></table></div>
    <label class="choice"><input id="mapping-confirm" type="checkbox" checked>Áp dụng ánh xạ mặc định của gói DEMO</label>
    <div class="actions">${action("import-back","Quay lại")}${action("import-next","Kiểm tra dữ liệu →","primary")}</div>`;
  if (importState.step===3) stage=`<h2>Kết quả kiểm tra</h2>${issuesView(validation)}
    <div class="actions">${action("import-back","Quay lại")}${action("import-next","Xem trước →","primary",validation.errors.length?"disabled":"")}</div>`;
  if (importState.step===4) stage=`<h2>Xem trước gói đề</h2>${previewContent(staged)}
    <div class="actions">${action("import-back","Quay lại")}${action("import-save","Lưu bản nháp","primary")}</div>`;
  return adminFrame("Import Center","Mô phỏng Excel hoặc đọc JSON DEMO, kiểm tra rồi lưu bản nháp.","import",
    `<section class="card config-form"><ol class="stepper" aria-label="Tiến trình nhập">
    ${steps.map((s,i)=>`<li ${i+1===importState.step?'aria-current="step"':""}>${i+1}. ${s}</li>`).join("")}</ol>
    ${importState.error?`<p class="notice error" role="alert">${escapeText(importState.error)}</p>`:""}
    ${importState.step===1 && staged?`<p class="notice success">Đã nạp ${escapeText(importState.name)}.</p>`:""}${stage}</section>`);
}
function markChanged(draft) {
  draft.revision=(draft.revision || 0)+1;
  draft.status="Draft";
  draft.errors=0;
  delete draft.validatedRevision;
  issueResult=null;
}
function validate(pkg) {
  const errors=[], warnings=[];
  if (!pkg || typeof pkg!=="object") return {errors:["Gói dữ liệu cần là một đối tượng JSON."],warnings};
  if (typeof pkg.title!=="string" || !pkg.title.trim()) errors.push("Metadata · title: Thiếu tên đề.");
  if (!Array.isArray(pkg.questions) || pkg.questions.length===0) errors.push("questions: Thiếu câu hỏi.");
  const ids = new Set();
  const groups = pkg.groups && typeof pkg.groups==="object" && !Array.isArray(pkg.groups) ? pkg.groups : {};
  const questions = Array.isArray(pkg.questions) ? pkg.questions : [];
  for (const [index,q] of questions.entries()) {
    const at=`Câu ở dòng ${index+1}`;
    if (!q || typeof q!=="object") { errors.push(`${at}: Câu hỏi không hợp lệ.`); continue; }
    const part = partInfo(q.part);
    if (!part || !Number.isInteger(q.id) || q.id<part.first || q.id>=part.first+part.count) errors.push(`${at} · part/id: Vị trí không hợp lệ cho Part 5–7.`);
    if (ids.has(q.id)) errors.push(`${at} · id: ID bị trùng, cần xác minh.`);
    ids.add(q.id);
    if (typeof q.prompt!=="string" || !q.prompt.trim()) errors.push(`${at} · prompt: Thiếu câu hỏi.`);
    if (!Array.isArray(q.options) || q.options.length!==4 || q.options.some(o=>typeof o!=="string" || !o.trim()))
      errors.push(`${at} · options: Cần bốn phương án hợp lệ.`);
    if (!Number.isInteger(q.key) || q.key<0 || q.key>3) errors.push(`${at} · key: Thiếu hoặc sai đáp án.`);
    if (q.part===5 && q.group) errors.push(`${at} · group: Part 5 dùng câu độc lập.`);
    if ([6,7].includes(q.part)) {
      if (!q.group) errors.push(`${at} · group: Thiếu nhóm văn bản.`);
      else if (!Object.hasOwn(groups,q.group) || groups[q.group]?.part!==q.part) errors.push(`${at} · group: Sai tham chiếu nhóm.`);
    }
    if (q.requiredImage && !Array.isArray(pkg.media)) errors.push(`${at} · media: Thiếu manifest ảnh bắt buộc.`);
    else if (q.requiredImage && !pkg.media.includes(q.requiredImage)) errors.push(`${at} · media: Thiếu tham chiếu ảnh bắt buộc.`);
    if (typeof q.translation!=="string" || !q.translation.trim()) warnings.push(`${at} · translation: Chưa có bản dịch.`);
    if (typeof q.explanation!=="string" || !q.explanation.trim()) warnings.push(`${at} · explanation: Chưa có lời giải.`);
  }
  for (const [name,g] of Object.entries(groups)) {
    if (!g || ![6,7].includes(g.part) || !Array.isArray(g.passages) || !g.passages.length || (g.part===6 && g.passages.length!==1) || g.passages.length>3) {
      errors.push(`Nhóm ${name} · passages: Part 6 cần 1 văn bản, Part 7 cần 1–3 văn bản.`);
      continue;
    }
    if (g.passages.some(p=>!p || typeof p.title!=="string" || !p.title.trim() || !Array.isArray(p.blocks) || !p.blocks.length || p.blocks.some(b=>typeof b!=="string" || !b.trim()) ||
      (p.table && (!Array.isArray(p.table.headers)||!Array.isArray(p.table.rows)||p.table.rows.some(row=>!Array.isArray(row)||row.length!==p.table.headers.length))))) errors.push(`Nhóm ${name}: Thiếu văn bản hoặc cấu trúc bảng sai.`);
    const groupQuestions=questions.filter(q=>q?.group===name);
    if (g.part===6 && groupQuestions.length!==4) errors.push(`Nhóm ${name}: Part 6 cần nhóm đủ bốn câu.`);
    if (g.part===6 && groupQuestions.some(q=>!(Array.isArray(g.passages[0]?.blocks) && g.passages[0].blocks.some(b=>typeof b==="string"&&b.includes("[["+q.id+"]]"))))) errors.push(`Nhóm ${name}: Có câu thiếu vị trí chỗ trống tương ứng.`);
  }
  if (pkg.full || pkg.mini) warnings.push("Gói nhập mô phỏng sẽ xuất bản dưới dạng tập câu mẫu, không cấp cấu hình Full hoặc Mini.");
  return {errors,warnings};
}
function issuesView(result) {
  return `<div class="grid-2"><section class="notice ${result.errors.length?"error":"success"}"><h3>${result.errors.length} lỗi chặn</h3>
    ${result.errors.length?`<ul class="list">${result.errors.map(e=>`<li>${escapeText(e)}</li>`).join("")}</ul>`:"<p>Có thể lưu bản nháp hoặc xem trước để xuất bản.</p>"}</section>
    <section class="notice warning"><h3>${result.warnings.length} cảnh báo</h3>
    ${result.warnings.length?`<ul class="list">${result.warnings.map(e=>`<li>${escapeText(e)}</li>`).join("")}</ul>`:"<p>Các trường tùy chọn đã có dữ liệu.</p>"}</section></div>`;
}
function previewContent(data) {
  return `<h2>${escapeText(data.title)}</h2><p>DEMO · ${data.questions.length} câu · ${Object.keys(data.groups||{}).length} nhóm</p>
    ${data.questions.length ? `<ul class="list">${data.questions.map(q=>`<li>Part ${q.part} · Câu ${q.id} · <span lang="en">${escapeText(q.prompt)}</span></li>`).join("")}</ul>` : "<p>Chưa có câu để xem trước.</p>"}`;
}
function validationPage(draft) {
  return adminFrame("Validation Center","Phân biệt lỗi cần sửa trước khi xuất bản và dữ liệu bổ sung còn thiếu.","validate",
    draft ? `<section class="card config-form"><div class="split-label"><h2>${escapeText(draft.title)}</h2>${chip(draft.status)}</div>
    <div class="actions">${action("validate-draft","Chạy kiểm tra","primary",`data-id="${draft.id}"`)}${link("admin/editor/"+draft.id,"Về trình soạn")}
    ${link("admin/preview/"+draft.id,"Xem trước")}</div>
    ${issueResult?.id===draft.id?issuesView(issueResult):"<p>Chọn Chạy kiểm tra để xem lỗi.</p>"}</section>`
    : `<section class="card"><h2>Chọn bản nháp</h2><div class="actions">${state.drafts.map(d=>link("admin/validate/"+d.id,escapeText(d.title))).join("")||link("admin/editor","Tạo bản nháp","primary")}</div></section>`);
}
function adminPage(view,id) {
  const draft=draftFor(id);
  if (view==="editor") return adminEditor(draft);
  if (view==="import") return adminImport();
  if (view==="validate") return validationPage(draft);
  if (view==="preview") {
    const ready=draft?.status==="Ready"&&draft.validatedRevision===draft.revision;
    return adminFrame("Xem trước và xuất bản","Xuất bản DEMO chỉ thay đổi kho đề trong trình duyệt hiện tại.","validate",
      !draft?missing("Không tìm thấy bản nháp","Quay lại trình soạn.",link("admin/editor","Mở Editor")):
      `<section class="card">${previewContent(draft)}
      ${!ready?'<p class="notice warning">Cần chạy Validation và đạt trạng thái Ready trước khi xuất bản.</p>':""}
      <div class="actions">${link("admin/validate/"+draft.id,"Mở Validation Center")}
      ${action("publish-demo","Xuất bản mô phỏng","primary",`data-id="${draft.id}" ${ready?"":"disabled"}`)}</div></section>`);
  }
  return adminDashboard();
}
function makeDraft(pkg) {
  const draft = {
    id: "published-" + identifier(), title: pkg.title.trim(), collection: pkg.collection || "studio", description: String(pkg.description || ""),
    difficulty: typeof pkg.difficulty==="string" ? pkg.difficulty : "Cơ bản", minutes: 15, version: 1, revision: 1, status: "Draft", errors: 0,
    questions: structuredClone(pkg.questions || []), groups: structuredClone(pkg.groups || {}), media: structuredClone(pkg.media || [])
  };
  state.drafts.push(draft);
  save();
  return draft;
}
function readManualQuestion(form,draft) {
  const data=new FormData(form);
  const str=key=>String(data.get(key) || "").trim();
  const q = { id:Number(str("ordinal")), part:Number(str("part")), prompt:str("prompt"),
    options:letters.map((_,i)=>str("option-"+i)), key:Number(str("key")), explanation:str("explanation"), translation:str("translation") };
  if (q.part!==5) {
    q.group=str("group");
    const passages=[];
    for (let i=0;i<(q.part===6?1:adminPassageCount);i++) {
      const title=str("title-"+i), body=str("passage-"+i);
      if(title || body) passages.push({kind:"Văn bản "+(i+1),title,blocks:body.split(/\n\s*\n/).map(b=>b.trim()).filter(Boolean)});
    }
    if (passages.length) {
      if (str("table")) {
        const lines=str("table").split(/\r?\n/).map(l=>l.split("|").map(c=>c.trim()));
        passages[0].table={headers:lines[0],rows:lines.slice(1)};
      }
      Object.defineProperty(draft.groups,q.group,{value:{part:q.part,passages},enumerable:true,writable:true,configurable:true});
    }
    if(str("evidence-doc")&&str("evidence-row")) q.evidence=[Number(str("evidence-doc"))-1,Number(str("evidence-row"))-1];
  }
  if (str("word")) q.vocabulary={word:str("word"),meaning:"Chưa có nghĩa DEMO."};
  const index=draft.questions.findIndex(item=>item.id===q.id);
  if(index<0) draft.questions.push(q);
  else draft.questions[index]=q;
  draft.questions.sort((a,b)=>a.id-b.id);
  markChanged(draft); save();
}
document.addEventListener("submit",event=>{
  if (event.target.id==="admin-create") {
    event.preventDefault();
    const values=new FormData(event.target);
    const title=String(values.get("title")).trim();
    const collection=String(values.get("collection")).trim();
    if(!title||!collection) { announce("Nhập tên bộ đề và đề Reading."); return; }
    const draft=makeDraft({title,collection,description:values.get("description")});
    adminPart=5; adminPassageCount=1;
    go("admin/editor/"+draft.id);
  }
  if (event.target.id==="admin-question") {
    event.preventDefault();
    const draft=draftFor(route()[2]);
    if(!draft) return;
    readManualQuestion(event.target,draft);
    render(false);
    document.querySelector("#admin-question input[name='ordinal']")?.focus();
    announce("Đã ghi câu vào bản nháp DEMO.");
  }
});
document.addEventListener("change",async event=>{
  const t=event.target;
  if(t.id==="editor-part" || t.id==="passage-count") {
    if(t.id==="editor-part") adminPart=Number(t.value);
    else adminPassageCount=Number(t.value);
    render(false); document.getElementById(t.id)?.focus();
  }
  if(t.id==="import-format") {
    importState={step:1,format:t.value,pkg:null,name:"",error:""};
    render(false); document.querySelector("#import-format")?.focus();
  }
  if(t.id==="import-file" && t.files.length) {
    const file=t.files[0];
    importState.name=file.name;
    importState.error="";
    importState.pkg=null;
    try {
      if(file.size>2000000) throw new Error("Gói DEMO vượt giới hạn 2 MB.");
      if(importState.format==="JSON") importState.pkg=JSON.parse(await file.text());
      else importState.pkg=structuredClone(DEMO.importSample);
      if(!importState.pkg || typeof importState.pkg!=="object" || Array.isArray(importState.pkg)) throw new Error("Gói cần là một đối tượng.");
    } catch {
      importState.pkg=null;
      importState.error="Không đọc được gói. Kiểm tra định dạng hoặc tải gói DEMO dưới 2 MB.";
    }
    render(false);
  }
});
document.addEventListener("click",event=>{
  const button=event.target.closest("[data-action]");
  if(!button || button.disabled) return;
  const {action:key,id,value}=button.dataset;
  if(key==="import-example") {
    const pkg=structuredClone(DEMO.importSample);
    if(value==="invalid") { pkg.questions[0].key=null; pkg.questions[1].requiredImage="missing"; }
    importState.pkg=pkg;
    importState.name=`Gói mẫu ${importState.format} ${value==="invalid"?"có lỗi":"hợp lệ"}`;
    importState.error="";
    render(false);
    announce("Đã nạp gói mẫu.");
  }
  if(key==="import-next" || key==="import-back") {
    if(key==="import-next" && importState.step===2 && !document.querySelector("#mapping-confirm").checked) {
      importState.error="Hãy xác nhận ánh xạ trước khi kiểm tra."; render(false); return;
    }
    importState.error="";
    importState.step+=key==="import-next"?1:-1;
    render(false); main.focus();
  }
  if(key==="import-save") {
    if(validate(importState.pkg).errors.length) return;
    const draft=makeDraft(importState.pkg);
    importState={step:1,format:"JSON",pkg:null,name:"",error:""};
    go("admin/validate/"+draft.id);
    announce("Đã lưu bản nháp. Chạy Validation trước khi xuất bản.");
  }
  if(key==="validate-draft") {
    const draft=draftFor(id);
    if(!draft) return;
    issueResult={id,...validate(draft)};
    draft.errors=issueResult.errors.length;
    draft.status=draft.errors?"Draft":"Ready";
    draft.validatedRevision=draft.errors?null:draft.revision;
    save(); render(false); main.focus();
  }
  if(key==="publish-demo") {
    const draft=draftFor(id);
    if(!draft || activeVersion(draft) || draft.status!=="Ready" || draft.validatedRevision!==draft.revision || validate(draft).errors.length) return;
    const published={...structuredClone(draft),questions:[...structuredClone(draft.questions)].sort((a,b)=>a.id-b.id),status:"Published",publishedAt:Date.now(),full:false,mini:null};
    state.published.push(published);
    state.drafts=state.drafts.filter(d=>d.id!==id);
    save(); announce("Đã xuất bản mô phỏng vào kho đề.");
    go("detail/"+id);
  }
});
