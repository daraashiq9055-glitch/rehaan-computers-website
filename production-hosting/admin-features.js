import {feeMonthForDue,receiptAllocations} from './tuition-ledger.js';
import {documentDefaults} from './admin-settings-state.js?v=20261102-settings-1';
import {monthlyStatusHTML} from './admin-monthly-status.js?v=20261102-settings-1';
import {validateSignatureSet,importSignature,decodeSignatures} from './admin-mark-signatures.js?v=20261102-settings-1';
import {modernMarkHTML,paperPalette,MARK_PAPER_THEMES,DEFAULT_MARK_PAPER} from './admin-mark-layout.js?v=20261102-settings-1';
import {receiptHTML as refreshedReceiptHTML,presentReceipt,receiptMessage,receiptPalette,DEFAULT_RECEIPT_PAPER} from './admin-receipt-layout.js?v=20261102-settings-1';
import {
  escapeHTML as e,
  indiaDate,
  money,
  dateLabel,
  monthLabel,
  validateCard,
  cardResult,
  subjectResult,
  MARK_GRADES,
  validateReceiptCorrection,
  validateReceiptDeletion,
} from "./admin-feature-model.js?v=20261102-settings-1";
import { receiptPNG, whatsappURL } from "./admin-receipt-image.js?v=20261102-settings-1";
let apps = [],
  selected = "",
  receipts = [],
  imageURL = null,
  renderVersion = 0,
  sessionEpoch = 0,
  saving = false;
let markPhotoVersion = 0, markImageWidth = 3840;
let services = {};
let signatureSettings=null,signatureDraft=null,signatureLoaded=false,signatureLoading=null;
let clearStatement = null;
let statementDirectoryVersion = 0;
export function configureAdditions(options) {
  services = options;
}
function storedCard(entry) {
  return entry.data.markCard
    ? validateCard(entry.data.markCard)
    : {...defaultCard(),...(documentDefaults('marks')||{})};
}
function syncReceipts(records) {
  receipts = records
    .flatMap((entry) =>
      Object.values(entry.data.feeReceipts || {}).filter(
        (r) =>
          r &&
          r.studentId === entry.id &&
          /^[a-f0-9]{32}$/.test(r.id || "") &&
          r.student &&
          typeof r.student.name === "string" &&
          Number.isSafeInteger(r.amount) &&
          r.amount > 0 &&
          Number.isSafeInteger(r.balanceAtIssue) &&
          r.balanceAtIssue >= 0 &&
          Number.isSafeInteger(r.receivedAtIssue) &&
          Number.isSafeInteger(r.billed),
      ),
    )
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
    );
}
const $ = (s) => document.querySelector(s);
const defaultCard = () => ({
  title: "Progress assessment",
  date: indiaDate(),
  subjects: [
    { name: "Computer fundamentals", max: 100, marks: null },
    { name: "Office applications", max: 100, marks: null },
    { name: "Practical assessment", max: 100, marks: null },
  ],
});
function modal(title, html) {
  let d = $("#rcFeatureDialog");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "rcFeatureDialog";
    d.className = "rc-feature-dialog";
    d.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    d.addEventListener("close", () => {
      renderVersion++;
      if (imageURL) {
        URL.revokeObjectURL(imageURL);
        imageURL = null;
      }
      d.replaceChildren();
    });
    document.body.append(d);
  }
  d.innerHTML = `<div class="rc-feature-head"><div><small>REHAAN COMPUTERS · ADMINISTRATION</small><h3>${title}</h3></div><button type="button" data-new="close" aria-label="Close dialog">×</button></div>${html}`;
  if (!d.open) d.showModal();
  return d;
}
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function print(kind, html) {
  let area = $("#rcPrintArea");
  if (!area) {
    area = document.createElement("div");
    area.id = "rcPrintArea";
    document.body.append(area);
  }
  area.dataset.kind = kind;
  area.innerHTML = html;
  window.print();
}
export function resetAdditions() {
  signatureSettings=null;signatureDraft=null;signatureLoaded=false;signatureLoading=null;
  clearStatement?.();
  statementDirectoryVersion++;
  renderVersion++;
  sessionEpoch++;
  markPhotoVersion++;
  saving = false;
  apps = [];
  selected = "";
  receipts = [];
  $("#rcFeatureDialog")?.close();
  $("#rcPrintArea")?.replaceChildren();
}
function markHTML(entry,card){return modernMarkHTML(entry,card);}
function gradeOptions(value="") {
  return `<option value="">Automatic</option>`+MARK_GRADES.map(grade=>`<option value="${grade}" ${grade===value?"selected":""}>${grade}</option>`).join("");
}
function formCard() {
  const profile=storedCard(apps.find(a=>a.id===selected)).documentProfile;
  return {
    ...(profile?{documentProfile:profile}:{}),
    title: $("#rcExamTitle").value,
    date: $("#rcExamDate").value,
    manualGrade: $("#rcOverallGrade").value,
    paperColor: $("#rcMarkPaperColor").value,
    subjects: [...document.querySelectorAll("#rcSubjectRows tr")].map(
      (row) => ({
        name: row.querySelector("[data-subject=name]").value,
        max: row.querySelector("[data-subject=max]").value,
        marks: row.querySelector("[data-subject=marks]").value,
        manualGrade: row.querySelector("[data-subject=grade]").value,
        ...(row.querySelector('[data-subject=typing]').checked?{typing:{speed:row.querySelector('[data-subject=speed]').value,accuracy:row.querySelector('[data-subject=accuracy]').value}}:{}),
      }),
    ),
  };
}
async function loadMarkPhoto(entry) {
  if (!entry.data.photo) return null;
  if (!services.loadMarkPhoto) throw Error("Photo viewing is unavailable. Reload the dashboard before downloading.");
  return services.loadMarkPhoto(entry.data.photo);
}
async function showMarkPhoto(entry) {
  const host=$("#rcMarkPreview .mark-portrait-preview");
  if (!host) return;
  const version=++markPhotoVersion, epoch=sessionEpoch, photo=entry.data.photo;
  if (!photo) return;
  const image=host.querySelector('img'), note=host.querySelector('span');
  note.textContent='Loading photo…';
  try {
    const loaded=await loadMarkPhoto(entry);
    if(version!==markPhotoVersion||epoch!==sessionEpoch||selected!==entry.id||!host.isConnected)return;
    image.src=loaded.src;await image.decode();
    if(version!==markPhotoVersion||epoch!==sessionEpoch||selected!==entry.id||!host.isConnected)return;
    image.hidden=false;note.hidden=true;
  } catch {
    if(version!==markPhotoVersion||epoch!==sessionEpoch||selected!==entry.id||!host.isConnected)return;
    note.replaceChildren();const retry=document.createElement('button');retry.type='button';retry.dataset.new='retryMarkPhoto';retry.textContent='Retry photo';note.append(retry);
  }
}
async function ensureMarkSignatures(refresh=false){
 if(!refresh&&signatureLoaded)return validateSignatureSet(signatureSettings||{});
 if(signatureLoading)return signatureLoading;
 const epoch=sessionEpoch;
 const task=(async()=>{const value=services.loadSignatures?await services.loadSignatures():null;if(epoch!==sessionEpoch)throw Error('Your session changed.');const clean=validateSignatureSet(value||{});signatureSettings=value;signatureLoaded=true;return clean;})();signatureLoading=task;
 try{return await task;}finally{if(signatureLoading===task)signatureLoading=null;}
}
async function showMarkSignatures(){
 const epoch=sessionEpoch,host=$('#rcMarkPreview .mark-paper');if(!host)return;
 try{const value=await ensureMarkSignatures(),images=await decodeSignatures(value);if(epoch!==sessionEpoch||!host.isConnected)return;for(const [key,image] of Object.entries(images)){const target=host.querySelector('[data-mark-signature='+key+']');target.src=image.src;target.hidden=false;}
 const status=$('#rcSignatureStatus');if(status)status.textContent=Object.keys(images).length?'Saved institute signatures are applied to every student’s card.':'Add the institute signatures once to use them on every student’s card.';
 }catch(error){if(epoch===sessionEpoch&&$('#rcSignatureStatus'))$('#rcSignatureStatus').textContent='Signatures could not load: '+error.message;}
}
function signatureControls(){return `<details class="mark-signature-settings"><summary>Institute signatures · shared by both admins</summary><form id="rcSignatureForm"><p>Choose the cleaned transparent PNGs. Authorised uses the R signature; Examiner uses the Y signature. Saves apply to all students without changing their marks.</p><label>Examiner · Y signature<input id="rcSignatureExaminer" type="file" accept="image/png"></label><label>Authorised · R signature<input id="rcSignatureAuthorized" type="file" accept="image/png"></label><button type="submit">Save institute signatures</button><p id="rcSignatureStatus" role="status"></p></form></details>`;}
function drawMarks(view, card) {
  markPhotoVersion++;
  const entry = apps.find((a) => a.id === selected);
  if (!entry) {
    view.innerHTML =
      '<section class="workspace-card"><h2>No student records loaded.</h2><p>Refresh the student register to load your records.</p></section>';
    return;
  }
  let canExport=false;
  try { canExport=Boolean(entry.data.markCard)&&JSON.stringify(validateCard(card))===JSON.stringify(storedCard(entry)); } catch {}
  view.innerHTML = `<section class="workspace-card"><div class="workspace-card-heading"><div><h2>Mark Cards</h2><button type="button" class="admin-ghost-btn" data-new="groupMarks">▦ Group Marksheet · all students</button><p>Select any loaded student, enter marks and print their card here. Saved marks remain available after signing in again.</p></div><div class="rc-feature-actions"><label class="mark-image-quality">Image size<select id="rcMarkImageWidth"><option value="3840" ${markImageWidth===3840?"selected":""}>4K · 3840 pixels wide</option><option value="1600" ${markImageWidth===1600?"selected":""}>HD · 1600 pixels wide</option></select></label><button type="button" class="admin-save-btn" data-new="downloadMarks" ${canExport ? "" : "disabled"}>Download HD image · PNG</button><button class="admin-ghost-btn" data-new="printMarks" ${canExport ? "" : "disabled"}>Print mark card / PDF</button></div></div><div class="rc-marks-controls"><label>Find a student<input id="rcMarkSearch" type="search" placeholder="Name or admission number"></label><label>Student · all ${apps.length} loaded records<select id="rcMarkStudent">${apps.map((a) => `<option value="${e(a.id)}" ${a.id === selected ? "selected" : ""}>${e(a.data.fullName || "Unnamed")} · ${e(a.data.admissionNumber || "No admission number")}</option>`).join("")}</select></label></div>${signatureControls()}<div class="rc-marks-layout"><form id="rcMarksForm"><div class="rc-marks-meta"><label>Assessment title<input id="rcExamTitle" maxlength="120" value="${e(card.title)}" required></label><label>Date<input id="rcExamDate" type="date" value="${e(card.date)}" max="${indiaDate()}" required></label><label>Final grade<select id="rcOverallGrade">${gradeOptions(card.manualGrade)}</select></label></div><fieldset class="mark-appearance"><legend>Paper & colour</legend><label>Premium palette<select id="rcMarkTheme"><option value="">Custom colour</option>${MARK_PAPER_THEMES.map(t=>`<option value="${t.color}" ${(card.paperColor||DEFAULT_MARK_PAPER)===t.color?'selected':''}>${t.name}</option>`).join('')}</select></label><label>Background colour<input type="color" id="rcMarkPaperColor" value="${e(card.paperColor||DEFAULT_MARK_PAPER)}"></label><p>Colour previews instantly. Save before exporting. Typing metrics are recorded separately from marks.</p></fieldset><p class="rc-feature-note">Automatic calculates grades from marks. Choose a letter to set a manual grade. Passing still requires at least 33% in every subject; a manual F means Fail. Blank marks remain Incomplete.</p><div class="rc-subject-scroll"><table class="rc-subject-table"><thead><tr><th>Subject</th><th>Max.</th><th>Obtained</th><th>Grade</th><th></th></tr></thead><tbody id="rcSubjectRows">${card.subjects.map((s, i) => `<tr><td data-label="Subject"><input data-subject="name" aria-label="Subject ${i + 1}" maxlength="100" value="${e(s.name)}" required><label class="mark-typing-toggle"><input type="checkbox" data-subject="typing" ${s.typing?'checked':''}> Typing assessment</label><div class="mark-typing-fields" ${s.typing?'':'hidden'}><label>Speed · WPM<input data-subject="speed" aria-label="Typing speed ${i+1}" type="number" min="0" max="500" step=".01" value="${s.typing?.speed??''}" ${s.typing?'':'disabled'}></label><label>Accuracy · %<input data-subject="accuracy" aria-label="Typing accuracy ${i+1}" type="number" min="0" max="100" step=".01" value="${s.typing?.accuracy??''}" ${s.typing?'':'disabled'}></label></div></td><td data-label="Max."><input data-subject="max" aria-label="Maximum ${i + 1}" type="number" min="1" max="1000" step="1" value="${s.max}" required></td><td data-label="Marks"><input data-subject="marks" aria-label="Marks ${i + 1}" type="number" min="0" max="${s.max}" step=".25" value="${s.marks ?? ""}" placeholder="Unmarked"></td><td data-label="Grade"><select data-subject="grade" aria-label="Grade ${i + 1}">${gradeOptions(s.manualGrade)}</select></td><td><button type="button" data-new="removeSubject" data-index="${i}" aria-label="Remove subject ${i + 1}" ${card.subjects.length === 1 ? "disabled" : ""}>×</button></td></tr>`).join("")}</tbody></table></div><div class="rc-feature-actions"><button type="button" data-new="addSubject" ${card.subjects.length >= 12 ? "disabled" : ""}>+ Add subject</button><button type="submit" class="admin-save-btn">Save marks & update preview</button></div><p id="rcMarksStatus" role="status"></p><p class="rc-feature-note">Blank marks keep the result incomplete. Saving marks changes only the mark card fields. Student details and payments are kept. Save changes before printing or downloading. The saved student photo is included automatically. Photo detail depends on the uploaded original.</p></form><div class="rc-paper-stage" id="rcMarkPreview">${markHTML(entry, card)}</div></div></section>`;
  void showMarkPhoto(entry);
  void showMarkSignatures();
}
export function renderMarkCards(view, records) {
  signatureLoaded=false;signatureDraft=null;
  apps = records;
  if (!apps.some((a) => a.id === selected)) selected = apps[0]?.id || "";
  try {
    drawMarks(
      view,
      apps.length
        ? storedCard(apps.find((a) => a.id === selected))
        : defaultCard(),
    );
  } catch (error) {
    view.innerHTML = `<section class="workspace-card"><h2>Stored marks need review</h2><p>${e(error.message)} No records were changed.</p></section>`;
  }
}
function receiptHTML(r=null,assets={}){return refreshedReceiptHTML(r?presentReceipt(r):{student:{},number:'',date:'',...(documentDefaults('receipt')||{})},{blank:!r,numbered:false,photoSource:assets.photo?.src,signatureSource:assets.authorized?.src});}
function receiptEntry(receipt){return (services.getRecords?.()||apps).find(entry=>entry.id===receipt?.studentId);}
async function receiptAssets(receipt){
 const epoch=sessionEpoch;services.assertSession?.();
 const entry=receiptEntry(receipt),photoRef=entry?.data.photo;
 if(receipt&&!entry)throw Error('Refresh the register before preparing this student’s receipt.');
 const [photo,signatures]=await Promise.all([photoRef?loadMarkPhoto(entry):null,ensureMarkSignatures().then(value=>decodeSignatures({authorized:value.authorized||''}))]);
 services.assertSession?.();if(epoch!==sessionEpoch||photoRef!==receiptEntry(receipt)?.data.photo)throw Error('The student or session changed. Reopen the receipt.');
 return {photo,authorized:signatures.authorized||null};
}
export async function receiptImageBlob(receipt){
 const epoch=sessionEpoch,assets=await receiptAssets(receipt),blob=await receiptPNG(receipt,assets);
 services.assertSession?.();if(epoch!==sessionEpoch)throw Error('Your session changed. Reopen the receipt.');return blob;
}
async function hydrateReceiptPaper(paper,receipt){
 const assets=await receiptAssets(receipt);if(!paper.isConnected)return;
 for(const [selector,image] of [['.receipt-student-photo img',assets.photo],['.receipt-signature-image img',assets.authorized]]){const target=paper.querySelector(selector);if(!target||!image)continue;target.src=image.src;await target.decode();if(!paper.isConnected)return;target.hidden=false;if(selector.includes('student'))target.nextElementSibling.hidden=true;}
 const note=paper.querySelector('.receipt-student-photo span');if(note&&!assets.photo)note.textContent='No photo saved';return assets;
}
export function openReceipt(receipt){
 receipts=[...receipts.filter(row=>row.id!==receipt.id),receipt];
 const dialog=modal('Payment receipt',`<div class="rc-paper-stage">${receiptHTML(receipt)}</div><p id="rcReceiptMediaStatus" role="status">Preparing student photo and authorised signature…</p><div class="rc-feature-actions"><button class="admin-save-btn" data-new="printReceipt" data-id="${receipt.id}" disabled>Print / Save PDF</button><button data-new="image" data-id="${receipt.id}" disabled>Download image</button><button data-new="whatsapp" data-id="${receipt.id}" disabled>WhatsApp receipt</button><button data-new="editReceipt" data-id="${receipt.id}">Edit / correct receipt</button><button type="button" class="rc-receipt-delete" data-new="deleteReceipt" data-id="${receipt.id}">Delete receipt</button><button data-new="receiptHistory" data-id="${receipt.id}">Correction history (${receipt.amendments?.length||0})</button><button data-new="openReceipt" data-id="${receipt.id}">Reload photo / signature</button></div><p class="rc-feature-note">${receipt.balanceBasis==='correction'?'Corrected receipt. Totals show the balance at the financial correction.':'Amounts and balances are preserved from when this payment was recorded.'}</p>`);
 const paper=dialog.querySelector('.receipt-design'),epoch=sessionEpoch;
 hydrateReceiptPaper(paper,receipt).then(assets=>{if(epoch!==sessionEpoch||!paper.isConnected)return;dialog.querySelector('#rcReceiptMediaStatus').textContent=(assets.authorized?'Authorised R signature ready.':'No authorised signature saved yet. Add it in Mark Cards to include it here.')+(assets.photo?' Student photo ready.':' No student photo saved.');dialog.querySelectorAll('[data-new=printReceipt],[data-new=image],[data-new=whatsapp]').forEach(b=>b.disabled=false);}).catch(error=>{if(epoch===sessionEpoch&&paper.isConnected)dialog.querySelector('#rcReceiptMediaStatus').textContent='Could not prepare receipt: '+error.message+' Reload the photo/signature before exporting.';});
}
async function printReceiptPaper(receipt=null,sheet=false){
 const epoch=sessionEpoch,assets=await receiptAssets(receipt),html=receiptHTML(receipt,assets);let area=$('#rcPrintArea');if(!area){area=document.createElement('div');area.id='rcPrintArea';document.body.append(area);}area.dataset.kind=sheet?'sheet':'receipt';area.innerHTML=html+(sheet?html:'');
 const paper=area.firstElementChild;await Promise.all([...area.querySelectorAll('img:not([hidden])')].map(image=>image.decode()));await document.fonts.ready;services.assertSession?.();if(epoch!==sessionEpoch||area.firstElementChild!==paper)throw Error('The session changed before printing.');window.print();
}
function openMonthlyStatus(id){
 services.assertSession?.();const entry=(services.getRecords?.()||apps).find(a=>a.id===id);if(!entry)throw Error('Refresh the register before viewing monthly fees.');
 modal('Student monthly fees',monthlyStatusHTML(entry)+`<div class="rc-feature-actions"><button type="button" class="admin-save-btn" data-new="monthlyPayment" data-student="${e(id)}">Record payment</button><button type="button" data-new="studentReceipts" data-student="${e(id)}">View receipts</button><button type="button" data-new="statement" data-student="${e(id)}">Full fee statement</button></div>`);
}
export async function renderStatementDirectory(view) {
  const epoch=sessionEpoch,version=++statementDirectoryVersion;
  view.innerHTML='<section class="workspace-card" data-statement-loading><h2>Fee Statements</h2><p>Preparing student payment summaries…</p></section>';
  const marker=view.firstElementChild;
  try {
    services.assertSession?.();
    const {mountStatementDirectory}=await import('./admin-fee-statement-directory.js?v=20261102-settings-1');
    if(epoch!==sessionEpoch||version!==statementDirectoryVersion||!marker.isConnected||view.hidden||view.firstElementChild!==marker)return;
    mountStatementDirectory({host:view,getRecords:()=>{services.assertSession?.();return services.getRecords?.()||[];},openStatement:openStudentStatement,refreshRecords:()=>{services.assertSession?.();return services.refreshRecords?.();}});
  } catch(error) {
    if(epoch===sessionEpoch&&marker.isConnected)marker.querySelector('p').textContent='Statements could not load: '+error.message+'. Other dashboard options remain available.';
  }
}
export async function openStudentStatement(id) {
  const epoch=sessionEpoch;
  try {
    services.assertSession?.();
    const {openFeeStatement,clearFeeStatement}=await import('./admin-fee-statement.js?v=20261102-settings-1');
    if(epoch!==sessionEpoch)return;
    clearStatement=clearFeeStatement;
    openFeeStatement({getEntry:()=>{services.assertSession?.();return services.getRecords?.().find(entry=>entry.id===id);}});
  } catch(error) {
    if(epoch===sessionEpoch)modal('Could not open fee statement',`<p>${e(error.message)}</p>`);
  }
}
export function receiptTools(list, records) {
  syncReceipts(records);
  $("#rcReceiptTools")?.remove();
  const div = document.createElement("section");
  div.id = "rcReceiptTools";
  div.className = "rc-receipt-tools";
  div.innerHTML = `<div><strong>Payment receipts</strong><small>After recording a payment, print or share its receipt. Historical monthly totals are not converted into receipt events.</small></div><div class="rc-feature-actions"><button data-new="blank">Print blank receipt</button><button data-new="receipts">Saved receipts (${receipts.length})</button></div>`;
  list.prepend(div);
}
async function image(receipt) {
  const epoch=sessionEpoch;
  const blob = await receiptImageBlob(receipt);
  if(epoch!==sessionEpoch)return;
  download(blob, receipt.number + ".png");
}
async function whatsapp(receipt) {
  const current = (services.getRecords?.() || apps).find(
    (a) => a.id === receipt.studentId,
  );
  const phone = current?.data.phone || receipt.student.phone;
  const url = whatsappURL(
    phone,
    receiptMessage(presentReceipt(receipt)),
  );
  const version = ++renderVersion;
  modal(
    "WhatsApp receipt image",
    `<div class="rc-share-layout"><div class="rc-paper-stage"><img id="rcShareImage" alt="Payment receipt image" hidden><p id="rcImageStatus" role="status">Preparing image…</p></div><div><h4>${e(receipt.student.name)}</h4><p>Saved student mobile: <strong>${e(phone || "Not set")}</strong></p><p>Download the image, open this student’s chat, attach the downloaded PNG and press Send.</p><div class="rc-feature-actions"><button class="admin-save-btn" data-new="image" data-id="${receipt.id}">Download receipt image</button>${url ? `<a id="rcOpenWhatsApp" class="admin-ghost-btn" href="${url}" target="_blank" rel="noopener noreferrer">Open student’s WhatsApp</a>` : '<button id="rcOpenWhatsApp" disabled>Save a valid student mobile first</button>'}</div><p class="rc-feature-note">A WhatsApp link cannot attach a local image automatically. Nothing is sent until you attach the image and press Send. Mobile numbers can be edited in the existing student Details panel.</p></div></div>`,
  );
  try {
    const epoch=sessionEpoch;
  const blob = await receiptImageBlob(receipt);
  if(epoch!==sessionEpoch)return;
    if (version !== renderVersion || !$("#rcShareImage")) return;
    if (imageURL) URL.revokeObjectURL(imageURL);
    imageURL = URL.createObjectURL(blob);
    $("#rcShareImage").src = imageURL;
    $("#rcShareImage").hidden = false;
    $("#rcImageStatus").textContent = "PNG image ready.";
  } catch (error) {
    if ($("#rcImageStatus")) $("#rcImageStatus").textContent = error.message;
  }
}
function updateTypingRow(row,enabled){
 row.querySelector('[data-subject=typing]').checked=enabled;
 row.querySelector('.mark-typing-fields').hidden=!enabled;
 row.querySelectorAll('[data-subject=speed],[data-subject=accuracy]').forEach(input=>input.disabled=!enabled);
}
function updatePaperPreview(){const color=$('#rcMarkPaperColor').value,palette=paperPalette(color),paper=$('#rcMarkPreview .mark-paper');if(paper)for(const [key,value] of Object.entries(palette))paper.style.setProperty('--mark-'+key,value);}
document.addEventListener("change", async (event) => {
  if(['rcSignatureExaminer','rcSignatureAuthorized'].includes(event.target.id)){
    const epoch=sessionEpoch,control=event.target,file=control.files?.[0];if(!file)return;control.disabled=true;
    try{const current=await ensureMarkSignatures(),value=await importSignature(file);if(epoch!==sessionEpoch||!control.isConnected)return;signatureDraft={...(signatureDraft||current),[control.id==='rcSignatureExaminer'?'examiner':'authorized']:value};$('#rcSignatureStatus').textContent='Signature prepared. Save institute signatures to apply it.';}
    catch(error){if(epoch===sessionEpoch&&$('#rcSignatureStatus'))$('#rcSignatureStatus').textContent=error.message;}finally{if(control.isConnected)control.disabled=false;}return;
  }
  if(event.target.id==='rcMarkTheme'&&event.target.value){$('#rcMarkPaperColor').value=event.target.value;updatePaperPreview();}
  if(event.target.dataset.subject==='typing')updateTypingRow(event.target.closest('tr'),event.target.checked);
  if(event.target.closest("#rcMarksForm")) {
    for(const action of ["printMarks","downloadMarks"]){const control=$("[data-new="+action+"]");if(control)control.disabled=true;}
  }
  if(event.target.id === "rcMarkImageWidth") { markImageWidth=Number(event.target.value);return; }
  if (event.target.id === "rcMarkStudent" && !saving) {
    selected = event.target.value;
    drawMarks(
      $("#workspaceView"),
      storedCard(apps.find((a) => a.id === selected)),
    );
  }
  if (event.target.dataset.subject === "max") {
    const row = event.target.closest("tr");
    row.querySelector("[data-subject=marks]").max = event.target.value;
  }
});
document.addEventListener("input", (event) => {
  if (event.target.closest("#rcMarksForm")) {
    if(event.target.id==='rcMarkPaperColor'){$('#rcMarkTheme').value=MARK_PAPER_THEMES.some(t=>t.color===event.target.value)?event.target.value:'';updatePaperPreview();}
    if(event.target.dataset.subject==='name'&&/typing|typewriting/i.test(event.target.value))updateTypingRow(event.target.closest('tr'),true);
    for (const action of ["printMarks","downloadMarks"]) { const control=$("[data-new="+action+"]"); if(control)control.disabled=true; }
    return;
  }
  if (event.target.id !== "rcMarkSearch") return;
  const query = event.target.value.toLowerCase();
  const selector = $("#rcMarkStudent");
  for (const option of selector.options)
    option.hidden = !option.text.toLowerCase().includes(query);
});
document.addEventListener("submit", async (event) => {
  if(event.target.id==='rcSignatureForm'){
    event.preventDefault();const form=event.target,epoch=sessionEpoch,button=form.querySelector('[type=submit]');if(button.disabled)return;
    button.disabled=true;
    try{if(!signatureDraft)throw Error('Choose a signature file first.');if(form.querySelector('input:disabled'))throw Error('Wait until both signature files are prepared.');if(!services.saveSignatures)throw Error('Signature saving is unavailable.');const saved=await services.saveSignatures(validateSignatureSet(signatureDraft),signatureSettings);if(epoch!==sessionEpoch||!form.isConnected)return;signatureSettings=saved;signatureDraft=null;signatureLoaded=true;await showMarkSignatures();}
    catch(error){if(epoch===sessionEpoch&&$('#rcSignatureStatus'))$('#rcSignatureStatus').textContent='Signatures not saved: '+error.message;}
    finally{if(button.isConnected)button.disabled=false;}return;
  }
  if (event.target.id !== "rcMarksForm") return;
  event.preventDefault();
  if (saving) return;
  const form = event.target,
    saveId = selected,
    epoch = sessionEpoch,
    entry = apps.find((a) => a.id === saveId);
  const button = form.querySelector("[type=submit]");
  const controls = [...form.elements].filter((control) => !control.disabled);
  try {
    const card = validateCard(formCard());
    const expected = structuredClone(entry.data.markCard ?? null);
    saving = true;
    controls.forEach((control) => (control.disabled = true));
    $("#rcMarkStudent").disabled = true;
    $("#rcMarksStatus").textContent = "Saving marks…";
    const saved = await services.saveMarks(saveId, card, expected);
    if (epoch !== sessionEpoch) return;
    entry.data = { ...entry.data, markCard: saved };
    if (selected === saveId && $("#rcMarkPreview")) {
      $("#rcMarkPreview").innerHTML = markHTML(entry, saved);
      void showMarkPhoto(entry);
      void showMarkSignatures();
      $("[data-new=printMarks]").disabled = false;
      $("[data-new=downloadMarks]").disabled = false;
      $("#rcMarksStatus").textContent =
        "Marks saved securely. Student details and payments are unchanged.";
    }
  } catch (error) {
    if (epoch === sessionEpoch && $("#rcMarksStatus"))
      $("#rcMarksStatus").textContent = "Marks not saved: " + error.message;
  } finally {
    if (epoch === sessionEpoch) {
      saving = false;
      controls.forEach((control) => {
        if (control.isConnected) control.disabled = false;
      });
      if ($("#rcMarkStudent")) $("#rcMarkStudent").disabled = false;
    }
  }
});
function receiptLedgerSnapshot(data,receipt) {
  const rows=receiptAllocations(receipt);
  return receipt.allocations
    ? Object.fromEntries(rows.map(row=>[row.due,Number(data.monthlyFees?.[row.due]||0)]))
    : Number(data.monthlyFees?.[receipt.due]||0);
}
function editReceipt(receipt) {
  const entry = (services.getRecords?.() || apps).find(
    (a) => a.id === receipt.studentId,
  );
  if (!entry)
    throw Error("Refresh the student register before correcting this receipt.");
  const paid = receiptLedgerSnapshot(entry.data,receipt);
  const combined = Boolean(receipt.allocations);
  const rows=receiptAllocations(receipt);
  const amountFields=combined
    ? '<input name="amount" type="hidden" value="'+(receipt.amount/100)+'">'+rows.map(row=>
      '<label>'+e(monthLabel(feeMonthForDue(row.due)))+' amount (₹)<input name="amount-'+row.due+'" type="number" min="0.01" max="999" step="0.01" value="'+row.amount/100+'" required></label>').join('')
    : '<label>Correct receipt amount (₹)<input name="amount" type="number" min="0.01" max="'+receipt.billed/100+'" step="0.01" value="'+receipt.amount/100+'" required></label>';
  const field = (key, label, value, max) =>
    `<label>${label}<input name="${key}" value="${e(value)}" maxlength="${max}" required></label>`;
  modal(
    "Correct payment receipt",
    `<p>${e(receipt.number)} · ${combined?'Combined payment':('Due '+e(receipt.due)+' · Monthly total currently '+money(Math.round(paid*100)))}</p><form id="rcReceiptEditForm" data-id="${receipt.id}" data-correction="${crypto.randomUUID().replaceAll("-", "")}"><div class="rc-receipt-edit-grid">${field("name", "Student name on receipt", receipt.student.name, 120)}${field("admission", "Admission number on receipt", receipt.student.admission, 20)}${field("course", "Course on receipt", receipt.student.course, 120)}<label>Payment date<input name="date" type="date" value="${receipt.date}" max="${indiaDate()}" required></label>${amountFields}<label>Recorded method<select name="method">${["Manually recorded", "Cash", "UPI", "Bank transfer"].map((method) => `<option ${receipt.method === method ? "selected" : ""}>${method}</option>`).join("")}</select></label><label class="rc-receipt-colour">Receipt background<input type="color" name="paperColor" value="${e(receipt.paperColor||DEFAULT_RECEIPT_PAPER)}"></label><label class="rc-full">Receipt note (printed, optional)<input name="note" maxlength="160" value="${e(receipt.note || "")}"></label><label class="rc-full">Reason for correction (required, private history)<textarea name="reason" minlength="5" maxlength="500" required></textarea></label></div><details class="rc-receipt-edit-preview" open><summary>Receipt appearance preview</summary><div class="rc-paper-stage">${receiptHTML(receipt)}</div></details><p id="rcCorrectionPreview" class="rc-feature-note">Correcting an amount adjusts the balance for that fee month. The original receipt values are retained in history. This does not charge or refund an online payment.</p><p class="rc-feature-note">Student profile, admission fee, due date, receipt number and other receipts stay unchanged. Use Delete receipt to remove an accidental payment completely.</p><label class="rc-correction-confirm"><input type="checkbox" name="confirmed" required>I reviewed the correction and its effect on the monthly balance.</label><p id="rcReceiptEditStatus" role="status"></p><div class="rc-feature-actions"><button class="admin-save-btn" type="submit">Save correction with history</button><button type="button" data-new="openReceipt" data-id="${receipt.id}">Cancel</button></div></form>`,
  );
  const form = $("#rcReceiptEditForm");
  form._expectedPaid=paid;
  const paper=form.querySelector('.receipt-design');hydrateReceiptPaper(paper,receipt).catch(()=>{if(paper.isConnected){const note=document.createElement('p');note.textContent='Photo or signature could not load. Reopen the saved receipt before exporting.';paper.after(note);}});
  form.elements.paperColor.addEventListener('input',()=>{const palette=receiptPalette(form.elements.paperColor.value);for(const [key,value]of Object.entries(palette))paper.style.setProperty('--receipt-'+key,value);});
  if (combined) {
    const inputs=rows.map(row=>form.elements['amount-'+row.due]);
    for (const input of inputs) input.addEventListener('input',()=>{
      const next=inputs.reduce((sum,field)=>sum+Math.round(Number(field.value)*100),0);
      $('#rcCorrectionPreview').textContent='Receipt total after correction: '+money(next)+'. Each adjustment applies to the month shown.';
    });
    return;
  }
  form.querySelector("[name=amount]").addEventListener("input", () => {
    const next = Number(form.elements.amount.value),
      total = paid + next - receipt.amount / 100;
    $("#rcCorrectionPreview").textContent =
      `Amount change: ${money(Math.round((next - receipt.amount / 100) * 100))}. Monthly total after correction: ${money(Math.round(total * 100))}. Remaining: ${money(Math.round((receipt.billed / 100 - total) * 100))}. No online charge or refund is made.`;
  });
}
function showSavedReceipts(studentId='',message='') {
  services.assertSession?.();
  syncReceipts(services.getRecords?.()||apps);
  const selected=receipts.filter(receipt=>!studentId||receipt.studentId===studentId);
  modal(studentId?'Student receipts':'Saved payment receipts',`${message?`<p class="rc-receipt-deleted" role="status">${e(message)}</p>`:''}<p>Open a receipt to view or correct it. Delete receipt also removes that payment from the monthly fee total.</p><div class="rc-receipt-list">${selected.map(receipt=>`<div class="rc-receipt-item"><button type="button" data-new="openReceipt" data-id="${receipt.id}"><strong>${e(receipt.student.name)}</strong><span>${e(receipt.number)} · ${money(receipt.amount)} · ${e(presentReceipt(receipt).month)}</span></button><button type="button" class="rc-receipt-delete" data-new="deleteReceipt" data-id="${receipt.id}" data-receipt-student="${e(studentId)}" aria-label="Delete receipt ${e(receipt.number)} for ${e(receipt.student.name)}">Delete receipt</button></div>`).join('')||'<p>No saved receipts remain.</p>'}</div>`);
}

function confirmReceiptDeletion(receipt,studentId='') {
  services.assertSession();
  if(typeof services.deleteReceipt!=='function')throw Error('Reload the dashboard before deleting receipts.');
  const record=(services.getRecords?.()||apps).find(entry=>entry.id===receipt.studentId);
  if(!record)throw Error('Refresh the student register before deleting this receipt.');
  const paid=receiptLedgerSnapshot(record.data,receipt);
  const rows=receiptAllocations(receipt);
  const summary=rows.map(row=>{
    const value=Math.round((receipt.allocations?paid[row.due]:paid)*100);
    return {month:monthLabel(feeMonthForDue(row.due)),before:value,after:value-row.amount,amount:row.amount};
  });
  if(!summary.length||summary.some(row=>!Number.isFinite(row.before)||row.after<0))throw Error('The monthly ledger needs review before this receipt can be deleted.');
  modal('Delete receipt & payment',`<form id="rcReceiptDeleteForm" data-deletion="${crypto.randomUUID().replaceAll('-','')}" data-student="${e(studentId)}"><p>Delete this saved receipt and remove its amount from the recorded monthly payment. This action cannot be undone.</p><dl class="rc-delete-summary"><div><dt>Student</dt><dd>${e(receipt.student.name)}</dd></div><div><dt>Receipt</dt><dd>${e(receipt.number)}</dd></div><div><dt>Payment to remove</dt><dd>${money(receipt.amount)}</dd></div>${summary.map(row=>'<div><dt>'+e(row.month)+'</dt><dd>'+money(row.amount)+' removed · '+money(row.before)+' → '+money(row.after)+' recorded</dd></div>').join('')}</dl><p class="rc-feature-note">The removed amount will become due again. Other receipts, admission fees and student details stay unchanged. This does not refund money through UPI, a bank or a payment provider.</p><label class="rc-delete-reason">Reason for deletion<textarea name="reason" minlength="5" maxlength="500" rows="3" required></textarea></label><label class="rc-correction-confirm"><input type="checkbox" name="confirmed" required>I reviewed the receipt and confirm removing this payment.</label><p id="rcReceiptDeleteStatus" role="status"></p><div class="rc-feature-actions"><button type="submit" class="rc-receipt-delete">Delete receipt & payment</button><button type="button" data-new="openReceipt" data-id="${receipt.id}">Cancel</button></div></form>`);
  $('#rcReceiptDeleteForm')._receipt=structuredClone(receipt);
  $('#rcReceiptDeleteForm')._expectedPaid=paid;
}

async function submitReceiptDeletion(form) {
  if(saving)return;
  const epoch=sessionEpoch,controls=[...form.elements].filter(control=>!control.disabled),close=$('#rcFeatureDialog [data-new=close]');
  try {
    services.assertSession();
    if(!form.elements.confirmed.checked)throw Error('Review and confirm the receipt deletion first.');
    const input=validateReceiptDeletion({reason:form.elements.reason.value});
    saving=true;controls.forEach(control=>control.disabled=true);if(close)close.disabled=true;
    $('#rcReceiptDeleteStatus').textContent='Deleting receipt and updating the monthly balance…';
    const result=await services.deleteReceipt(form._receipt,input,form._expectedPaid,form.dataset.deletion);
    if(epoch!==sessionEpoch||!form.isConnected)return;
    const message=`Receipt ${form._receipt.number} deleted. ${money(Math.round(result.amount*100))} removed from the recorded monthly payment.`;
    if($('#rcPrintArea')?.dataset.kind!=='marks')$('#rcPrintArea')?.replaceChildren();
    syncReceipts(services.getRecords?.()||apps);
    if(result.refreshed===false)modal('Receipt deleted',`<p role="status">${e(message)} Refresh the student register to reload the remaining receipts.</p><button type="button" data-new="refreshReceiptList">Refresh saved receipts</button>`);
    else showSavedReceipts(form.dataset.student,message);
  } catch(error) {
    if(epoch===sessionEpoch&&form.isConnected)$('#rcReceiptDeleteStatus').textContent='Deletion not confirmed: '+error.message;
  } finally {
    if(epoch===sessionEpoch){saving=false;controls.forEach(control=>{if(control.isConnected)control.disabled=false;});if(close?.isConnected)close.disabled=false;}
  }
}

function receiptHistory(receipt) {
  const labels = [
    ["Student name", (r) => r.student.name],
    ["Admission number", (r) => r.student.admission],
    ["Course", (r) => r.student.course],
    ["Payment date", (r) => dateLabel(r.date)],
    ["Recorded method", (r) => r.method],
    ["Receipt note", (r) => r.note || "—"],
    ["Background colour", (r) => r.paperColor || DEFAULT_RECEIPT_PAPER],
    ["Receipt amount", (r) => money(r.amount)],
    ...(receipt.allocations ? [["Fee breakdown", (r)=>r.allocations?.map(row=>monthLabel(feeMonthForDue(row.due))+' '+money(row.amount)).join(' · ')||"—"]] : []),
    ["Monthly total on receipt", (r) => money(r.receivedAtIssue)],
    ["Balance on receipt", (r) => money(r.balanceAtIssue)],
  ];
  modal(
    "Receipt correction history",
    `<p>${e(receipt.number)} · ${e(receipt.student.name)}</p>${
      (receipt.amendments || [])
        .map((item) => {
          const time = new Intl.DateTimeFormat("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(item.at));
          return `<details class="rc-correction-history"><summary>${e(time)} IST · ${money(item.before.amount)} → ${money(item.after.amount)}</summary><p>Reason: ${e(item.reason)}<br>Administrator: ${e(item.by)}<br>Monthly total: ${money(item.ledgerBefore)} → ${money(item.ledgerAfter)}</p><div class="rc-history-scroll"><table><thead><tr><th>Receipt detail</th><th>Before</th><th>After</th></tr></thead><tbody>${labels.map(([label, value]) => `<tr><th>${e(label)}</th><td>${e(value(item.before))}</td><td>${e(value(item.after))}</td></tr>`).join("")}</tbody></table></div></details>`;
        })
        .join("") ||
      "<p>No corrections have been made. Original receipt values are retained.</p>"
    }<div class="rc-feature-actions"><button data-new="openReceipt" data-id="${receipt.id}">Back to receipt</button></div>`,
  );
}

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if(form.id==='rcReceiptDeleteForm'){event.preventDefault();await submitReceiptDeletion(form);return;}
  if (form.id !== "rcReceiptEditForm") return;
  event.preventDefault();
  if (saving) return;
  const epoch = sessionEpoch,
    receipt = receipts.find((r) => r.id === form.dataset.id),
    controls = [...form.elements].filter((c) => !c.disabled);
  try {
    if (!form.elements.confirmed.checked)
      throw Error("Review and confirm the correction first.");
    const input = Object.fromEntries(new FormData(form));
    validateReceiptCorrection(input,receipt?.allocations?.length||1);
    saving = true;
    controls.forEach((c) => (c.disabled = true));
    $("#rcReceiptEditStatus").textContent = "Saving correction…";
    const saved = await services.saveReceipt(
      receipt,
      input,
      form._expectedPaid,
      form.dataset.correction,
    );
    if (epoch !== sessionEpoch || !form.isConnected) return;
    syncReceipts(services.getRecords?.() || apps);
    receipts = [...receipts.filter((r) => r.id !== saved.id), saved];
    openReceipt(saved);
  } catch (error) {
    if (epoch === sessionEpoch && $("#rcReceiptEditStatus"))
      $("#rcReceiptEditStatus").textContent =
        "Correction not saved: " + error.message;
  } finally {
    if (epoch === sessionEpoch) {
      saving = false;
      controls.forEach((c) => {
        if (c.isConnected) c.disabled = false;
      });
    }
  }
});
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-new]");
  if (!button || button.disabled || saving) return;
  const { new: action, id } = button.dataset;
  const receipt = receipts.find((r) => r.id === id);
  try {
    if (action === "groupMarks") {
      services.assertSession();
      const epoch=sessionEpoch;
      const {openGroupMarks}=await import('./admin-group-marks.js?v=20261120-4');
      if(epoch!==sessionEpoch)return;
      services.assertSession();
      openGroupMarks({getRecords:()=>services.getRecords?.()||apps,assertSession:services.assertSession,loadSignatures:()=>ensureMarkSignatures(true)});
      return;
    }
    if (action === "close") $("#rcFeatureDialog").close();
    if (action === "addSubject" || action === "removeSubject") {
      const card = formCard();
      if (action === "addSubject" && card.subjects.length < 12)
        card.subjects.push({ name: "", max: 100, marks: null });
      if (action === "removeSubject" && card.subjects.length > 1)
        card.subjects.splice(Number(button.dataset.index), 1);
      drawMarks($("#workspaceView"), card);
    }
    if (action === "retryMarkPhoto") {
      const entry=apps.find(a=>a.id===selected);if(entry)void showMarkPhoto(entry);
    }
    if (action === "printMarks" || action === "downloadMarks") {
      const entry = apps.find((a) => a.id === selected),
        card = validateCard(formCard());
      if (
        !entry.data.markCard ||
        JSON.stringify(card) !== JSON.stringify(storedCard(entry))
      )
        throw Error("Save the changed marks before printing or downloading.");
      const epoch=sessionEpoch,studentId=selected,expected=JSON.stringify(card),photoRef=entry.data.photo,form=$("#rcMarksForm");
      const current=()=>epoch===sessionEpoch&&studentId===selected&&form.isConnected&&$("#rcMarksForm")===form&&apps.find(a=>a.id===studentId)?.data.photo===photoRef;
      const unchanged=()=>{if(JSON.stringify(validateCard(formCard()))!==expected)throw Error("Marks changed while the image was prepared. Save them before downloading.");};
      button.disabled=true;
      try {
        const photo=await loadMarkPhoto(entry);
        const signatureImages=await decodeSignatures(await ensureMarkSignatures(true));
        if(!current())return;
        unchanged();
        if(action === "printMarks") {
          let area=$("#rcPrintArea");if(!area){area=document.createElement('div');area.id='rcPrintArea';document.body.append(area);}
          area.dataset.kind='marks';area.innerHTML=markHTML(entry,card);const paper=area.firstElementChild;
          if(photo){const image=area.querySelector('.mark-portrait-preview img');image.src=photo.src;await image.decode();if(!current()){if(area.firstElementChild===paper)area.replaceChildren();return;}unchanged();image.hidden=false;area.querySelector('.mark-portrait-preview span').hidden=true;}
          for(const [key,image] of Object.entries(signatureImages)){const target=area.querySelector('[data-mark-signature='+key+']');target.src=image.src;await target.decode();target.hidden=false;}
          if(current()){unchanged();window.print();}
        } else {
          const {markCardPNG}=await import('./admin-mark-image.js?v=20261102-settings-1');
          if(!current())return;
          const blob=await markCardPNG(structuredClone(entry),card,{photo,signatures:signatureImages,outputWidth:markImageWidth});
          if(!current())return;
          unchanged();
          const filename=String(entry.data.admissionNumber||entry.id).replace(/[^a-zA-Z0-9_-]/g,'-').slice(0,80);
          download(blob,'Rehaan-Mark-Card-'+filename+'-'+card.date+'.png');
          $("#rcMarksStatus").textContent="Mark-card image downloaded with all saved details"+(photo?" and student photo":"")+". Student and payment records are unchanged.";
        }
      } catch(error) {
        if(current())$("#rcMarksStatus").textContent=error.message;
      } finally {
        if(button.isConnected){let clean=false;try{clean=JSON.stringify(validateCard(formCard()))===JSON.stringify(storedCard(entry));}catch{}button.disabled=!clean;}
      }
    }

    if (action === "statement") {await openStudentStatement(button.dataset.student);return;}
    if (action === "printReceipt" && receipt)
      await printReceiptPaper(receipt);
    if (action === "image" && receipt) await image(receipt);
    if (action === "whatsapp" && receipt) await whatsapp(receipt);
    if (action === "openReceipt" && receipt) openReceipt(receipt);
    if (action === "editReceipt" && receipt) editReceipt(receipt);
    if (action === 'deleteReceipt' && receipt) confirmReceiptDeletion(receipt,button.dataset.receiptStudent||'');
    if (action === 'refreshReceiptList') {await services.refreshRecords();services.assertSession();showSavedReceipts();}
    if (action === "receiptHistory" && receipt) receiptHistory(receipt);
    if (action === "blank"){
      modal(
        "Blank receipt",
        `<div class="rc-paper-stage">${receiptHTML()}</div><div class="rc-feature-actions"><button class="admin-save-btn" data-new="printBlank">Print blank · A5</button><button data-new="printSheet">Print two blanks · A4</button></div><p class="rc-feature-note">Blank slips leave the receipt number empty. Printing does not record a payment or reserve a number; use the number from the saved payment.</p>`,
      );
      await hydrateReceiptPaper($("#rcFeatureDialog .receipt-design"),null);
    }
    if (action === "printBlank") await printReceiptPaper();
    if (action === "printSheet") await printReceiptPaper(null,true);
    if(action==='monthlyStatus')openMonthlyStatus(button.dataset.student);
    if(action==='monthlyPayment'){const id=button.dataset.student;services.assertSession?.();$('#rcFeatureDialog')?.close();services.recordMonthlyPayment?.(id);}
    if(action==='studentReceipts')showSavedReceipts(button.dataset.student);
    if(action==='receipts')showSavedReceipts();
  } catch (error) {
    if ($("#rcMarksStatus") && ["printMarks","downloadMarks"].includes(action))
      $("#rcMarksStatus").textContent = error.message;
    else modal("Could not complete action", `<p>${e(error.message)}</p>`);
  }
});
