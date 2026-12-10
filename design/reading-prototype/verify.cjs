"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const defaultPlaywright = process.env.APPDATA ?
  path.join(process.env.APPDATA,"npm","node_modules","playwright") : "playwright";
const { chromium } = require(process.env.PLAYWRIGHT_PATH || defaultPlaywright);

const index = pathToFileURL(path.join(__dirname,"index.html")).href;
const captures = path.join(__dirname,"..","reading-screenshots");
const states = [];
const verification = [];
let browser;
const contrast = [];
const pairs = [
  ["text","surface"],["muted","surface"],["text","paper"],["primary","surface"],
  ["secondary","surface"],["on-accent","accent"],["success","success-soft"],["warning","warning-soft"],
  ["error","error-soft"],["primary-strong","selected-soft"],["disabled","disabled-soft"]
];
function luminance(hex) {
  const rgb = hex.length===4 ? [...hex.slice(1)].map(c=>c+c).join("") : hex.slice(1);
  const values = rgb.match(/../g).map(channel=>parseInt(channel,16)/255)
    .map(value=>value<=0.04045 ? value/12.92 : ((value+0.055)/1.055)**2.4);
  return values[0]*0.2126+values[1]*0.7152+values[2]*0.0722;
}
async function checkContrast(page) {
  const tokens = await page.evaluate(keys=>{
    const style=getComputedStyle(document.documentElement);
    return Object.fromEntries(keys.map(key=>[key,style.getPropertyValue("--"+key).trim()]));
  },[...new Set(pairs.flat())]);
  for (const [foreground,background] of pairs) {
    const values=[luminance(tokens[foreground]),luminance(tokens[background])];
    const ratio=(Math.max(...values)+0.05)/(Math.min(...values)+0.05);
    assert.ok(ratio>=4.5, foreground+" / "+background+": "+ratio);
    contrast.push({foreground,background,ratio:Number(ratio.toFixed(2))});
  }
  log("Tương phản: 11 cặp chữ/nền token đạt ≥ 4,5:1");
}

async function shot(page, filename, fullPage = true) {
  await page.screenshot({path:path.join(captures,filename+".png"),fullPage,animations:"disabled"});
}
const open = (page, route = "home") => page.goto(index+"#"+route);
const btn = (page, name) => page.getByRole("button",{name,exact:true});
const a = (page,name) => page.getByRole("link",{name,exact:true});
async function screen(page, name) {
  await page.getByRole("heading",{name,exact:true}).first().waitFor();
}
function log(name) { verification.push(name); console.log("PASS "+name); }
async function noOverflow(page, label) {
  const measure=await page.evaluate(()=>({body:document.documentElement.scrollWidth,width:window.innerWidth}));
  assert.ok(measure.body<=measure.width+1,`${label} overflow: ${measure.body} > ${measure.width}`);
}
async function examQuestion(page, id) {
  await btn(page,new RegExp("^Câu "+id+",")).first().click();
  await page.locator("#question").waitFor();
  assert.equal(await page.locator("#question").getAttribute("aria-label"),"Câu "+id);
}
async function practicePart5(page) {
  await a(page,"Luyện Part 5").click();
  await screen(page,"Cấu hình bài luyện");
  assert.equal(await page.locator('input[name="part"]:checked').count(),1);
  assert.equal(await page.locator('input[name="part"]:checked').inputValue(),"5");
  await btn(page,"Bắt đầu làm bài →").click();
  await page.locator("#question").waitFor();
}
async function confirmation(page) {
  await btn(page,"Nộp bài").click();
  await screen(page,"Nộp bài Reading?");
  await btn(page,"Xác nhận nộp").click();
  await screen(page,"Kết quả Reading");
}
function monitor(page, errors) {
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text());});
}
async function testInteractions(page) {
  await open(page);
  await page.getByRole("heading",{name:/Luyện Reading/}).waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),"Đến nội dung chính");
  await checkContrast(page);
  await shot(page,"01-home-laptop");
  await a(page,"Mở kho đề →").click();
  await screen(page,"Kho đề Reading");
  await shot(page,"02-library-laptop");
  await page.getByRole("searchbox",{name:"Tìm đề"}).fill("không có test");
  await screen(page,"Không có kết quả phù hợp");
  await btn(page,"Xóa bộ lọc").click();
  await page.getByText("Kiểm tra trạng thái kho đề DEMO",{exact:true}).click();
  await btn(page,"Đang tải").click();
  await page.locator(".skeleton").waitFor();
  await screen(page,"Reading Set 01");
  await btn(page,"Kho trống").click();
  await screen(page,"Kho đề đang trống");
  await btn(page,"Lỗi tải").click();
  await page.getByRole("alert").getByText("Không tải được kho đề DEMO.").waitFor();
  await shot(page,"10-library-error");
  await btn(page,"Thử lại").click();
  await a(page,"Xem đề →").click();
  await screen(page,"Reading Set 01");
  await a(page,"Chọn chế độ →").click();
  await page.getByRole("radio",{name:/Full Reading Test/}).check();
  await shot(page,"03-config-full");
  await btn(page,"Bắt đầu làm bài →").click();
  await page.locator("#clock").waitFor();
  assert.equal(await page.locator("main .cell").count(),100);
  assert.equal(await page.locator("main .cell:enabled").count(),12);
  assert.match(await page.locator("#clock").textContent(),/^01:1[45]:/);
  const clock=await page.locator("#clock").textContent();
  await page.waitForTimeout(1150);
  assert.notEqual(await page.locator("#clock").textContent(),clock);
  log("Kho đề/chi tiết, tìm kiếm, loading/empty/error, Full Reading 100 vị trí và đồng hồ 75 phút");
  await btn(page,"Thoát").click();
  await open(page,"home");
  await a(page,"Mở kho đề →").click();
  await a(page,"Xem đề →").click();
  await a(page,"Chọn chế độ →").click();
  await page.getByRole("radio",{name:/Practice/}).check();
  await page.getByRole("checkbox",{name:/Part 6/}).uncheck();
  await page.getByRole("checkbox",{name:/Part 7/}).uncheck();
  await btn(page,"Bắt đầu làm bài →").click();
  await btn(page,"Bắt đầu phiên mới").click();
  await page.locator("#question").focus();
  await page.keyboard.press("a");
  assert.equal(await page.locator('input[name="answer"]:checked').inputValue(),"0");
  await page.keyboard.press("b");
  await page.keyboard.press("f");
  await page.locator("#question").focus();
  await page.keyboard.press("ArrowRight");
  await btn(page,"← Câu trước").click();
  assert.equal(await page.locator('input[name="answer"]:checked').inputValue(),"1");
  await page.reload();
  assert.equal(await page.locator('input[name="answer"]:checked').inputValue(),"1");
  assert.equal(await page.locator("#flag-button").getAttribute("aria-pressed"),"true");
  const current=page.locator('main .cell[aria-current="true"]');
  assert.ok((await current.getAttribute("class")).includes("answered flagged"));
  await shot(page,"04-exam-part5");
  await btn(page,"Nộp bài").click();
  await page.getByText("Kiểm tra lỗi nộp DEMO",{exact:true}).click();
  await page.getByRole("checkbox",{name:"Giả lập lần gửi đầu thất bại"}).check();
  await btn(page,"Xác nhận nộp").click();
  await screen(page,"Gửi bài thất bại");
  await page.getByRole("dialog").getByRole("button",{name:"Thử nộp lại",exact:true}).click();
  await screen(page,"Kết quả Reading");
  await page.getByText("1/2",{exact:false}).first().waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("reading-04r-v1")).attempts.length),1);
  await shot(page,"08-result");
  await a(page,"Chữa đề →").click();
  await screen(page,"Chữa đề Reading");
  await page.getByText("Trạng từ promptly bổ nghĩa cho động từ responded.",{exact:true}).waitFor();
  await btn(page,"Lưu từ").click();
  await btn(page,"Lưu câu hỏi").click();
  await open(page,"vocabulary");
  await screen(page,"promptly");
  await open(page,"history");
  await screen(page,"Reading Set 01");
  log("Practice Part 5, bàn phím, đổi đáp án, cờ, reload, lỗi nộp/retry, 1 đúng/1 trống, chữa và lịch sử");
  await open(page,"configure/reading-01");
  if(!(await page.getByRole("checkbox",{name:/Part 6/}).isChecked())) await page.getByRole("checkbox",{name:/Part 6/}).check();
  if(!(await page.getByRole("checkbox",{name:/Part 7/}).isChecked())) await page.getByRole("checkbox",{name:/Part 7/}).check();
  await page.getByRole("radio",{name:"Không giới hạn"}).check();
  await btn(page,"Bắt đầu làm bài →").click();
  await examQuestion(page,131);
  assert.match(await page.locator("#passage .blank.active").textContent(),/\[131\]/);
  await shot(page,"05-exam-part6-laptop");
  await examQuestion(page,147);
  assert.equal(await page.locator(".document").count(),1);
  await examQuestion(page,149);
  assert.equal(await page.locator(".document").count(),2);
  await examQuestion(page,151);
  assert.equal(await page.locator(".document").count(),3);
  assert.equal(await page.locator("#passage table").count(),1);
  await page.locator("#passage").evaluate(p=>p.scrollTop=170);
  await examQuestion(page,152);
  assert.ok(await page.locator("#passage").evaluate(p=>p.scrollTop)>0);
  await examQuestion(page,151);
  await page.locator('input[name="answer"][value="0"]').check();
  await page.locator("#passage").evaluate(p=>p.scrollTop=0);
  await shot(page,"06-exam-triple-laptop");
  await confirmation(page);
  await a(page,"Chữa đề →").click();
  await page.locator('[data-review="part"]').selectOption("7");
  await page.locator('[data-review="status"]').selectOption("wrong");
  await page.locator("#passage mark").waitFor();
  assert.match(await page.locator("#passage mark").textContent(),/Room 206/);
  await shot(page,"09-review-evidence");
  await open(page,"analytics");
  await screen(page,"Thống kê Reading");
  await page.getByLabel("Chế độ").selectOption("practice");
  await page.getByText("Thống kê Part 5–7",{exact:true}).waitFor();
  log("Part 6 highlight, Part 7 đơn/kép/ba có bảng, giữ cuộn, review sai/dẫn chứng, Analytics theo chế độ");
  await open(page,"configure/reading-01");
  await page.getByRole("radio",{name:/Mini Reading/}).check();
  await btn(page,"Bắt đầu làm bài →").click();
  await page.locator("#clock").waitFor();
  assert.equal(await page.locator("main .cell:enabled").count(),8);
  await page.evaluate(()=>{
    const k="reading-04r-v1", s=JSON.parse(localStorage.getItem(k));
    s.session.deadline=Date.now()-100;
    localStorage.setItem(k,JSON.stringify(s));
  });
  await page.reload();
  await screen(page,"Kết quả Reading");
  assert.match(await page.locator("main").textContent(),/Mini Reading/);
  log("Mini Reading 8 câu, timeout tự nộp khi tải lại");
}
async function testAdmin(page) {
  await open(page,"admin");
  await screen(page,"Quản trị Reading");
  await shot(page,"11-admin-dashboard");
  await a(page,"Tạo đề Reading").click();
  await page.getByLabel("Tên đề Reading").fill("Reading Manual DEMO");
  await btn(page,"Tạo bản nháp").click();
  await screen(page,"Question / Passage Editor");
  await page.getByLabel("Số câu",{exact:true}).fill("101");
  await page.getByLabel("Nội dung câu hỏi").fill("The studio opens _____ eight.");
  for(const [i, letter] of [..."ABCD"].entries()) await page.getByLabel("Phương án "+letter).fill(["at","to","among","around"][i]);
  await btn(page,"Lưu câu vào bản nháp").click();
  await page.getByText("Câu 101 · Part 5",{exact:true}).waitFor();
  await page.locator("#editor-part").selectOption("7");
  await page.locator("#passage-count").selectOption("2");
  await page.getByLabel("Số câu",{exact:true}).fill("147");
  await page.getByLabel("Mã nhóm").fill("read-two");
  await page.getByLabel("Tiêu đề văn bản 1").fill("Workshop note");
  await page.getByLabel("Nội dung văn bản 1").fill("Meet at the south entrance.");
  await page.getByLabel("Tiêu đề văn bản 2").fill("Location update");
  await page.getByLabel("Nội dung văn bản 2").fill("The entrance opens at 8:00 A.M.");
  await page.getByLabel("Nội dung câu hỏi").fill("When does the entrance open?");
  for(const [i, letter] of [..."ABCD"].entries()) await page.getByLabel("Phương án "+letter).fill(["8 A.M.","9 A.M.","10 A.M.","11 A.M."][i]);
  await page.getByLabel("Số văn bản chứa dẫn chứng").fill("2");
  await page.getByLabel("Số đoạn dẫn chứng").fill("1");
  await btn(page,"Lưu câu vào bản nháp").click();
  await page.getByText("Câu 147 · Part 7",{exact:true}).waitFor();
  await shot(page,"12-admin-question-editor");
  await a(page,"Kiểm tra dữ liệu").click();
  await btn(page,"Chạy kiểm tra").click();
  await screen(page,"0 lỗi chặn");
  await a(page,"Xem trước").click();
  await screen(page,"Xem trước và xuất bản");
  await btn(page,"Xuất bản mô phỏng").click();
  await screen(page,"Reading Manual DEMO");
  await open(page,"library");
  await screen(page,"Reading Manual DEMO");
  log("Admin tạo đề, nhập câu/key và nhóm hai passage, validation, preview, publish và hiển thị trong kho");
  await open(page,"admin/import");
  await btn(page,"Dùng gói có lỗi").click();
  await btn(page,"Đi tới ánh xạ →").click();
  await btn(page,"Kiểm tra dữ liệu →").click();
  await screen(page,"2 lỗi chặn");
  assert.ok(await btn(page,"Xem trước →").isDisabled());
  await shot(page,"13-import-blocked");
  await btn(page,"Quay lại").click();
  await btn(page,"Quay lại").click();
  await page.getByLabel("Định dạng").selectOption("Excel");
  await btn(page,"Dùng gói mẫu").click();
  await btn(page,"Đi tới ánh xạ →").click();
  await btn(page,"Kiểm tra dữ liệu →").click();
  await screen(page,"0 lỗi chặn");
  await btn(page,"Xem trước →").click();
  await shot(page,"14-import-preview");
  await btn(page,"Lưu bản nháp").click();
  await screen(page,"Validation Center");
  await btn(page,"Chạy kiểm tra").click();
  await a(page,"Xem trước").click();
  await btn(page,"Xuất bản mô phỏng").click();
  await screen(page,"Reading Set · Import DEMO");
  await open(page,"admin/import");
  const example=await page.evaluate(()=>JSON.stringify(DEMO.importSample));
  await page.locator("#import-file").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(example)});
  await page.getByText("Đã nạp fixture.json.",{exact:true}).waitFor();
  log("Import lỗi chặn preview; Excel mô phỏng, lưu Draft/publish; đọc tệp JSON thật");
}
async function responsive(errors) {
  for (const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844],[360,800]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
    monitor(page,errors);
    await open(page,"home");
    await noOverflow(page,`home ${width}`);
    await open(page,"library");
    await noOverflow(page,`library ${width}`);
    await open(page,"admin/editor");
    await noOverflow(page,`admin ${width}`);
    await open(page,"configure/reading-01");
    await page.getByRole("radio",{name:/Full Reading Test/}).check();
    await btn(page,"Bắt đầu làm bài →").click();
    await page.locator("#question").waitFor();
    const useNavSummary=width<=850;
    if(useNavSummary) await btn(page,"Bảng câu").click();
    const locator=useNavSummary?page.locator("#overlay"):page.locator("main");
    await locator.getByRole("button",{name:/^Câu 131,/}).click();
    assert.equal(await page.locator(".document").count(),1);
    await noOverflow(page,`Part 6 ${width}`);
    if(useNavSummary) await btn(page,"Bảng câu").click();
    await locator.getByRole("button",{name:/^Câu 151,/}).click();
    assert.equal(await page.locator(".document").count(),3);
    assert.equal(await page.locator("#passage table").count(),1);
    await noOverflow(page,`Part 7 ${width}`);
    const position=await page.evaluate(()=>{
      const p=document.querySelector("#passage").getBoundingClientRect(), q=document.querySelector("#question").getBoundingClientRect();
      const b=document.querySelector(".option").getBoundingClientRect();
      const submit=document.querySelector('[data-action="submit-dialog"]').getBoundingClientRect();
      return { split:Math.abs(p.top-q.top)<5, answer:b.height, submit:submit.height, timer:document.querySelector("#clock").getBoundingClientRect().bottom };
    });
    assert.equal(position.split,width>650);
    assert.ok(position.answer>=44 && position.submit>=44 && position.timer<150);
    await shot(page,`07-triple-${width}x${height}`,width<=650);
    if(width===390) {
      await btn(page,"Bảng câu").click();
      assert.equal(await page.locator("#overlay .cell").count(),100);
      await page.keyboard.press("Escape");
      await open(page,"admin/editor");
      await page.getByLabel("Tên đề Reading").fill("Kiểm tra mobile");
      await btn(page,"Tạo bản nháp").click();
      await page.locator("#editor-part").selectOption("7");
      await noOverflow(page,"admin editor 390");
      await shot(page,"15-admin-mobile-390");
    }
    states.push({width,height,...position});
    log(`responsive ${width}×${height}: ${position.split?"split":"stack"}, không tràn ngang, chạm ≥ 44px`);
    await page.close();
  }
}
(async()=>{
  fs.mkdirSync(captures,{recursive:true});
  browser=await chromium.launch();
  const errors=[];
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:"reduce"});
  monitor(page,errors);
  await testInteractions(page);
  await testAdmin(page);
  await page.close();
  await responsive(errors);
  assert.deepEqual(errors,[]);
  log("Console/pageerror: 0 lỗi qua toàn bộ ca chạy");
  fs.writeFileSync(path.join(captures,"verification.json"), JSON.stringify({browser:"Chromium "+browser.version(),verification,states,contrast,errors},null,2)+"\n");
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();});
