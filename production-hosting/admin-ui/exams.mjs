import {examEnabled, examService, examinationDate, examinationDateTime, escapeExam as esc} from '../exams/client.mjs?v=19';
import {studentPrograms, programLabel} from '../student-programs.js';
import {reviewRequest} from '../student-review-service.js';
import {markedAnswerIssue, rowIssues} from '../exams/import.mjs?v=true-false-v1';
import {deskSessionKey} from '../exams/desk-session.mjs';
import {studentWhatsAppURL} from '/admin-whatsapp.js?v=20261104-wa-1';

const kinds = ['theory', 'practical'];
const letters = ['A', 'B', 'C', 'D'];
const levels = {easy: 'Easy', intermediate: 'Intermediate', hard: 'Hard'};
const questionLevel = item => Object.hasOwn(levels, item.difficulty) ? levels[item.difficulty] : levels.intermediate;
const statuses = {assigned: 'Assigned', started: 'In progress', submitted: 'Awaiting release', released: 'Released', cancelled: 'Withdrawn'};
const portalNoticeMessages = {
    sent: 'Student Portal notice posted.',
    'portal-disabled': 'The student needs active portal access to receive this notice.',
    failed: 'The Student Portal notice could not be confirmed. You can retry from this attempt.'
};
const key = value => String(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const btn = (action, label, {primary = false, disabled = false, value = '', attr = ''} = {}) =>
    `<button type="button" class="rc-exam-button${primary ? ' rc-exam-primary' : ''}" data-action="${action}" data-value="${esc(value)}" ${disabled ? 'disabled' : ''} ${attr}>${label}</button>`;
const opt = (value, label, selected) => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;
const questionPayload = item => ({prompt: item.prompt, options: item.options, answer: item.answer, kind: item.kind, marks: item.marks,
    difficulty: item.difficulty ?? 'intermediate', ...(item.teacherReviewed ? {teacherReviewed: true} : {})});
const scheduleInput = '<label>Exam date and time (IST)<input name="scheduled" type="datetime-local"></label>';
const newDraft = () => ({id: crypto.randomUUID(), subjectId: '', title: '', instructions: '', duration: 30, passing: 15, questions: []});
const allowed = row => row.data.status === 'Approved' && row.data.enrolmentStatus !== 'Cancelled' &&
    Boolean(row.data.admissionNumber && row.data.fullName);

function examWhatsAppLink(row, phone) {
    const instructions = row.instructions?.trim() || '';
    const message = [
        'Hello ' + row.name + ', your exam at Rehaan Computers is scheduled.',
        '', row.title + ' · ' + row.subject, 'Date and time: ' + examinationDateTime(row.scheduledAt),
        'Venue: Rehaan Computers, Charangam, Beerwah', 'Admission No.: ' + row.admission,
        'Duration: ' + row.duration + ' minutes · ' + row.questionCount + ' questions',
        'Marks: ' + row.total + ' total · ' + row.passing + ' to pass',
        instructions.length > 500 ? 'Instructions: See the exam notice.' : instructions ? 'Instructions: ' + instructions : ''
    ].filter((line, index) => index === 1 || line).join('\n');
    return studentWhatsAppURL(phone, message);
}

export function mountExams({host, app, current, request = examService(() => app.idToken())}) {
    const lifetime = new AbortController();
    const actor = app.identity()?.uid;
    const valid = () => current() && !lifetime.signal.aborted && app.identity()?.uid === actor;
    const call = (route, body) => request(route, body, lifetime.signal);
    const root = document.createElement('section');
    root.className = 'rc-exam rc-exam-admin';
    host.replaceChildren(root);
    const modal = document.createElement('dialog');
    modal.className = 'rc-exam rc-exam-modal';
    modal.setAttribute('aria-label', 'Exam editor');
    document.body.append(modal);

    let subjects = [], papers = [], attempts = [], imported = [], suggestions = [], shortfall = 0;
    let draft = newDraft(), selectedStudent = '', saved = false, dirty = false, fileName = '', paperId = '';
    let status = '', panel = 'builder', activeAttempt = null, suggestSequence = 0, actionBusy = false, loaded = false;
    let mix = 'mixed', count = 25, theory = 13, importPage = 0, aiAvailable = false;
    let marksPerQuestion = 1;
    let difficulty = 'prefer-hard';
    let reviewFindings = new WeakMap(), paperReviewStatus = '', paperReviewRun = 0, reviewScope = 'paper';
    let importBusy = false, reviewSession = 0, importBatch = false, importVersion = 0;
    const importedDraftQuestions = new Set();
    let bankSubject = '', bankPage = 0, bankRows = [], bankMore = false;
    const attemptIds = new Map();
    const paperTotal = () => draft.questions.reduce((sum, item) => sum + item.marks, 0);
    const usable = () => imported.filter(item => !item.issues.length);
    const bankQuotes = () => opt('', 'Choose a paper', paperId) + papers.slice(0, 5).map(row => opt(row.id, row.title, paperId)).join('');
    const eligibleStudents = () => app.snapshot().records.filter(allowed);
    const studentOptions = (rows, selected) => opt('', 'Choose a student', selected) +
        rows.map(row => opt(row.id, row.data.fullName + ' · ' + row.data.admissionNumber, selected)).join('');

    function markChanged() {
        if (saved) draft.id = crypto.randomUUID();
        dirty = true; saved = false;
    }

    function paperIssues(requireStudent = false) {
        const issues = [];
        if (requireStudent && !eligibleStudents().some(row => row.id === selectedStudent)) issues.push('Choose a student.');
        if (!draft.subjectId) issues.push('Choose a subject.');
        if (!draft.title.trim()) issues.push('Enter an exam title.');
        if (!Number.isInteger(draft.duration) || draft.duration < 1 || draft.duration > 240) issues.push('Set a time of 1–240 minutes.');
        if (!draft.questions.length) issues.push('Add at least one question.');
        else if (!Number.isInteger(draft.passing) || draft.passing < 1 || draft.passing > paperTotal()) {
            issues.push('Set passing marks from 1 to ' + paperTotal() + '.');
        }
        return issues;
    }

    function updateChecklist() {
        const node = root.querySelector('[data-start-check]');
        if (node) node.textContent = paperIssues(true).join(' ') || 'Ready to open on this desk.';
    }

    function notify(message, isError = false) {
        status = message;
        if (!valid()) return;
        const node = root.querySelector('[data-exam-status]');
        if (node) {
            node.textContent = message;
            node.classList.toggle('rc-exam-issues', isError);
        }
        const feedback = root.querySelector('[data-action-feedback]');
        if (feedback) {
            feedback.textContent = message;
            feedback.classList.toggle('rc-exam-issues', isError);
        }
    }

    async function run(action) {
        if (actionBusy || !valid()) return;
        actionBusy = true;
        const button = document.activeElement?.closest('button');
        if (button?.closest('.rc-exam-admin') || button?.closest('.rc-exam-modal')) button.disabled = true;
        try { await action(); }
        catch (error) { notify(error.message || 'The exam action could not be completed.', true); }
        finally {
            actionBusy = false;
            if (button?.isConnected) button.disabled = false;
        }
    }

    function resetImport() {
        importVersion++;
        imported = [];
        importPage = 0;
        importBatch = false;
        fileName = '';
        importedDraftQuestions.clear();
    }

    function editDraftQuestion(index, data) {
        if (importedDraftQuestions.delete(draft.questions[index])) importedDraftQuestions.add(data);
        const existing = draft.questions[index];
        const sameKey = ['prompt', 'options', 'answer'].every(field => JSON.stringify(existing[field]) === JSON.stringify(data[field]));
        if (existing.teacherReviewed && sameKey) data.teacherReviewed = true;
        if (!data.teacherReviewed && sameKey && reviewFindings.has(existing)) {
            reviewFindings.set(data, reviewFindings.get(existing));
        }
        draft.questions[index] = data;
        markChanged();
    }

    function importMarkup() {
        if (!importBatch) return '';
        const review = imported.filter(item => item.answerIssue);
        const formatting = imported.filter(item => item.formatIssues.length);
        const pageSize = 15;
        importPage = Math.min(importPage, Math.max(0, Math.ceil(imported.length / pageSize) - 1));
        return `<section aria-label="Imported questions"><h3>${esc(fileName || 'Pasted questions')}</h3>
            <div class="rc-exam-summary"><span>${imported.length} imported</span><span>${usable().length} ready</span>
            ${review.length ? btn('review-import-list', review.length + ' answers need review', {primary: true}) : '<span>0 answers need review</span>'}
            ${formatting.length ? btn('review-format-list', formatting.length + (formatting.length === 1 ? ' row needs a formatting fix' : ' rows need formatting fixes')) : ''}</div>
            <div class="rc-exam-table-scroll"><table class="rc-exam-table"><thead><tr><th>Row</th><th>Question</th><th>Difficulty</th><th>Status</th><th></th></tr></thead>
            <tbody>${imported.slice(importPage * pageSize, (importPage + 1) * pageSize).map(item => `<tr>
                <td>${item.row}</td><td>${esc(item.prompt || 'Missing question')}</td><td>${esc(questionLevel(item))}</td>
                <td class="${item.issues.length ? 'rc-exam-issues' : ''}">${esc(item.issues.join(' · ') || 'Ready')}</td>
                <td>${btn('review-import', 'Review answer', {value: item.row})}
                    ${item.formatIssues.length ? btn('format-import', 'Edit row', {value: item.row}) : ''}
                    ${btn('remove-import', 'Remove', {value: item.row})}</td></tr>`).join('')}</tbody></table></div>
            <div class="rc-exam-actions">${btn('page-prev', 'Previous rows', {disabled: importPage === 0})}
                <span>Page ${importPage + 1} of ${Math.max(1, Math.ceil(imported.length / pageSize))}</span>
                ${btn('page-next', 'Next rows', {disabled: (importPage + 1) * pageSize >= imported.length})}</div>
            <div class="rc-exam-actions">${btn('audit', 'Check marked answers', {disabled: !imported.some(item => !item.formatIssues.length && !markedAnswerIssue(item) && !item.teacherReviewed) || importBusy})}
                ${btn('use-import', 'Add ready questions to exam', {disabled: !usable().length || !draft.subjectId || importBusy})}
                ${btn('save-bank', 'Save ready questions to bank', {primary: true, disabled: !usable().length || !draft.subjectId || importBusy})}
                ${btn('clear-import', fileName ? 'Remove uploaded file' : 'Clear pasted questions', {attr: 'data-destructive', disabled: importBusy})}</div>
        </section>`;
    }

    function draftIssues() {
        const seen = new Set();
        return draft.questions.map((item, index) => {
            const prompt = key(item.prompt);
            const issues = rowIssues(item);
            if (prompt && seen.has(prompt)) issues.push('Duplicate question');
            seen.add(prompt);
            return {item, index, issues};
        });
    }

    const flaggedDraft = () => draftIssues().filter(row => reviewFindings.has(row.item));

    function showReview(scope) {
        reviewScope = scope;
        panel = 'review';
        render();
        root.querySelector('[data-review-heading]')?.focus();
    }

    function focusNextReview(openNextAnswer = false) {
        requestAnimationFrame(() => {
            if (panel !== 'review' || !valid() || modal.open) return;
            const next = root.querySelector('.rc-exam-flagged button');
            if (openNextAnswer && next && ['review-import', 'review-draft-question'].includes(next.dataset.action)) {
                next.click();
                return;
            }
            (next || root.querySelector('[data-review-heading]'))?.focus();
        });
    }

    function reviewMarkup() {
        const rows = draftIssues();
        const flagged = flaggedDraft();
        const formatting = reviewScope === 'format';
        const reviewingImport = reviewScope !== 'paper';
        const imports = imported.filter(item => formatting ? item.formatIssues.length : item.answerIssue);
        const itemMarkup = ({item, index, issues}) => {
            const finding = reviewFindings.get(item);
            return `<li><div><strong>${index + 1}. ${esc(item.prompt || 'Missing question')}</strong>
                <small>${esc(questionLevel(item))} · Marked answer ${letters[item.answer] || '—'}</small>
                ${issues.length ? `<small class="rc-exam-issues">${esc(issues.join(' · '))}</small>` : ''}
                ${finding ? `<small class="rc-exam-issues">${esc(finding.explanation)}${Number.isInteger(finding.answer) ? ' Suggested key: ' + letters[finding.answer] + '.' : ''}</small>` : ''}</div>
                ${btn('review-draft-question', 'Review answer', {value: index})}</li>`;
        };
        const remaining = reviewingImport ? imports.length : flagged.length;
        return `<section class="rc-exam-card rc-exam-review-workbench"><div class="rc-exam-admin-head">
            <div><h3 tabindex="-1" data-review-heading>${formatting ? 'Fix uploaded rows' : reviewingImport ? 'Review uploaded answers' : 'Review exam answers'}</h3>
            <p class="rc-exam-muted">${esc(reviewingImport ? fileName || 'Pasted questions' : draft.title || 'Untitled paper')}</p></div>
            <div class="rc-exam-actions">${btn('builder', 'Back to exam')}
                ${reviewingImport ? '' : btn('review-paper', 'Check unconfirmed answers', {primary: true})}</div></div>
            <div class="rc-exam-summary"><strong>${remaining} ${formatting ? (remaining === 1 ? 'row needs a formatting fix' : 'rows need formatting fixes') : (remaining === 1 ? 'answer needs review' : 'answers need review')}</strong></div>
            ${reviewingImport ? imports.length ? `<ul class="rc-exam-list rc-exam-flagged">
                ${imports.map(item => `<li><div><strong>Row ${item.row}. ${esc(item.prompt || 'Missing question')}</strong>
                    <small class="rc-exam-issues">${esc(formatting ? item.formatIssues.join(' · ') : item.answerIssue)}</small></div>
                    ${btn(formatting ? 'format-import' : 'review-import', formatting ? 'Edit row' : 'Review answer', {value: item.row})}
                    ${btn('remove-import', 'Remove', {value: item.row})}</li>`).join('')}</ul>` : (formatting ? '<p>No formatting issues remain.</p>' : '<p>No uploaded answers need review.</p>') :
                `<p class="rc-exam-muted" role="status" data-review-status>${esc(paperReviewStatus)}</p>
                ${flagged.length ? `<ul class="rc-exam-list rc-exam-flagged">${flagged.map(itemMarkup).join('')}</ul>` : '<p>No exam questions currently flagged.</p>'}
                ${rows.length ? `<details><summary>All exam questions (${rows.length})</summary><ul class="rc-exam-list">${rows.map(itemMarkup).join('')}</ul></details>` : ''}`}
        </section>`;
    }

    async function reviewPaper() {
        const ticket = ++paperReviewRun;
        panel = 'review'; reviewScope = 'paper'; status = ''; reviewFindings = new WeakMap();
        const rows = draftIssues().filter(row => !row.issues.length && !row.item.teacherReviewed);
        const subjectId = draft.subjectId;
        paperReviewStatus = rows.length ? 'Checking marked answers…' : 'There are no complete, unconfirmed answer keys to check.';
        showReview('paper');
        if (!rows.length || !subjectId) return;
        const currentReview = () => valid() && panel === 'review' && reviewScope === 'paper' && ticket === paperReviewRun;
        let unchecked = 0;
        for (let i = 0; i < rows.length; i += 12) {
            const entries = rows.slice(i, i + 12);
            const byRow = new Map(entries.map(({item, index}) => [index + 2, item]));
            const batch = entries.map(({item, index}) => ({...questionPayload(item), row: index + 2}));
            try {
                const result = await call('/admin/check-keys', {subjectId, questions: batch});
                if (!currentReview()) return;
                for (const finding of result.issues) {
                    const item = byRow.get(finding.row);
                    if (item && !item.teacherReviewed && finding.source === 'reference') reviewFindings.set(item, finding);
                }
                unchecked += result.uncheckedRows?.length || 0;
            } catch {
                if (!currentReview()) return;
                unchecked += entries.length;
            }
            paperReviewStatus = 'Reviewed ' + Math.min(rows.length, i + 12) + ' of ' + rows.length + ' complete questions.';
            root.querySelector('[data-review-status]').textContent = paperReviewStatus;
        }
        paperReviewStatus = unchecked ?
            unchecked + (unchecked === 1 ? ' answer could not be verified against a reference and was left as entered.' : ' answers could not be verified against a reference and were left as entered.') :
            'Answer check complete. Only answers that differ from a matching reference are flagged.';
        render();
    }

    function paperMarkup() {
        return `<section class="rc-exam-card"><h3>Exam setup</h3>
            <div class="rc-exam-row"><label>Student<select data-draft="student">${studentOptions(eligibleStudents(), selectedStudent)}</select></label>
            <label>Subject<select data-draft="subjectId">${opt('', 'Choose a subject', draft.subjectId)}
                ${subjects.map(row => opt(row.id, row.name, draft.subjectId)).join('')}</select></label></div>
            <div class="rc-exam-actions">${btn('add-subject', 'Add subject')}${btn('rename-subject', 'Rename subject', {disabled: !draft.subjectId})}</div>
            <div class="rc-exam-row"><label>Exam title<input data-draft="title" maxlength="120" value="${esc(draft.title)}"></label>
                <label>Total time (minutes)<input data-draft="duration" type="number" min="1" max="240" value="${draft.duration}" aria-describedby="rc-exam-duration-hint"><small id="rc-exam-duration-hint">Includes final review time.</small></label>
                <label>Passing marks<input data-draft="passing" type="number" min="1" max="10000" value="${draft.passing}"></label></div>
            <label>Instructions for this exam<textarea data-draft="instructions" maxlength="4000" placeholder="Explain the conditions students need to read before beginning.">${esc(draft.instructions)}</textarea></label>
            <div class="rc-exam-actions"><label>Saved paper<select data-draft="paperId">${bankQuotes()}</select></label>
                ${btn('load-paper', 'Open saved paper', {disabled: !paperId})}
                ${btn('review-saved', 'Review saved exam', {disabled: !paperId})}
                ${btn('assign-saved', 'Open saved paper on this desk', {disabled: !paperId})}
                ${btn('copy-saved', 'Copy saved paper', {disabled: !paperId})}
                ${btn('delete-paper', 'Delete saved exam', {disabled: !paperId, attr: 'data-destructive'})}</div>
        </section>`;
    }

    function builder() {
        return `${paperMarkup()}
        <section class="rc-exam-card"><h3>Auto-Suggest Questions</h3>
            <div class="rc-exam-row"><label>Number of questions<input type="number" min="1" max="100" value="${count}" data-draft="count"></label>
            <label>Question type<select data-draft="mix">${opt('theory', 'Theory', mix)}${opt('practical', 'Practical', mix)}${opt('mixed', 'Mixed', mix)}</select></label>
            <label>Difficulty preference<select data-draft="difficulty">${opt('prefer-hard', 'Prioritise hard', difficulty)}
                ${opt('any', 'All levels', difficulty)}${Object.entries(levels).map(([value, label]) => opt(value, label + ' only', difficulty)).join('')}</select></label>
            ${mix === 'mixed' ? `<label>Theory questions<input type="number" min="0" max="${count}" value="${theory}" data-draft="theory"></label>
                <div><span>Practical questions</span><p data-practical-count>${count - theory}</p></div>` : ''}</div>
            <div class="rc-exam-actions">${btn('suggest', 'Find questions', {primary: true, disabled: !draft.subjectId})}
            ${btn('generate', 'Draft missing questions', {disabled: !draft.subjectId || !aiAvailable})}
            ${btn('use-suggestions', 'Add all suggestions', {disabled: !suggestions.length})}</div>
            <p class="rc-exam-muted">Review generated questions and answer keys before adding them to an exam.</p>
            ${shortfall ? `<p class="rc-exam-muted">${shortfall} more questions needed for this mix.</p>` : ''}
            ${suggestions.length ? `<ul class="rc-exam-list">${suggestions.map((item, i) => `<li><span><strong>${esc(item.prompt)}</strong>
                <small>${esc(questionLevel(item))} · ${esc(item.kind)} · ${esc(item.source)} · ${item.marks} mark(s)</small></span>${btn('use-one', 'Add', {value: i})}</li>`).join('')}</ul>` : ''}
        </section>
        <section class="rc-exam-card"><h3>Upload questions</h3>
            <label>Question file<input type="file" data-exam-file></label>
            <p class="rc-exam-muted">Excel, CSV, Word, PDF, text or scans. For True/False, use True in A and False in B, and leave C and D blank. Files up to 10 MB.</p>
            <details><summary>Paste questions</summary><label>Questions<textarea data-exam-paste placeholder="Question 1: …&#10;A. …&#10;B. …&#10;C. …&#10;D. …&#10;Answer: B"></textarea></label>
                ${btn('paste', 'Preview pasted questions')}</details>${importMarkup()}
        </section>
        <section class="rc-exam-card"><h3>Exam questions</h3>
            <div class="rc-exam-actions"><label>Marks per question<input type="number" min="1" max="100" value="${marksPerQuestion}" data-marks-per-question></label>
                ${btn('apply-marks', 'Apply marks to all questions', {disabled: !draft.questions.length})}</div>
            <div class="rc-exam-summary"><span>${draft.questions.length} questions</span><span>${paperTotal()} total marks</span>
                ${flaggedDraft().length ? btn('review-flagged', flaggedDraft().length + ' need review', {primary: true}) : ''}</div>
            ${draft.questions.length ? `<ol class="rc-exam-list">${draft.questions.map((item, i) => `<li><span><strong>${i + 1}. ${esc(item.prompt)}</strong>
                <small>${esc(questionLevel(item))} · ${esc(item.kind)} · ${item.marks} mark(s)</small></span>
                <div class="rc-exam-actions">${btn('edit-question', 'Edit', {value: i})}${btn('remove-question', 'Delete question', {value: i, attr: 'data-destructive'})}</div></li>`).join('')}</ol>` : ''}
            <p class="rc-exam-muted" data-start-check>${esc(paperIssues(true).join(' ') || 'Ready to open on this desk.')}</p>
            <p class="rc-exam-feedback" role="status" data-action-feedback>${esc(status)}</p>
            <div class="rc-exam-actions">${btn('add-question', 'Add question')}
                ${btn('copy-to-quiz', 'Copy to Quiz Centre', {disabled: !draft.questions.some(item => item.options.length === 4)})}
                ${btn('clear-questions', 'Clear all exam questions', {disabled: !draft.questions.length, attr: 'data-destructive'})}
                ${btn('review-paper', 'Review exam questions')}${btn('save-paper', saved ? 'Paper saved' : 'Save paper', {disabled: saved})}
                ${btn('schedule-draft', 'Schedule exam')}
                ${btn('assign', 'Assign & Open on This Desk', {primary: true})}</div>
        </section>`;
    }

    function bankMarkup() {
        return `<section class="rc-exam-card"><h3>Saved questions</h3>
            <label>Question bank subject<select data-bank-subject>${opt('', 'Choose a subject', bankSubject)}
                ${subjects.map(row => opt(row.id, row.name, bankSubject)).join('')}</select></label>
            ${!bankSubject ? '<p>Select a subject to view its question bank.</p>' : bankRows.length ?
                `<ul class="rc-exam-list">${bankRows.map(row => `<li><span><strong>${esc(row.prompt)}</strong>
                    <small>${esc(questionLevel(row))} · ${esc(row.kind)} · Answer ${letters[row.answer]}</small></span>
                    ${btn('delete-bank-question', 'Delete bank question', {value: row.id, attr: 'data-destructive'})}</li>`).join('')}</ul>` :
                '<p>No saved questions for this subject.</p>'}
            ${bankSubject ? `<div class="rc-exam-actions">${btn('bank-prev', 'Previous questions', {disabled: !bankPage})}
                ${btn('bank-next', 'Next questions', {disabled: !bankMore})}</div>` : ''}
        </section>`;
    }

    function attemptMarkup() {
        const row = activeAttempt;
        const notice = row?.scheduledAt && row.state !== 'cancelled';
        const phone = notice ? app.snapshot().records.find(record => record.id === row.applicationId)?.data.phone : null;
        const whatsapp = notice ? examWhatsAppLink(row, phone) : null;
        return `<section class="rc-exam-card"><div class="rc-exam-admin-head"><h3>Exam attempts</h3>${btn('refresh-attempts', 'Refresh')}</div>
        ${attempts.length ? `<ul class="rc-exam-list">${attempts.map(item => `<li><span><strong>${esc(item.name)} · ${esc(item.title)}</strong>
            <small>${esc(item.state === 'assigned' && item.scheduledAt ? 'Scheduled · ' + examinationDateTime(item.scheduledAt) :
                item.reason === 'student_cancelled' ? 'Cancelled by student' : statuses[item.state])} · ${item.answered} of ${item.questionCount} answered${item.result ? ' · ' + item.result.score + ' / ' + item.total : ''}</small>
            </span>${btn('open-attempt', 'Open', {value: item.id})}</li>`).join('')}</ul>` : '<p>No assigned exams yet.</p>'}
        </section>${row ? `<section class="rc-exam-card"><div class="rc-exam-admin-head"><div><h3>${esc(row.title)}</h3>
        <p>${esc(row.name)} · ${esc(row.admission)} · ${esc(statuses[row.state])}</p></div><span>${examinationDate(row.submittedAt || row.assignedAt)}</span></div>
        <dl class="rc-exam-stats"><div><dt>Score</dt><dd>${row.result ? row.result.score + ' / ' + row.total : '—'}</dd></div>
        <div><dt>Passing marks</dt><dd>${row.passing} / ${row.total}</dd></div><div><dt>Answered</dt><dd>${row.answered} / ${row.questionCount}</dd></div>
        <div><dt>Outcome</dt><dd>${row.result ? row.result.passed ? 'Passed' : 'Below passing marks' : 'Pending'}</dd></div></dl>
        ${row.review?.length ? `<div class="rc-exam-table-scroll"><table class="rc-exam-table"><thead><tr><th>Question</th><th>Student answer</th><th>Correct answer</th><th>Marks</th></tr></thead>
        <tbody>${row.review.map(item => `<tr><td>${esc(item.prompt)}</td><td>${item.studentAnswer === null ? 'Unanswered' : esc(item.options[item.studentAnswer])}</td>
            <td>${esc(item.options[item.answer])}</td><td>${item.earned} / ${item.marks}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <div class="rc-exam-actions">${row.state === 'submitted' ? btn('release', 'Release Result', {primary: true}) : ''}
            ${notice ? btn('exam-notice', 'Download exam notice PNG') : ''}
            ${notice && row.state === 'assigned' && row.portalNotice !== 'sent' ? btn('portal-notice',
                row.portalNotice === 'failed' ? 'Retry portal notice' : 'Send portal notice') : ''}
            ${whatsapp ? `<a class="rc-exam-button rc-exam-whatsapp" href="${esc(whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp student</a>` : ''}
            ${row.state === 'released' ? btn('result-image', 'Result Image') + (row.portalNotice === 'sent' ? '' : btn('portal-notice', 'Send result alert')) : ''}
            ${row.state === 'released' && row.result?.passed ? btn('certificate', row.result.certificateId ? 'Download Certificate' : 'Issue Certificate') : ''}
            ${row.paperId && !row.paperDeleted ? btn('assign-again', 'Assign to another student') + btn('copy-attempt', 'Copy paper') : ''}
            ${!row.paperDeleted && ['submitted', 'released'].includes(row.state) ? btn('retake', 'Allow Retake', {disabled: attempts.some(item => item.retakeOf === row.id)}) : ''}
            ${['submitted', 'released', 'cancelled'].includes(row.state) ? btn('delete-attempt', 'Delete attempt', {attr: 'data-destructive'}) : ''}
            ${row.state === 'assigned' ? btn('resume-desk', 'Open on this desk') + btn('cancel', 'Withdraw assignment') : ''}
            ${row.state === 'started' && row.onDesk ? btn('resume-desk', 'Resume on this desk') : ''}</div>
            ${notice && !whatsapp ? '<p class="rc-exam-muted">Add a valid mobile number to this student’s admission record to open their WhatsApp chat.</p>' : ''}</section>` : ''}`;
    }

    function render() {
        if (!valid()) return;
        root.innerHTML = `<header class="rc-exam-admin-head"><h2>Examination Centre</h2><div class="rc-exam-actions">
            ${btn('builder', 'Create exam', {attr: 'aria-pressed="' + (panel === 'builder') + '"'})}
            ${btn('bank', 'Question Bank', {attr: 'aria-pressed="' + (panel === 'bank') + '"'})}
            ${btn('attempts', 'Submitted attempts', {attr: 'aria-pressed="' + (panel === 'attempts') + '"'})}</div></header>
            <p role="status" data-exam-status>${esc(status)}</p>
            <div data-admin-content>${!examEnabled ? '<p>The exam service is awaiting setup.</p>' : !loaded ?
                btn('retry-load', 'Load exams') : panel === 'builder' ? builder() :
                    panel === 'bank' ? bankMarkup() : panel === 'review' ? reviewMarkup() : attemptMarkup()}</div>`;
    }

    async function refreshPapers() {
        papers = (await call('/admin/papers')).papers;
    }

    async function loadBank(subject, page) {
        const data = subject ? await call('/admin/bank/list', {subjectId: subject, page}) : {questions: [], more: false};
        if (!valid() || panel !== 'bank') return;
        bankSubject = subject; bankPage = page; bankRows = data.questions; bankMore = data.more;
        render();
    }

    async function initialize() {
        if (!examEnabled) return render();
        notify('Loading the exam workspace…');
        try {
            const [directory] = await Promise.all([call('/admin/subjects'), refreshPapers()]);
            if (!valid()) return;
            subjects = directory.subjects;
            loaded = true; status = ''; render();
        } catch (error) { notify(error.message, true); }
    }

    function setDraft(field, input) {
        if (field === 'student' || field === 'paperId' || ['mix', 'difficulty', 'count', 'theory'].includes(field)) {
            if (field === 'student') {
                selectedStudent = input.value;
                updateChecklist();
            } else if (field === 'paperId') {
                paperId = input.value;
                for (const action of ['load-paper', 'review-saved', 'assign-saved', 'copy-saved', 'delete-paper']) {
                    root.querySelector('[data-action=' + action + ']').disabled = !paperId;
                }
            } else if (field === 'mix') { mix = input.value; render(); }
            else if (field === 'difficulty') {
                difficulty = input.value; suggestions = []; shortfall = 0; render();
                if (draft.subjectId) void refreshSuggestions(false);
            }
            else {
                const value = Number(input.value);
                if (!Number.isInteger(value) || value < (field === 'count' ? 1 : 0) || value > (field === 'count' ? 100 : count)) return;
                if (field === 'count') {
                    count = value; theory = Math.min(count, theory);
                    const theoryInput = root.querySelector('[data-draft=theory]');
                    if (theoryInput) { theoryInput.max = count; theoryInput.value = theory; }
                } else theory = value;
                const output = root.querySelector('[data-practical-count]');
                if (output) output.textContent = String(count - theory);
            }
            return;
        }
        if (field === 'subjectId') {
            if ((draft.questions.length || imported.length) && !confirm('Change subject and clear this paper’s selected and imported questions?')) {
                input.value = draft.subjectId;
                return;
            }
            const previousSubject = subjects.find(row => row.id === draft.subjectId)?.name;
            draft.subjectId = input.value;
            if (!draft.title || draft.title === previousSubject + ' Examination') {
                const next = subjects.find(row => row.id === draft.subjectId)?.name;
                draft.title = next ? next + ' Examination' : '';
            }
            draft.questions = []; resetImport(); suggestions = []; shortfall = 0;
            markChanged(); render();
            if (draft.subjectId) void refreshSuggestions(false);
            return;
        }
        draft[field] = ['duration', 'passing'].includes(field) ? Number(input.value) : input.value;
        markChanged();
        updateChecklist();
        const save = root.querySelector('[data-action=save-paper]');
        if (save) { save.disabled = false; save.textContent = 'Save paper'; }
    }

    async function refreshSuggestions(generate) {
        const subjectId = draft.subjectId;
        if (!subjectId) return;
        const sequence = ++suggestSequence;
        notify(generate ? 'Drafting questions for your review…' : 'Finding questions for this subject…');
        try {
            const theoryCount = mix === 'theory' ? count : mix === 'practical' ? 0 : theory;
            const existing = draft.questions.map(item => item.prompt);
            const data = await call('/admin/suggest', {subjectId, count, theory: theoryCount, generate, existing, difficulty});
            if (!valid() || sequence !== suggestSequence || draft.subjectId !== subjectId) return;
            aiAvailable = data.generationAvailable;
            const currentPrompts = new Set(draft.questions.map(item => key(item.prompt)));
            suggestions = data.questions.filter(item => !currentPrompts.has(key(item.prompt)));
            shortfall = data.remaining.theory + data.remaining.practical;
            status = data.generationFailed ? 'AI drafting is temporarily unavailable. Saved and built-in matches are shown when available.' :
                suggestions.length ? '' : 'No matching questions for this subject and mix.';
            render();
        } catch (error) {
            if (sequence === suggestSequence && draft.subjectId === subjectId) notify(error.message, true);
        }
    }

    function appendQuestions(input, useDefaultMarks = false, fromImport = false) {
        const seen = new Set(draft.questions.map(item => key(item.prompt)));
        let added = 0;
        for (const item of input) {
            if (draft.questions.length === 100 || seen.has(key(item.prompt))) continue;
            seen.add(key(item.prompt));
            const question = questionPayload(useDefaultMarks ? {...item, marks: marksPerQuestion} : item);
            draft.questions.push(question);
            if (fromImport) importedDraftQuestions.add(question);
            added++;
        }
        if (added) {
            suggestions = suggestions.filter(item => !seen.has(key(item.prompt)));
            markChanged();
        }
        status = added + ' question(s) added to the exam.';
        render();
    }

    function updateImportIssues() {
        const seen = new Set();
        for (const item of imported) {
            const normalized = key(item.prompt);
            const duplicate = normalized && seen.has(normalized);
            const invalidKey = markedAnswerIssue(item);
            item.formatIssues = rowIssues(item).filter(issue => issue !== invalidKey);
            if (duplicate) item.formatIssues.push('Duplicate question');
            item.answerIssue = invalidKey || item.suspect || '';
            item.issues = [...item.formatIssues, ...(item.answerIssue ? [item.answerIssue] : [])];
            if (normalized) seen.add(normalized);
        }
    }

    async function readImport(file, text) {
        if (importBusy || !valid()) return;
        const version = importVersion;
        importBusy = true;
        notify('Reading questions…');
        try {
            const module = await import('../exams/import.mjs?v=true-false-v1');
            const rows = file ? await module.importQuestions(file) : module.parseText(text);
            if (!valid() || version !== importVersion) return;
            resetImport();
            imported = rows; updateImportIssues(); importBatch = true; fileName = file?.name || '';
            importBusy = false;
            status = imported.length + ' rows ready to preview.'; render();
        } catch (error) { notify(error.message, true); }
        finally { importBusy = false; }
    }

    function closeEditor() {
        reviewSession++; modal.close(); modal.replaceChildren();
    }

    async function openOnDesk(id, studentId) {
        if (!eligibleStudents().some(row => row.id === studentId)) {
            throw Error('Choose a student with an approved, active admission.');
        }
        const sessionKey = id + ':' + studentId;
        let session = attemptIds.get(sessionKey);
        if (!session) {
            const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
            session = {id: crypto.randomUUID(), token};
            attemptIds.set(sessionKey, session);
        }
        try { sessionStorage.setItem(deskSessionKey, JSON.stringify(session)); }
        catch { throw Error('This browser has blocked session storage. Allow it before starting an exam.'); }
        try {
            const opened = await call('/admin/desk/open', {id: session.id, paperId: id, applicationId: studentId, deskToken: session.token});
            if (!valid()) return;
            sessionStorage.setItem(deskSessionKey, JSON.stringify({id: opened.id, token: session.token}));
            await app.lockForExam();
            location.replace('/exam-desk.html');
        } catch (error) {
            sessionStorage.removeItem(deskSessionKey);
            if (error.status === 409) attemptIds.delete(sessionKey);
            throw error;
        }
    }

    async function saveCurrentPaper() {
        const paper = structuredClone(draft);
        if (saved) return paper;
        await call('/admin/papers', paper);
        if (!valid()) return null;
        if (JSON.stringify(paper) !== JSON.stringify(draft)) {
            draft.id = crypto.randomUUID();
            throw Error('The paper changed while saving. Check the latest edits and try again.');
        }
        saved = true; dirty = false;
        return paper;
    }

    async function scheduleExam(paper, studentId, input) {
        const scheduledAt = Date.parse(input + ':00+05:30');
        if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input) || !Number.isSafeInteger(scheduledAt)) {
            throw Error('Choose the exam date and time in IST.');
        }
        const key = ['schedule', paper.id, studentId, scheduledAt].join(':');
        if (!attemptIds.has(key)) attemptIds.set(key, crypto.randomUUID());
        const attempt = await call('/admin/schedule', {id: attemptIds.get(key), paperId: paper.id, applicationId: studentId, scheduledAt});
        if (!valid()) return;
        closeEditor();
        panel = 'attempts'; activeAttempt = attempt;
        attempts = [attempt, ...attempts.filter(row => row.id !== attempt.id)];
        status = 'Exam scheduled. ' + (portalNoticeMessages[attempt.portalNotice] || 'Download the exam notice for this student.');
        render();
        try {
            const latest = (await call('/admin/attempts')).attempts;
            if (valid() && panel === 'attempts' && activeAttempt?.id === attempt.id) {
                attempts = latest;
                render();
            }
        } catch { /* The schedule and notice are already available. */ }
    }

    function assignmentEditor(paper, excludeAdmission, scheduleOnly = false) {
        const rows = eligibleStudents().filter(row => row.data.admissionNumber !== excludeAdmission);
        modal.innerHTML = `<form><h2>${scheduleOnly ? 'Schedule exam' : 'Open saved paper on this desk'}</h2><p>${esc(paper.title)}</p>
            <label>Student<select name="student" required>${studentOptions(rows, selectedStudent)}</select></label>
            ${scheduleInput}
            <p role="status" data-modal-status>${rows.length ? '' : 'No eligible students found.'}</p>
            <div class="rc-exam-actions">${btn('editor-cancel', 'Cancel')}
                ${scheduleOnly ? '' : `<button type="submit" value="open" class="rc-exam-button rc-exam-primary" ${rows.length ? '' : 'disabled'}>Assign &amp; Open on This Desk</button>`}
                <button type="submit" value="schedule" class="rc-exam-button ${scheduleOnly ? 'rc-exam-primary' : ''}" ${rows.length ? '' : 'disabled'}>Schedule exam</button></div></form>`;
        modal.querySelector('form').onsubmit = async event => {
            event.preventDefault();
            const form = event.currentTarget;
            const submit = event.submitter || form.querySelector('[type=submit]');
            if (submit.disabled) return;
            const buttons = Array.from(form.querySelectorAll('[type=submit]'));
            buttons.forEach(button => { button.disabled = true; });
            try {
                const student = form.elements.student.value;
                if (submit.value === 'schedule') {
                    const date = form.elements.scheduled.value;
                    if (!date) throw Error('Choose the exam date and time in IST.');
                    form.querySelector('[data-modal-status]').textContent = 'Scheduling the exam…';
                    const currentPaper = scheduleOnly ? await saveCurrentPaper() : paper;
                    if (currentPaper) await scheduleExam(currentPaper, student, date);
                } else {
                    form.querySelector('[data-modal-status]').textContent = 'Opening the exam on this desk…';
                    await openOnDesk(paper.id, student);
                }
            } catch (error) {
                if (form.isConnected) form.querySelector('[data-modal-status]').textContent = error.message;
                else notify(error.message, true);
            } finally { if (form.isConnected) buttons.forEach(button => { button.disabled = false; }); }
        };
        modal.showModal();
    }

    async function loadPaper(id, copy = false) {
        if (!id || (dirty && !confirm('Discard your unsaved paper edits?'))) return false;
        const data = await call('/admin/papers/' + id);
        if (!valid()) return false;
        paperReviewStatus = '';
        draft = copy ? {...data, id: crypto.randomUUID(), title: data.title.slice(0, 113) + ' (copy)'} : data;
        const firstMark = draft.questions[0]?.marks;
        marksPerQuestion = draft.questions.every(item => item.marks === firstMark) ? firstMark || 1 : 1;
        saved = !copy; dirty = copy;
        if (copy) selectedStudent = '';
        paperId = id; resetImport(); suggestions = []; shortfall = 0; panel = 'builder';
        status = copy ? 'Paper copied. Edit it and save it as a new paper.' : 'Saved paper opened.';
        render();
        return true;
    }

    function quizCopyEditor() {
        const name = subjects.find(item => item.id === draft.subjectId)?.name;
        const quizProgramKey = value => (value || '').toLowerCase().replace(/microsoft/g, 'ms').replace(/[^a-z0-9]/g, '').replace(/^ms/, '');
        const selected = studentPrograms.find(program => quizProgramKey(program) === quizProgramKey(name));
        const eligible = draft.questions.map((item, index) => ({item, number: index + 1}))
            .filter(({item}) => item.options.length === 4);
        if (!eligible.length) return;
        const questions = eligible.map(({item}) => questionPayload(item));
        const ignored = draft.questions.length - questions.length;
        modal.innerHTML = `<form><h2>Copy questions to Quiz Centre</h2>
            <p>Copy ${questions.length} question(s) as drafts. Add feedback explanations in Quiz Centre before approving them.</p>
            ${ignored ? `<p>${ignored} True/False question(s) will stay in the exam.</p>` : ''}
            <label>Quiz subject<select name="program" required>${opt('', 'Choose a subject', '')}
                ${studentPrograms.map(program => opt(program, programLabel(program), selected)).join('')}</select></label>
            <p role="status" data-modal-status></p><div class="rc-exam-actions">${btn('editor-cancel', 'Cancel')}
                <button type="submit" class="rc-exam-button rc-exam-primary">Copy questions</button></div></form>`;
        modal.querySelector('form').onsubmit = async event => {
            event.preventDefault();
            const form = event.currentTarget;
            const submit = form.querySelector('[type=submit]');
            if (submit.disabled) return;
            submit.disabled = true;
            try {
                const result = await reviewRequest('/admin/questions/import-exam', await app.idToken(), {
                    method: 'POST', body: {program: form.elements.program.value, questions}
                });
                if (!valid() || !modal.open || !form.isConnected) return;
                closeEditor();
                notify(result.imported + ' copied to Quiz Centre as drafts. ' + result.duplicates + ' already in the bank.' +
                    (result.skipped.length ? ' Check exam question(s) ' + result.skipped.map(number => eligible[number - 1]?.number ?? number).join(', ') + ' for quiz length and format limits.' : ''));
            } catch (error) {
                if (form.isConnected) form.querySelector('[data-modal-status]').textContent = error.message;
            } finally { if (form.isConnected) submit.disabled = false; }
        };
        modal.showModal();
    }

    function subjectEditor(rename) {
        const subject = rename ? subjects.find(item => item.id === draft.subjectId) : null;
        modal.innerHTML = `<form><h2>${rename ? 'Rename subject' : 'Add subject'}</h2>
            <label>Subject name<input name="name" required maxlength="80" value="${esc(subject?.name || '')}"></label>
            <p role="status" data-modal-status></p><div class="rc-exam-actions">${btn('editor-cancel', 'Cancel')}
                <button type="submit" class="rc-exam-button rc-exam-primary">Save subject</button></div></form>`;
        modal.querySelector('form').onsubmit = async event => {
            event.preventDefault();
            const form = event.currentTarget;
            const submit = form.querySelector('[type=submit]');
            if (submit.disabled) return;
            submit.disabled = true;
            try {
                const item = await call('/admin/subjects', {id: subject?.id || crypto.randomUUID(), name: form.elements.name.value});
                if (!valid() || !modal.open || !form.isConnected) return;
                subjects = [...subjects.filter(row => row.id !== item.id), item].sort((a, b) => a.name.localeCompare(b.name));
                if (!draft.subjectId) { draft.subjectId = item.id; draft.title ||= item.name + ' Examination'; markChanged(); }
                closeEditor(); render(); void refreshSuggestions(false);
            } catch (error) {
                if (form.isConnected) form.querySelector('[data-modal-status]').textContent = error.message;
            } finally { if (form.isConnected) submit.disabled = false; }
        };
        modal.showModal();
    }

    function confirmMarkedAnswer(item, explanation, onConfirm) {
        modal.innerHTML = `<form><h2>Review marked answer</h2>
            <p><strong>${esc(item.prompt || 'Untitled question')}</strong></p>
            ${explanation ? `<p class="rc-exam-issues">${esc(explanation)}</p>` : ''}
            <label>Correct answer<select name="answer" required>
                ${opt('', 'Choose one option', Number.isInteger(item.answer) ? String(item.answer) : '')}
                ${letters.map((letter, i) => item.options[i]?.trim() ?
                    opt(String(i), letter + '. ' + item.options[i], String(item.answer)) : '').join('')}
            </select></label>
            <div class="rc-exam-actions">${btn('editor-cancel', 'Cancel')}
                <button type="submit" class="rc-exam-button rc-exam-primary">Save and confirm answer</button></div></form>`;
        modal.querySelector('form').onsubmit = event => {
            event.preventDefault();
            const value = event.currentTarget.elements.answer.value;
            if (value === '' || !item.options[Number(value)]?.trim()) return;
            onConfirm(Number(value));
            closeEditor(); render(); focusNextReview(true);
        };
        modal.showModal();
    }

    function questionEditor(item, onSave, {formatOnly = false, validate} = {}) {
        const sequence = ++reviewSession;
        let suggestion = null;
        modal.innerHTML = `<form novalidate><h2>${formatOnly ? 'Fix imported question' : item.issues?.length ? 'Review question' : 'Edit exam question'}</h2>
            ${item.issues?.length ? `<p class="rc-exam-issues" data-format-notes>${esc(item.issues.join(' · '))}</p>` : ''}
            <label>Question<textarea name="prompt" maxlength="1200" required>${esc(item.prompt)}</textarea></label>
            <label>Question format<select name="format">
                ${opt('mcq', 'Four options', item.options.length === 2 ? 'binary' : 'mcq')}
                ${opt('binary', 'True / False', item.options.length === 2 ? 'binary' : 'mcq')}
            </select></label>
            <div class="rc-exam-row" data-editor-options></div>
            <div class="rc-exam-row"><label>Correct answer<select name="answer" required></select></label>
            <label>Marks<input name="marks" type="number" min="1" max="100" required value="${Number.isFinite(item.marks) ? item.marks : ''}"></label>
            <label>Type<select name="kind">${kinds.map(kind => opt(kind, kind === 'theory' ? 'Theory' : 'Practical', item.kind)).join('')}</select></label>
            <label>Difficulty<select name="difficulty" aria-label="Difficulty">${Object.entries(levels).map(([level, label]) =>
                opt(level, label, Object.hasOwn(levels, item.difficulty) ? item.difficulty : 'intermediate')).join('')}</select></label></div>
            <div data-suggestion hidden></div><p role="status" data-modal-status></p>
            <div class="rc-exam-actions">${btn('editor-cancel', 'Cancel')}${btn('editor-suggest', 'Suggest a fix', {disabled: !draft.subjectId})}
            <button type="submit" class="rc-exam-button rc-exam-primary">${formatOnly ? 'Save formatting fix' : 'Save question'}</button></div></form>`;
        const form = modal.querySelector('form');
        const format = form.elements.format;
        const optionFields = form.querySelector('[data-editor-options]');
        let multipleChoices = item.options.length === 4 ? [...item.options] : ['', '', '', ''];
        const binary = () => format.value === 'binary';
        const readChoices = () => binary() ? ['True', 'False'] :
            letters.map((_, i) => form.elements['option' + i].value.trim());
        function renderChoices(answer = null) {
            optionFields.hidden = binary();
            optionFields.innerHTML = binary() ? '' : letters.map((label, i) =>
                `<label>Option ${label}<input name="option${i}" maxlength="350" required value="${esc(multipleChoices[i])}"></label>`).join('');
            const answers = binary() ? ['True', 'False'] : letters;
            form.elements.answer.innerHTML = opt('', 'Choose an answer', String(answer ?? '')) +
                answers.map((label, i) => opt(String(i), label, String(answer ?? ''))).join('');
        }
        renderChoices(item.answer);
        format.addEventListener('change', () => {
            if (binary()) multipleChoices = letters.map((_, i) => form.elements['option' + i].value.trim());
            renderChoices();
        });
        const read = () => ({prompt: form.elements.prompt.value.trim(), options: readChoices(),
            answer: form.elements.answer.value === '' ? null : Number(form.elements.answer.value),
            marks: Number(form.elements.marks.value), kind: form.elements.kind.value, difficulty: form.elements.difficulty.value});
        async function inspect() {
            if (!draft.subjectId || !read().prompt) return;
            const statusNode = form.querySelector('[data-modal-status]');
            const find = form.querySelector('[data-action=editor-suggest]');
            if (find.disabled) return;
            const original = read();
            const node = form.querySelector('[data-suggestion]');
            node.hidden = true; suggestion = null;
            find.disabled = true; statusNode.textContent = 'Looking for a suggested fix…';
            try {
                const data = await call('/admin/inspect', {subjectId: draft.subjectId, question: original});
                if (!valid() || reviewSession !== sequence) return;
                if (JSON.stringify(read()) !== JSON.stringify(original)) {
                    statusNode.textContent = 'The question changed. Select Suggest a fix to check the new wording.';
                    return;
                }
                suggestion = data.suggestion;
                statusNode.textContent = suggestion ? '' : data.reviewAvailable === false ?
                    'AI review is temporarily unavailable. You can check the question manually.' :
                    'No clear suggestion. Please check the question manually.';
                node.hidden = !suggestion;
                if (suggestion) {
                    node.className = 'rc-exam-suggestion';
                    node.innerHTML = `<strong>Suggested answer ${letters[suggestion.answer]} · ${esc(suggestion.options[suggestion.answer])}</strong>
                        <p>${esc(data.explanation || 'Confirm against the version of the software you teach.')}</p>
                        <ol type="A">${suggestion.options.map(option => `<li>${esc(option)}</li>`).join('')}</ol>
                        ${btn('apply-suggestion', 'Apply suggestion')}`;
                }
            } catch (error) { if (reviewSession === sequence) statusNode.textContent = error.message; }
            finally { if (form.isConnected) find.disabled = false; }
        }
        form.oninput = () => {
            const notes = form.querySelector('[data-format-notes]');
            if (notes) notes.hidden = true;
            form.querySelector('[data-modal-status]').textContent = '';
            if (suggestion) {
                suggestion = null;
                form.querySelector('[data-suggestion]').hidden = true;
            }
        };
        form.onclick = event => {
            const action = event.target.closest('button')?.dataset.action;
            if (action === 'editor-suggest') void inspect();
            if (action === 'apply-suggestion' && suggestion) {
                if (!binary()) multipleChoices = [...suggestion.options];
                renderChoices(suggestion.answer);
                form.elements.marks.value = suggestion.marks;
                form.querySelector('[data-modal-status]').textContent = 'Suggestion copied. Review it and save the question.';
            }
        };
        form.onsubmit = event => {
            event.preventDefault();
            const data = read();
            const issues = rowIssues(data).filter(issue => !formatOnly || issue !== markedAnswerIssue(data));
            if (validate?.(data)) issues.push('This question repeats another imported row. Edit the question text or remove the duplicate.');
            if (issues.length) {
                const notes = form.querySelector('[data-format-notes]');
                if (notes) notes.hidden = true;
                const notice = form.querySelector('[data-modal-status]');
                notice.textContent = issues.join(' · ');
                notice.scrollIntoView({block: 'nearest'});
                return;
            }
            onSave(data); closeEditor(); render();
        };
        modal.showModal();
    }

    async function audit() {
        const subjectId = draft.subjectId;
        if (!subjectId) throw Error('Choose the subject first.');
        const rows = imported.filter(item => !item.formatIssues.length && !markedAnswerIssue(item) && !item.teacherReviewed);
        importBusy = true;
        let unchecked = 0;
        try {
            for (let i = 0; i < rows.length; i += 12) {
                const batch = rows.slice(i, i + 12);
                notify('Checking marked answers ' + (i + 1) + '–' + (i + batch.length) + '…');
                try {
                    const result = await call('/admin/check-keys', {subjectId, questions: batch});
                    if (!valid() || draft.subjectId !== subjectId) return;
                    const flags = new Map(result.issues.filter(issue => issue.source === 'reference')
                        .map(issue => [issue.row, issue.explanation + (Number.isInteger(issue.answer) ? ' Reference answer: ' + letters[issue.answer] + '.' : '')]));
                    for (const item of batch) item.suspect = flags.get(item.row) || '';
                    unchecked += result.uncheckedRows?.length || 0;
                } catch {
                    if (!valid() || draft.subjectId !== subjectId) return;
                    unchecked += batch.length;
                }
            }
            status = !rows.length ? 'There are no complete, unconfirmed answer keys to check.' : unchecked ?
                unchecked + (unchecked === 1 ? ' answer could not be verified against a reference and was left as entered.' : ' answers could not be verified against a reference and were left as entered.') :
                'Answer check complete. Only answers that differ from a matching reference are flagged.';
        } finally { importBusy = false; updateImportIssues(); render(); }
    }

    async function reloadAttempts() {
        const data = await call('/admin/attempts');
        attempts = data.attempts;
    }

    async function showAttempt(attemptId) {
        activeAttempt = await call('/admin/attempts/' + attemptId);
        if (panel === 'attempts') render();
    }

    async function updateAttempt(action) {
        const row = activeAttempt;
        if (!row) return;
        if (action === 'release' && !confirm('Release this result to the assigned student?')) return;
        if (action === 'retake' && !confirm('Assign a new attempt for this student?')) return;
        if (action === 'cancel' && !confirm('Withdraw this exam assignment?')) return;
        const id = attemptIds.get(row.id) || crypto.randomUUID();
        if (action === 'retake') attemptIds.set(row.id, id);
        const data = await call('/admin/attempts/' + row.id + '/' + action, action === 'retake' ? {id} : {});
        if (!valid()) return;
        activeAttempt = data;
        await reloadAttempts();
        status = {release: 'Result released. ' + (portalNoticeMessages[data.portalNotice] || ''), retake: 'Retake assigned.', cancel: 'Assignment withdrawn.', certificate: 'Certificate issued.'}[action];
        render();
    }

    root.addEventListener('input', event => {
        if (event.target.matches('[data-marks-per-question]') && event.target.validity.valid && event.target.value) {
            marksPerQuestion = Number(event.target.value);
        }
        const {draft: field} = event.target.dataset;
        if (field && !['subjectId', 'student', 'paperId', 'mix', 'difficulty'].includes(field)) setDraft(field, event.target);
    });
    root.addEventListener('change', event => {
        if (event.target.matches('[data-bank-subject]')) void run(() => loadBank(event.target.value, 0));
        if (event.target.matches('[data-exam-file]')) {
            const file = event.target.files?.[0];
            if (file) void readImport(file);
        }
        const field = event.target.dataset.draft;
        if (['subjectId', 'student', 'paperId', 'mix', 'difficulty'].includes(field)) setDraft(field, event.target);
    });
    root.addEventListener('click', event => {
        const target = event.target.closest('button[data-action]');
        if (!target || !valid()) return;
        const {action, value} = target.dataset;
        const index = Number(value);
        const importedRow = () => imported.find(item => item.row === index);
        const blank = {prompt: '', options: ['', '', '', ''], answer: null, marks: marksPerQuestion, kind: 'theory', difficulty: 'intermediate'};
        if (action === 'builder') { panel = 'builder'; render(); }
        if (action === 'review-paper') void run(reviewPaper);
        if (action === 'review-flagged') showReview('paper');
        if (action === 'review-import-list') showReview('import');
        if (action === 'review-format-list') showReview('format');
        if (action === 'review-saved') void run(async () => { if (await loadPaper(paperId)) await reviewPaper(); });
        if (action === 'review-draft-question' && !actionBusy && draft.questions[index]) {
            const item = draft.questions[index];
            const finding = reviewFindings.get(item);
            const hint = finding ? finding.explanation + (Number.isInteger(finding.answer) ? ' Reference answer: ' + letters[finding.answer] + '.' : '') : '';
            confirmMarkedAnswer(item, hint, answer => {
                editDraftQuestion(index, {...item, answer, teacherReviewed: true});
                paperReviewStatus = 'Answer confirmed.';
            });
        }
        if (action === 'bank') {
            panel = 'bank'; status = ''; render();
            void run(() => loadBank(bankSubject || draft.subjectId, 0));
        }
        if (action === 'bank-prev' || action === 'bank-next') void run(() => loadBank(bankSubject, bankPage + (action === 'bank-prev' ? -1 : 1)));
        if (action === 'delete-bank-question') void run(async () => {
            const row = bankRows.find(item => item.id === value);
            if (!row || !confirm('Delete this question from the question bank? Questions already on saved papers stay on those papers.')) return;
            const subjectId = bankSubject;
            await call('/admin/bank/delete', {subjectId, questionId: row.id});
            suggestions = suggestions.filter(item => item.prompt !== row.prompt || item.source !== 'Question bank');
            status = 'Question deleted from the bank.';
            await loadBank(subjectId, bankRows.length === 1 && bankPage > 0 ? bankPage - 1 : bankPage);
        });
        if (action === 'delete-paper') void run(async () => {
            const selected = papers.find(row => row.id === paperId);
            if (!selected || !confirm('Delete “' + selected.title + '” from saved exams? Existing attempts and results will remain.')) return;
            await call('/admin/papers/' + selected.id + '/delete', {});
            if (!valid()) return;
            papers = papers.filter(row => row.id !== selected.id);
            if (paperId === selected.id) paperId = '';
            if (draft.id === selected.id) {
                draft = newDraft(); resetImport(); saved = false; dirty = false; suggestions = []; shortfall = 0;
            }
            status = 'Saved exam deleted.';
            render();
        });
        if (['attempts', 'refresh-attempts'].includes(action)) void run(async () => {
            panel = 'attempts'; notify('Loading assigned exams…'); await reloadAttempts();
            if (activeAttempt) await showAttempt(activeAttempt.id);
            status = ''; render();
        });
        if (action === 'retry-load') void run(initialize);
        if (['suggest', 'generate'].includes(action)) void run(() => refreshSuggestions(action === 'generate'));
        if (action === 'add-subject' || action === 'rename-subject') subjectEditor(action === 'rename-subject');
        if (action === 'page-prev' || action === 'page-next') { importPage += action === 'page-prev' ? -1 : 1; render(); }
        if (action === 'paste') void readImport(null, root.querySelector('[data-exam-paste]').value);
        if (action === 'review-import' && importedRow() && !importBusy) {
            const item = importedRow();
            confirmMarkedAnswer(item, item.answerIssue, answer => {
                Object.assign(item, {answer, teacherReviewed: true, suspect: '', originalKey: ''});
                updateImportIssues();
            });
        }
        if (action === 'format-import' && importedRow() && !importBusy) {
            const item = importedRow();
            questionEditor({...item, issues: item.formatIssues}, data => {
                const sameAnswer = ['prompt', 'options', 'answer'].every(field => JSON.stringify(item[field]) === JSON.stringify(data[field]));
                Object.assign(item, data, {teacherReviewed: item.teacherReviewed && sameAnswer,
                    suspect: sameAnswer ? item.suspect : '', originalKey: data.answer === null ? item.originalKey : ''});
                updateImportIssues();
                focusNextReview();
            }, {formatOnly: true, validate: data => imported.some(other => other !== item && key(other.prompt) === key(data.prompt))});
        }
        if (action === 'remove-import' && !importBusy) {
            imported = imported.filter(item => item.row !== index);
            updateImportIssues(); render(); focusNextReview();
        }
        if (action === 'audit') void run(audit);
        if (action === 'use-import' && !importBusy) appendQuestions(usable(), false, true);
        if (action === 'clear-import' && !importBusy) {
            const retained = draft.questions.filter(item => !importedDraftQuestions.has(item));
            const removed = draft.questions.length - retained.length;
            if (removed && !confirm('Remove this import and its ' + removed + ' question(s) from the open exam?')) return;
            if (removed) { draft.questions = retained; markChanged(); }
            resetImport();
            status = 'Import removed.' + (removed ? ' Removed ' + removed + ' question(s) from the open exam.' : '');
            render();
        }
        if (action === 'clear-questions' && draft.questions.length &&
            confirm('Clear all questions from the open exam? Saved exams and attempts are kept.')) {
            draft.questions = [];
            importedDraftQuestions.clear();
            markChanged();
            status = 'All questions cleared from the open exam.';
            render();
        }
        if (action === 'copy-to-quiz' && draft.questions.length) quizCopyEditor();
        if (action === 'use-suggestions') appendQuestions(suggestions, true);
        if (action === 'use-one' && suggestions[index]) appendQuestions([suggestions[index]], true);
        if (action === 'apply-marks') {
            const input = root.querySelector('[data-marks-per-question]');
            if (!input.value || !input.reportValidity()) {
                notify('Enter marks per question from 1 to 100.', true);
                return;
            }
            draft.questions.forEach(item => { item.marks = marksPerQuestion; });
            markChanged(); status = 'Marks updated. Review the passing marks before saving.'; render();
        }
        if (action === 'save-bank') void run(async () => {
            const subjectId = draft.subjectId;
            const questions = usable().map(questionPayload);
            let savedCount = 0, duplicates = 0;
            for (let i = 0; i < questions.length; i += 100) {
                const data = await call('/admin/bank', {subjectId, questions: questions.slice(i, i + 100)});
                savedCount += data.saved; duplicates += data.duplicates;
            }
            notify(savedCount + ' saved to the subject bank. ' + duplicates + ' already existed.');
        });
        if (action === 'add-question' || (action === 'edit-question' && draft.questions[index])) {
            questionEditor(action === 'add-question' ? blank : draft.questions[index], data => {
                if (action === 'add-question') appendQuestions([data]);
                else editDraftQuestion(index, data);
            });
        }
        if (action === 'remove-question' && draft.questions[index]) {
            importedDraftQuestions.delete(draft.questions[index]);
            draft.questions.splice(index, 1); markChanged(); render();
        }
        if (action === 'save-paper') void run(async () => {
            const issues = paperIssues();
            if (issues.length) throw Error(issues.join(' '));
            const paper = await saveCurrentPaper();
            if (paper) {
                await refreshPapers(); status = 'Paper saved. Select a student and start the exam on this desk.'; render();
            }
        });
        if (action === 'load-paper' || action === 'copy-saved') void run(() => loadPaper(paperId, action === 'copy-saved'));
        if (action === 'copy-attempt' && activeAttempt) void run(() => loadPaper(activeAttempt.paperId, true));
        if (action === 'assign-saved') {
            const paper = papers.find(item => item.id === paperId);
            if (paper) assignmentEditor(paper);
        }
        if (action === 'assign-again' && activeAttempt) {
            assignmentEditor({id: activeAttempt.paperId, title: activeAttempt.title}, activeAttempt.admission);
        }
        if (action === 'schedule-draft') {
            const issues = paperIssues();
            if (issues.length) notify(issues.join(' '), true);
            else assignmentEditor(draft, undefined, true);
        }
        if (action === 'assign') void run(async () => {
            const issues = paperIssues(true);
            if (issues.length) throw Error(issues.join(' '));
            const student = selectedStudent;
            notify('Opening the exam ready screen…');
            const paper = await saveCurrentPaper();
            if (!paper) return;
            if (selectedStudent !== student) throw Error('The selected student changed. Check the selection and start again.');
            await openOnDesk(paper.id, student);
        });
        if (action === 'resume-desk' && activeAttempt) void run(() => openOnDesk(activeAttempt.paperId, activeAttempt.applicationId));
        if (action === 'open-attempt') void run(() => showAttempt(value));
        if (action === 'delete-attempt' && activeAttempt) void run(async () => {
            const target = activeAttempt;
            if (!confirm('Permanently delete this attempt, its answers, result, and any certificate record?')) return;
            await call('/admin/attempts/' + target.id + '/delete', {});
            if (!valid()) return;
            attempts = attempts.filter(item => item.id !== target.id);
            if (activeAttempt?.id === target.id) activeAttempt = null;
            status = 'Exam attempt deleted.';
            render();
        });
        if (['release', 'retake', 'cancel'].includes(action)) void run(() => updateAttempt(action));
        if (action === 'result-image') void run(async () =>
            (await import('../exams/documents.mjs?v=19')).downloadExamDocument(activeAttempt));
        if (action === 'exam-notice') void run(async () =>
            (await import('../exams/documents.mjs?v=19')).downloadExamNotice(activeAttempt));
        if (action === 'portal-notice') void run(async () => {
            const id = activeAttempt.id;
            const attempt = await call('/admin/attempts/' + id + '/notify', {});
            if (!valid() || activeAttempt?.id !== id) return;
            activeAttempt = attempt;
            status = portalNoticeMessages[attempt.portalNotice] || 'This exam is no longer eligible for a portal notice.';
            render();
        });
        if (action === 'certificate') void run(async () => {
            if (!activeAttempt.result.certificateId) {
                if (!confirm('Issue a certificate for this passing exam?')) return;
                await updateAttempt('certificate');
            }
            await (await import('../exams/documents.mjs?v=19')).downloadExamDocument(activeAttempt, true);
        });
    });
    modal.addEventListener('click', event => {
        if (event.target.closest('[data-action=editor-cancel]')) closeEditor();
    });
    modal.addEventListener('cancel', event => { event.preventDefault(); closeEditor(); });
    render();
    void initialize();
    return {isDirty: () => dirty, dispose: () => { lifetime.abort(); closeEditor(); modal.remove(); root.remove(); }};
}
