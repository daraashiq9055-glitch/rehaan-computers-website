import {examClock, examEnabled, examQuestionSeconds, examReviewSeconds, examService, examinationDateTime,
    escapeExam as esc} from './client.mjs?v=19';

const plainOptions = ['A', 'B', 'C', 'D'];

function restoreDraft(saved, old) {
    if (!old || !Array.isArray(old.base) || !Array.isArray(old.choices) ||
        old.base.length !== saved.length || old.choices.length !== saved.length) {
        return {choices: saved.slice(), conflict: false};
    }
    let conflict = false;
    const choices = saved.map((value, index) => {
        const pending = old.choices[index];
        if (pending === old.base[index] || !Number.isInteger(pending) || pending < 0 || pending > 3) return value;
        if (value === old.base[index] || value === pending) return pending;
        conflict = true;
        return value;
    });
    return {choices, conflict};
}

export function mountStudentExams({uid, idToken, current, deskId, finishDesk,
    request = examService(idToken)}) {
    if (!examEnabled) return null;
    const lifetime = new AbortController();
    const call = (path, body) => request(path, body, lifetime.signal);
    const namespace = 'rc-exam:' + uid + ':';
    const dialog = document.createElement('dialog');
    dialog.className = 'rc-exam rc-exam-window';
    dialog.setAttribute('aria-label', 'Student examination');
    document.body.append(dialog);
    let returnFocus = null;

    let attempt = null;
    let available = [];
    let listRequest = null;
    let listError = '';
    let loading = false;
    let mode = 'idle';
    let choices = [], acknowledged = [], revision = 0, index = 0, anchor = 0, startedAt = 0;
    let syncTask = null, saveTimer = 0, timer = 0;
    let submitting = false, syncConflict = false, storageWarning = false;
    let error = '';
    let offlineRetries = 0;
    let renderedQuestion = '';
    let questionElapsed = [];
    let visitedQuestions = [];
    let questionShownAt = null;
    const live = () => current() && !lifetime.signal.aborted;
    const active = () => live() && attempt?.state === 'started';
    const reviewing = () => mode === 'review' || mode === 'final-review';
    const key = id => namespace + id;
    const changed = () => choices.some((answer, i) => answer !== acknowledged[i]);
    const answered = () => choices.filter(value => value !== null).length;
    const examNow = () => anchor + (performance.now() - startedAt);
    const remaining = () => (attempt.deadline - examNow()) / 1000;
    const questionTimeLeft = () => remaining() - examReviewSeconds(attempt.duration);
    const timedOut = position => questionElapsed[position] >= examQuestionSeconds(attempt) * 1000;
    const nextQuestion = () => choices.findIndex((_, i) => i > index && !timedOut(i));
    const previousQuestion = () => choices.findLastIndex((_, i) => i < index && !timedOut(i));
    const questionSeconds = () => {
        const elapsed = (questionElapsed[index] || 0) + (questionShownAt === null ? 0 : Math.max(0, examNow() - questionShownAt));
        return Math.min(questionTimeLeft(), examQuestionSeconds(attempt) - elapsed / 1000);
    };
    const waitingForSchedule = () => attempt?.state === 'assigned' && attempt.scheduledAt > examNow();
    const clearDraft = id => { try { sessionStorage.removeItem(key(id)); } catch { /* Server saved answers remain available. */ } };

    function storeDraft() {
        if (!active()) return;
        try {
            sessionStorage.setItem(key(attempt.id), JSON.stringify({base: acknowledged, choices,
                pace: {used: questionElapsed, visited: visitedQuestions, index, since: questionShownAt, reviewing: reviewing()}}));
        } catch {
            storageWarning = true;
        }
    }

    function leaveQuestion() {
        if (questionShownAt === null) return;
        questionElapsed[index] = (questionElapsed[index] || 0) + Math.max(0, examNow() - questionShownAt);
        questionShownAt = null;
    }

    function refreshList() {
        if (!live() || document.hidden) return;
        if (listRequest) return listRequest;
        listRequest = (async () => {
            try {
                const data = await call('/mine');
                if (!live()) return;
                if (!Array.isArray(data.attempts)) throw Error('The exam service returned an unexpected response.');
                available = data.attempts;
                listError = '';
            } catch (cause) {
                if (!live()) return;
                listError = [401, 403].includes(cause.status) ? cause.message :
                    'Assigned exams could not load. Check your connection and try again.';
            } finally {
                listRequest = null;
            }
        })();
        return listRequest;
    }

    function setClock(serverNow, reset = false) {
        if (!Number.isFinite(serverNow)) return;
        const next = performance.now();
        if (!reset && startedAt && serverNow < anchor + (next - startedAt)) return;
        anchor = serverNow;
        startedAt = next;
    }

    function updateClock() {
        if (mode === 'assigned') {
            const start = dialog.querySelector('[data-exam-action=begin]');
            const cancel = dialog.querySelector('[data-exam-action=cancel-exam]');
            const waiting = waitingForSchedule();
            if (start) start.disabled = loading || submitting || waiting;
            if (cancel) cancel.disabled = loading || submitting;
            const note = dialog.querySelector('[data-schedule-status]');
            if (note) note.hidden = !waiting;
        }
        if (!active()) return;
        const output = dialog.querySelector('[data-clock]');
        const seconds = remaining();
        const value = examClock(seconds);
        if (output && output.textContent !== value) output.textContent = value;
        const perQuestion = dialog.querySelector('[data-question-clock]');
        const questionTime = questionSeconds();
        const questionValue = examClock(questionTime);
        if (perQuestion && perQuestion.textContent !== questionValue) perQuestion.textContent = questionValue;
        if (seconds <= 0 && mode !== 'expired') {
            mode = 'expired';
            render();
            void confirmExpired();
        } else if (seconds > 0 && (mode === 'question' || mode === 'review') && questionTimeLeft() <= 0 && !submitting) {
            openReview(true);
        } else if (seconds > 0 && mode === 'question' && questionTime <= 0 && !submitting) {
            leaveQuestion();
            const next = nextQuestion();
            if (next === -1) openReview();
            else move(next);
        }
    }

    function loadAttempt(data, firstLoad = false) {
        if (!live()) return;
        const wasSame = attempt?.id === data.id;
        attempt = data;
        clearTimeout(saveTimer);
        clearInterval(timer);
        offlineRetries = 0;
        syncConflict = false;
        storageWarning = false;
        error = '';
        questionShownAt = null;
        if (data.state === 'started') {
            const saved = Array.from({length: data.questionCount}, (_, i) => data.answers[i] ?? null);
            let stored;
            try { stored = JSON.parse(sessionStorage.getItem(key(data.id)) || 'null'); } catch { /* Read server record. */ }
            const restored = restoreDraft(saved, stored);
            acknowledged = saved;
            choices = restored.choices;
            revision = data.revision;
            if (!wasSame || firstLoad) index = Math.max(0, choices.findIndex(value => value === null));
            mode = 'question';
            setClock(data.serverNow, true);
            const pace = stored?.pace;
            questionElapsed = Array.from({length: data.questionCount}, (_, i) =>
                Number.isFinite(pace?.used?.[i]) && pace.used[i] >= 0 ? pace.used[i] : 0);
            visitedQuestions = choices.map((choice, i) => choice !== null || questionElapsed[i] > 0 || pace?.visited?.[i] === true);
            if (Number.isInteger(pace?.index) && pace.index >= 0 && pace.index < data.questionCount) {
                index = pace.index;
                if (Number.isFinite(pace.since)) questionElapsed[index] += Math.max(0, examNow() - pace.since);
            }
            if (questionTimeLeft() <= 0 && remaining() > 0) mode = 'final-review';
            else if (pace?.reviewing) mode = 'review';
            else {
                visitedQuestions[index] = true;
                questionShownAt = examNow();
            }
            if (restored.conflict) error = 'Some choices changed in another session. Review the synced answers.';
            storeDraft();
            timer = setInterval(updateClock, 250);
            if (changed()) queueSave(100);
        } else {
            choices = []; acknowledged = []; index = 0;
            mode = data.state;
            if (data.state === 'assigned') {
                setClock(data.serverNow, true);
                if (data.scheduledAt) timer = setInterval(updateClock, 1000);
            }
            if (['submitted', 'released', 'cancelled'].includes(data.state)) clearDraft(data.id);
        }
        render();
        updateClock();
    }

    async function load(id) {
        if (loading || !live()) return;
        loading = true;
        try { loadAttempt(await call('/attempts/' + id), true); }
        catch (cause) {
            if (live()) {
                error = cause.message || 'The exam could not load. Try again.';
                mode = deskId ? 'desk-error' : 'list';
                render();
            }
        } finally { loading = false; updateClock(); }
    }

    async function confirmExpired() {
        if (!active() || mode !== 'expired') return;
        try {
            const data = await call('/attempts/' + attempt.id);
            if (!live() || !dialog.open) return;
            if (data.state !== 'started') loadAttempt(data);
            else {
                setClock(data.serverNow, true);
                if (remaining() > 0) {
                    if (questionTimeLeft() <= 0) openReview(true);
                    else move(index);
                }
                else saveTimer = setTimeout(confirmExpired, 1500);
            }
        } catch {
            if (dialog.open && active() && mode === 'expired') {
                error = 'The timer ended. Reconnect to confirm your submitted answers.';
                render();
                saveTimer = setTimeout(confirmExpired, 5000);
            }
        }
    }

    function queueSave(delay = 400) {
        clearTimeout(saveTimer);
        if (active() && mode !== 'expired' && !syncConflict) saveTimer = setTimeout(() => void sync(), delay);
    }

    function sync() {
        if (syncTask) return syncTask;
        const attemptId = attempt?.id;
        syncTask = (async () => {
            while (active() && attempt.id === attemptId && changed() && remaining() > 0 && !syncConflict) {
                const pending = choices.slice();
                try {
                    const data = await call('/attempts/' + attemptId + '/save', {answers: pending, revision});
                    if (!live() || attempt?.id !== attemptId) return false;
                    if (data.state !== 'started') { loadAttempt(data); return false; }
                    setClock(data.serverNow);
                    revision = data.revision;
                    acknowledged = pending;
                    error = '';
                    offlineRetries = 0;
                    storeDraft();
                    updateStatus();
                } catch (cause) {
                    if (!live()) return false;
                    syncConflict = cause.status === 409;
                    error = syncConflict ? 'Answers changed in another tab. Reload this attempt to review the latest choices.' :
                        'Answers are waiting to sync. Keep this exam open and check the connection.';
                    updateStatus();
                    if (!syncConflict) queueSave(Math.min(12000, 1500 * 2 ** Math.min(3, offlineRetries++)));
                    return false;
                }
            }
            return active() && !changed() && remaining() > 0;
        })().finally(() => { syncTask = null; });
        return syncTask;
    }

    function updateStatus() {
        const status = dialog.querySelector('[data-sync-status]');
        if (status) status.textContent = error || (changed() ?
            (storageWarning ? 'Saving to server… Keep this tab open.' : 'Saving your answers…') : 'Answers saved');
        const progress = dialog.querySelector('[data-progress]');
        if (progress) progress.textContent = answered() + ' of ' + attempt.questionCount + ' answered';
        for (const item of dialog.querySelectorAll('.rc-exam-number')) {
            const number = Number(item.dataset.questionIndex);
            const state = choices[number] !== null ? 'answered' : timedOut(number) ? 'expired' :
                visitedQuestions[number] ? 'unanswered' : 'upcoming';
            if (item.dataset.state === state) continue;
            item.dataset.state = state;
            item.setAttribute('aria-label', 'Question ' + (number + 1) + ', ' +
                (state === 'expired' ? 'time ended without an answer' : state) +
                (state === 'answered' && timedOut(number) ? ', time ended' : ''));
        }
        const reload = dialog.querySelector('[data-reload]');
        if (reload) reload.hidden = !syncConflict;
    }

    async function start(button) {
        if (!live() || loading || submitting || attempt?.state !== 'assigned' || waitingForSchedule()) return;
        loading = true; button.disabled = true;
        try { loadAttempt(await call('/attempts/' + attempt.id + '/begin', {}), true); }
        catch (cause) { if (live()) { error = cause.message; render(); } }
        finally { loading = false; if (button.isConnected) button.disabled = false; updateClock(); }
    }

    async function cancelExam() {
        if (!live() || loading || submitting || !['assigned', 'started'].includes(attempt?.state)) return;
        if (!confirm('Cancel this exam? This attempt will end without a result.')) return;
        submitting = true; clearTimeout(saveTimer); render();
        try {
            loadAttempt(await call('/attempts/' + attempt.id + '/cancel', {}));
        } catch (cause) {
            if (live()) {
                error = cause.message || 'Cancellation could not be confirmed. Try again.';
                if (active()) queueSave();
            }
        } finally {
            submitting = false;
            if (live() && dialog.open) render();
        }
    }

    async function submit() {
        if (submitting || !active() || remaining() <= 0) return;
        const blank = attempt.questionCount - answered();
        const confirmation = blank ? `Submit now with ${blank} unanswered ${blank === 1 ? 'question' : 'questions'}? Each unanswered question receives zero marks.` :
            'Submit this exam now? The centre will release your result later.';
        if (!confirm(confirmation)) return;
        submitting = true; render();
        try {
            const synced = await sync();
            if (!synced || !active()) return;
            const data = await call('/attempts/' + attempt.id + '/submit', {revision, allowUnanswered: blank > 0});
            if (live()) loadAttempt(data);
        } catch {
            if (live()) error = 'Submission could not be confirmed. Try Submit Exam again to check the saved status.';
        } finally {
            submitting = false;
            if (live() && dialog.open) render();
        }
    }

    const button = (action, label, primary = false, disabled = false) =>
        `<button type="button" class="rc-exam-button ${primary ? 'rc-exam-primary' : ''}" data-exam-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;

    function stats(row) {
        return `<dl class="rc-exam-stats"><div><dt>Duration</dt><dd>${row.duration} min</dd></div>
            <div><dt>Questions</dt><dd>${row.questionCount}</dd></div><div><dt>Total marks</dt><dd>${row.total}</dd></div>
            <div><dt>Passing marks</dt><dd>${row.passing}</dd></div></dl>`;
    }

    function content() {
        if (mode === 'desk-error') return `<div class="rc-exam-card"><h2>Could not open the exam</h2>
            <p role="alert">${esc(error)}</p><div class="rc-exam-actions">${button('reload-desk', 'Try again', true)}
            ${button('return-admin', 'Return to admin sign-in')}</div></div>`;
        if (mode === 'checking') return '<div class="rc-exam-card"><p role="status">Checking for assigned exams…</p></div>';
        if (mode === 'list') return `<div class="rc-exam-card"><h2>Assigned exams and results</h2>
            <p role="status">${esc(listError || error || (available.length ? '' : 'No exams are assigned to this account yet.'))}</p>
            ${button('refresh-list', 'Check for exams', Boolean(listError))}
            ${listError ? '' : `<ul class="rc-exam-list">${available.map(row => `<li><span><strong>${esc(row.title)}</strong>
            <small>${esc(row.subject)} · ${esc(row.state === 'released' ? 'Result available' : row.state === 'submitted' ? 'Result pending' : row.state === 'started' ? 'In progress' : 'Assigned')}</small></span>
            <button type="button" class="rc-exam-button" data-exam-id="${esc(row.id)}">Open</button></li>`).join('')}</ul>`}</div>`;
        if (mode === 'assigned') return `<div class="rc-exam-card rc-exam-instructions"><h2>${deskId ? 'Ready to start' : 'Exam instructions'}</h2>${stats(attempt)}
            ${attempt.scheduledAt ? `<p><strong>Scheduled for ${esc(examinationDateTime(attempt.scheduledAt))}</strong></p>
            <p data-schedule-status ${waitingForSchedule() ? '' : 'hidden'}>Start Exam unlocks at the scheduled time.</p>` : ''}
            <p class="rc-exam-copy">${esc(attempt.instructions || 'Read each question carefully and choose one answer. Follow the centre’s instructions.')}</p>
            <p class="rc-exam-muted">Questions advance automatically after about ${examClock(examQuestionSeconds(attempt))} each. The last ${examClock(examReviewSeconds(attempt.duration))} of the exam is reserved for reviewing and changing answers. Saved answers submit automatically when the exam ends.</p><p role="status">${esc(error)}</p>
            <div class="rc-exam-actions">${button('begin', deskId ? 'Start Exam' : 'Begin Exam', true, waitingForSchedule() || submitting)}
            ${deskId ? button('return-admin', 'Return to admin sign-in') : ''}</div></div>`;
        if (mode === 'cancelled') return `<div class="rc-exam-card rc-exam-status-area"><h2>Exam cancelled</h2>
            <p>This attempt ended without a result.</p>${deskId ? button('return-admin', 'Return to admin sign-in', true) : ''}</div>`;
        if (mode === 'expired') return `<div class="rc-exam-card"><h2>Time is up</h2><p role="status">${esc(error || 'Confirming the submission of your saved answers…')}</p></div>`;
        if (['submitted', 'released'].includes(mode)) {
            if (mode === 'submitted') return `<div class="rc-exam-card rc-exam-status-area"><h2>Exam submitted</h2>
                <p>${attempt.reason === 'time' ? 'The time limit ended. Your saved answers were submitted.' : 'Your answers have been submitted to the centre.'}</p>
                <strong>Result pending</strong>${deskId ? button('return-admin', 'Return to admin sign-in', true) :
                    button('result', 'Check release')}</div>`;
            const result = attempt.result;
            return `<div class="rc-exam-card rc-exam-status-area"><h2>Examination result</h2>
                <p class="rc-exam-score">${result.score} / ${attempt.total}</p>
                <p>${result.passed ? 'Passed' : 'Below passing marks'} · Passing marks ${attempt.passing} / ${attempt.total}</p>
                <div class="rc-exam-actions">${button('image', 'Result Image')}${result.certificateId ? button('certificate', 'Certificate', true) : ''}</div></div>`;
        }
        if (reviewing()) return `<div class="rc-exam-card"><h2>Review your answers</h2>
            <p class="rc-exam-muted">${mode === 'final-review' ? 'You can change any answer. The exam submits automatically when the review timer ends.' :
                'You can revisit questions with time left. All answers can be changed during the final review.'}</p>
            <p data-progress>${answered()} of ${attempt.questionCount} answered</p>
            <ol class="rc-exam-review ${mode === 'final-review' ? 'rc-exam-final-review' : ''}">${attempt.questions.map((question, i) =>
                `<li><span><b>${i + 1}.</b> ${esc(question.prompt)}</span>
                ${mode === 'final-review' ? `<select name="reviewChoice" data-review-index="${i}" aria-label="Answer for question ${i + 1}" ${submitting ? 'disabled' : ''}>
                    <option value="">Unanswered</option>${question.options.map((option, j) =>
                        `<option value="${j}" ${choices[i] === j ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select>` :
                    `<strong>${choices[i] === null ? 'Unanswered' : esc(question.options[choices[i]])}</strong>
                    ${timedOut(i) ? '<small>Time ended</small>' : `<button type="button" class="rc-exam-button" data-question-index="${i}" ${submitting ? 'disabled' : ''}>Edit<span class="rc-exam-sr"> question ${i + 1}</span></button>`}`}</li>`).join('')}</ol>
            <p data-sync-status role="status">${esc(error)}</p><button class="rc-exam-button" type="button" data-exam-action="result" data-reload hidden>Reload answers</button></div>`;
        const question = attempt?.questions?.[index];
        if (!question) return '<div class="rc-exam-card"><p>Loading the exam…</p></div>';
        return `<div class="rc-exam-card rc-exam-question"><div class="rc-exam-meta">
            <span>Question ${index + 1} of ${attempt.questionCount}</span><span>${question.marks} ${question.marks === 1 ? 'mark' : 'marks'}</span></div>
            <fieldset class="rc-exam-options" ${submitting ? 'disabled' : ''}><legend tabindex="-1">${esc(question.prompt)}</legend>
            ${question.options.map((option, i) => `<label><input type="radio" name="examChoice" value="${i}" ${choices[index] === i ? 'checked' : ''}>
            <span class="rc-exam-letter">${plainOptions[i]}</span><span>${esc(option)}</span></label>`).join('')}</fieldset>
            <p class="rc-exam-sync" data-sync-status role="status"></p><button class="rc-exam-button" type="button" data-exam-action="result" data-reload hidden>Reload answers</button></div>`;
    }

    function progressStrip() {
        return `<section class="rc-exam-tracker" aria-label="Exam progress">
            <div class="rc-exam-tracker-heading"><strong data-progress></strong>
                <span><i data-state="answered"></i> Answered</span><span><i data-state="unanswered"></i> Unanswered</span>
                <span><i data-state="upcoming"></i> Upcoming</span></div>
            <div class="rc-exam-tracker-scroll">
                <button type="button" class="rc-exam-scroll" data-exam-action="scroll-back" aria-label="Scroll to earlier question numbers">‹</button>
                <div class="rc-exam-numbers" tabindex="0" aria-label="Question numbers">${choices.map((_, i) =>
                    `<button type="button" class="rc-exam-number" data-question-index="${i}" ${i === index ? 'aria-current="step"' : ''}
                        ${timedOut(i) || submitting ? 'disabled' : ''}>${i + 1}</button>`).join('')}</div>
                <button type="button" class="rc-exam-scroll" data-exam-action="scroll-forward" aria-label="Scroll to later question numbers">›</button>
            </div></section>`;
    }

    function questionControls() {
        if (reviewing()) return `<footer class="rc-exam-question-footer rc-exam-review-footer"><div class="rc-exam-actions">
            ${button('submit', 'Submit Exam', true, submitting)}</div></footer>`;
        if (mode !== 'question' || !attempt?.questions?.[index]) return '';
        const previous = previousQuestion();
        const next = nextQuestion();
        return `<footer class="rc-exam-question-footer"><nav class="rc-exam-actions" aria-label="Question navigation">
            ${button('previous', 'Previous', false, previous === -1 || submitting)}
            ${next === -1 ? button('review', 'Review Answers', true, submitting) : button('next', 'Next', true, submitting)}
            </nav></footer>`;
    }

    function render() {
        if (!dialog.open || !live()) return;
        const focusedArea = dialog.querySelector('.rc-exam-main');
        const question = mode === 'question' ? attempt?.id + ':' + index : '';
        const sameQuestion = question && question === renderedQuestion;
        const scrollTop = sameQuestion ? focusedArea?.scrollTop || 0 : 0;
        const stripScroll = dialog.querySelector('.rc-exam-numbers')?.scrollLeft ?? 0;
        const clock = active() ? `<div class="rc-exam-clocks"><div class="rc-exam-timer ${mode === 'final-review' ? 'rc-exam-question-timer' : ''}">${mode === 'final-review' ? 'Review time left' : 'Exam time'} <strong data-clock>${examClock(remaining())}</strong></div>
            ${question ? `<div class="rc-exam-timer rc-exam-question-timer">Question time <strong data-question-clock>${examClock(questionSeconds())}</strong></div>` : ''}</div>` : '';
        dialog.innerHTML = `<section class="rc-exam-shell ${question ? 'rc-exam-taking' : ''}"><header class="rc-exam-masthead"><div><span>Rehaan Computers</span>
            <h1>${esc(mode !== 'list' && attempt?.title ? attempt.title : 'Student examinations')}</h1>
            ${mode !== 'list' && attempt?.studentName ? `<p class="rc-exam-candidate">Student · ${esc(attempt.studentName)}</p>` : ''}</div>
            ${deskId && (mode === 'assigned' || mode === 'question' || reviewing()) ? button('cancel-exam', 'Cancel Exam', false, submitting || loading) : ''}
            ${!deskId && mode !== 'expired' && !submitting ? button('close', 'Back to portal') : ''}</header>
            ${clock}${question ? progressStrip() : ''}
            <main class="rc-exam-main">${content()}</main>${questionControls()}</section>`;
        dialog.querySelector('.rc-exam-main').scrollTop = scrollTop;
        const strip = dialog.querySelector('.rc-exam-numbers');
        if (strip) {
            strip.scrollLeft = stripScroll;
            if (!sameQuestion) {
                const item = strip.querySelector('[aria-current]');
                const offset = item.getBoundingClientRect().left - strip.getBoundingClientRect().left;
                if (offset < 0 || offset + item.offsetWidth > strip.clientWidth) {
                    strip.scrollLeft += offset - (strip.clientWidth - item.offsetWidth) / 2;
                }
            }
        }
        renderedQuestion = question;
        if (active()) updateStatus();
    }

    async function open(trigger) {
        if (!live() || (dialog.open && mode === 'checking')) return;
        if (trigger) returnFocus = trigger;
        mode = 'checking'; error = '';
        if (!dialog.open) dialog.showModal();
        render();
        await refreshList();
        if (!live() || !dialog.open || mode !== 'checking') return;
        const next = available[0];
        if (listError || !next || (available.length > 1 && !['assigned', 'started'].includes(next.state))) {
            mode = 'list'; render();
        } else {
            mode = 'idle';
            await load(next.id);
        }
    }

    function move(next) {
        leaveQuestion();
        index = next;
        visitedQuestions[index] = true;
        mode = 'question';
        questionShownAt = examNow(); storeDraft();
        render();
        dialog.querySelector('legend')?.focus({preventScroll: true});
    }

    function openReview(final = false) {
        leaveQuestion();
        mode = final ? 'final-review' : 'review';
        storeDraft();
        render();
        const heading = dialog.querySelector('h2');
        heading?.setAttribute('tabindex', '-1');
        heading?.focus({preventScroll: true});
    }

    function close() {
        if (submitting || mode === 'expired') return;
        if (active() && !confirm('Return to the portal? Your exam timer will keep running.')) return;
        clearInterval(timer);
        if (active()) { leaveQuestion(); storeDraft(); }
        dialog.close();
        if (active()) void sync();
        void refreshList();
        if (returnFocus?.isConnected) returnFocus.focus();
    }

    dialog.addEventListener('change', event => {
        if (!active() || submitting) return;
        const input = event.target;
        const takingAnswer = mode === 'question' && input.name === 'examChoice';
        const reviewAnswer = mode === 'final-review' && input.name === 'reviewChoice';
        if (!takingAnswer && !reviewAnswer) return;
        if (remaining() <= 0 || (takingAnswer && questionSeconds() <= 0)) { updateClock(); return; }
        choices[reviewAnswer ? Number(input.dataset.reviewIndex) : index] = input.value === '' ? null : Number(input.value);
        error = ''; storeDraft(); updateStatus(); queueSave(remaining() <= 2 ? 0 : 400);
    });
    dialog.addEventListener('click', async event => {
        const target = event.target.closest('button');
        if (!target || !live()) return;
        if (target.dataset.examId) { await load(target.dataset.examId); return; }
        if (!submitting && active() && target.dataset.questionIndex !== undefined) {
            const next = Number(target.dataset.questionIndex);
            if (questionTimeLeft() <= 0 || (mode === 'question' && questionSeconds() <= 0)) updateClock();
            else if ((mode === 'review' || next !== index) && remaining() > 0 && !timedOut(next)) move(next);
            return;
        }
        const action = target.dataset.examAction;
        if (action === 'close') close();
        if (action === 'reload-desk' && deskId) await load(deskId);
        if (action === 'return-admin' && deskId && ['assigned', 'submitted', 'cancelled', 'desk-error'].includes(mode) && !submitting) finishDesk();
        if (action === 'refresh-list' && mode === 'list') await open();
        if (action === 'begin') await start(target);
        if (action === 'cancel-exam') await cancelExam();
        if (action === 'scroll-back' || action === 'scroll-forward') {
            const strip = dialog.querySelector('.rc-exam-numbers');
            strip.scrollBy({left: Math.max(44, strip.clientWidth - 44) * (action === 'scroll-back' ? -1 : 1)});
        }
        if (mode === 'question' && !submitting && ['previous', 'next', 'review'].includes(action)) {
            if (questionSeconds() <= 0) { updateClock(); return; }
            if (action === 'review') openReview();
            else {
                const next = action === 'previous' ? previousQuestion() : nextQuestion();
                if (next !== -1) move(next);
            }
        }
        if (action === 'submit') await submit();
        if (action === 'result') await load(attempt.id);
        if (['image', 'certificate'].includes(action) && attempt?.state === 'released') {
            target.disabled = true;
            try { await (await import('./documents.mjs?v=19')).downloadExamDocument(attempt, action === 'certificate'); }
            catch (cause) { error = cause.message; render(); }
            finally { if (target.isConnected) target.disabled = false; }
        }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); if (!deskId) close(); });
    const online = () => {
        if (!live()) return;
        if (mode === 'expired' && dialog.open) void confirmExpired();
        else if (active()) void sync();
        else if (!deskId && dialog.open) void refreshList();
    };
    window.addEventListener('online', online, {signal: lifetime.signal});
    window.addEventListener('pagehide', storeDraft, {signal: lifetime.signal});
    const refreshInPortal = () => { if (!deskId && dialog.open && mode === 'list') void refreshList(); };
    window.addEventListener('focus', refreshInPortal, {signal: lifetime.signal});
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && active()) void sync();
        else if (dialog.open) updateClock();
        else if (!deskId && dialog.open) void refreshList();
    }, {signal: lifetime.signal});
    if (deskId) {
        dialog.showModal();
        render();
        void load(deskId);
    }
    const dispose = (signingOut = false) => {
        lifetime.abort(); clearInterval(timer); clearTimeout(saveTimer);
        dialog.remove();
        if (signingOut) try {
            for (const item of Object.keys(sessionStorage)) if (item.startsWith(namespace)) sessionStorage.removeItem(item);
        } catch { /* Storage is scoped to the exam session and account. */ }
    };
    return {open, dispose};
}
