import {examEnabled, examService} from './client.mjs';
import {mountStudentExams} from './student.mjs?v=19';
import {deskSessionKey} from './desk-session.mjs';

const status = document.querySelector('#desk-status');
let session;
try { session = JSON.parse(sessionStorage.getItem(deskSessionKey) || 'null'); } catch { /* Show the recovery message below. */ }

if (!examEnabled || typeof session?.id !== 'string' || !/^[0-9a-f-]{36}$/.test(session.id) ||
    typeof session.token !== 'string' || !/^[0-9a-f]{64}$/.test(session.token)) {
    status.textContent = 'Open the exam from Exams in the Admin Panel.';
} else {
    const request = examService(() => session.token);
    let active = true;
    const finishDesk = () => {
        active = false;
        try { sessionStorage.removeItem(deskSessionKey); } catch { /* The server still expires the desk session. */ }
        location.replace('/admin.html');
    };
    mountStudentExams({
        uid: 'desk-' + session.id, deskId: session.id, finishDesk, current: () => active,
        request: (path, body, signal) => request('/desk' + path, body, signal)
    });
}
