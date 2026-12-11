import {examConfig} from './config.mjs';

export const examEnabled = /^https:\/\/[a-z0-9-]+\.[a-z0-9.-]+\.workers\.dev$/.test(examConfig.url);
export const escapeExam = value => String(value ?? '').replace(/[&<>"']/g, character =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[character]);

export function examService(idToken, url = examConfig.url) {
    return async (path, body, signal) => {
        const timeLimit = AbortSignal.timeout(path.startsWith('/admin/') ? 30000 : 8000);
        const headers = {Authorization: 'Bearer ' + await idToken()};
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        const response = await fetch(url + path, {
            method: body === undefined ? 'GET' : 'POST',
            signal: signal ? AbortSignal.any([signal, timeLimit]) : timeLimit,
            headers, body: body === undefined ? undefined : JSON.stringify(body),
            cache: 'no-store', credentials: 'omit', redirect: 'error'
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) {
            const error = Error(data?.error || 'The exam service is temporarily unavailable.');
            error.status = response.status;
            throw error;
        }
        return data;
    };
}

export const examinationDate = value => value ? new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric'
}).format(value) : '—';

export const examinationDateTime = value => new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
}).format(value) + ' IST';

export const examClock = seconds => {
    const total = Math.max(0, Math.ceil(seconds));
    return [Math.floor(total / 60), total % 60].map(value => String(value).padStart(2, '0')).join(':');
};

export const examReviewSeconds = duration => Math.min(120, duration * 6);
export const examQuestionSeconds = ({duration, questionCount}) =>
    (duration * 60 - examReviewSeconds(duration)) / questionCount;
