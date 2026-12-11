import {examClock, examQuestionSeconds, examReviewSeconds, examinationDate, examinationDateTime} from './client.mjs?v=19';

const palette = {
    navy: '#102036', ink: '#14283d', ivory: '#fbf8f1', paper: '#fffdf7',
    gold: '#9a7338', lightGold: '#e9ce96', muted: '#465467', line: '#d7c8aa'
};

function paint(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('This browser cannot export an exam image.');
    const {width} = canvas;
    function text(value, x, y, size, options = {}) {
        const {color = palette.ink, align = 'center', serif = false, weight = 500, max = width - 180} = options;
        const font = height => `${weight} ${height}px ${serif ? 'Georgia, "Times New Roman", serif' : 'Arial, sans-serif'}`;
        ctx.font = font(size);
        const label = String(value ?? '');
        if (ctx.measureText(label).width > max) ctx.font = font(size * max / ctx.measureText(label).width);
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(label, x, y);
    }
    function box(x, y, w, h, {fill, stroke, radius = 0, line = 2} = {}) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radius);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
    }
    function rule(x1, y1, x2, y2, color = palette.line, line = 2) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = color;
        ctx.lineWidth = line;
        ctx.stroke();
    }
    function monogram(x, y, r) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = palette.lightGold;
        ctx.lineWidth = 2;
        ctx.stroke();
        text('RC', x, y + 3, r, {serif: true, weight: 700, color: palette.lightGold});
    }
    return {ctx, text, box, rule, monogram};
}

function certificate(canvas, attempt) {
    const {result} = attempt;
    const {width, height} = canvas;
    const {ctx, text, box, rule, monogram} = paint(canvas);
    const shadow = ctx.createLinearGradient(0, 0, width, height);
    shadow.addColorStop(0, '#142b44');
    shadow.addColorStop(1, '#0c192b');
    box(0, 0, width, height, {fill: shadow});
    box(27, 27, width - 54, height - 54, {stroke: palette.lightGold});
    box(63, 63, width - 126, height - 126, {fill: palette.ivory});
    box(81, 81, width - 162, height - 162, {stroke: palette.gold, line: 2});
    box(162, 125, width - 324, 219, {fill: palette.navy});
    monogram(275, 234, 58);
    rule(375, 177, 375, 291, palette.lightGold, 2);
    text('Rehaan Computers', 428, 215, 62, {serif: true, align: 'left', color: palette.ivory});
    text('CHARANGAM, BEERWAH', 430, 277, 27, {align: 'left', color: palette.lightGold});
    text('EXAMINATION CERTIFICATE', width - 207, 236, 26, {align: 'right', color: palette.lightGold, weight: 700});
    text('Certificate of Achievement', width / 2, 495, 94, {serif: true});
    rule(790, 573, 1310, 573, palette.gold);
    text('PRESENTED TO', width / 2, 664, 28, {color: palette.gold, weight: 700});
    text(result.name, width / 2, 766, 107, {serif: true, weight: 700, max: 1740});
    text('for successfully passing', width / 2, 882, 38, {color: palette.muted});
    text(attempt.title, width / 2, 958, 60, {serif: true, max: 1680});
    rule(210, 1085, width - 210, 1085, palette.gold);
    const details = [
        ['CERTIFICATE NO.', result.certificateId], ['ADMISSION NO.', result.admission],
        ['ISSUED ON', examinationDate(result.certifiedAt)]
    ];
    details.forEach(([label, value], i) => {
        const x = 230 + 550 * i;
        text(label, x, 1171, 23, {align: 'left', color: palette.gold, weight: 700, max: 440});
        text(value, x, 1231, 35, {align: 'left', weight: 700, max: 470});
    });
    text('REHAAN COMPUTERS · EXAMINATION CENTRE', width / 2, 1341, 22, {color: palette.muted, weight: 700});
}

function resultSheet(canvas, attempt) {
    const {result} = attempt;
    const {width, height} = canvas;
    const {text, box, rule, monogram} = paint(canvas);
    box(0, 0, width, height, {fill: palette.ivory});
    box(0, 0, width, 329, {fill: palette.navy});
    monogram(141, 121, 56);
    text('Rehaan Computers', 234, 103, 56, {serif: true, align: 'left', color: palette.ivory});
    text('CHARANGAM, BEERWAH', 237, 166, 24, {align: 'left', color: palette.lightGold, weight: 700});
    rule(81, 218, width - 81, 218, '#6f674f');
    text('Examination Result', 83, 274, 60, {serif: true, color: palette.ivory, align: 'left'});
    rule(0, 329, width, 329, palette.gold, 7);
    text(attempt.title, 82, 407, 48, {serif: true, weight: 700, align: 'left', max: 1036});
    text(result.name, 82, 496, 59, {serif: true, weight: 700, align: 'left', max: 1036});
    text('Admission No.  ' + result.admission, 85, 561, 31, {align: 'left', color: palette.muted, max: 1030});
    box(82, 638, 1036, 382, {fill: palette.paper, stroke: palette.line, radius: 20});
    text('MARKS OBTAINED', 134, 705, 28, {align: 'left', color: palette.gold, weight: 700});
    text(result.score + ' / ' + attempt.total, 127, 843, 123, {serif: true, weight: 700, align: 'left', max: 510});
    const percent = (100 * result.score / attempt.total).toLocaleString('en-IN', {maximumFractionDigits: 1});
    text(percent + '%', 132, 937, 40, {align: 'left', color: palette.muted, weight: 700});
    const badge = result.passed ? {fill: '#e6f0e7', text: '#22583e'} : {fill: '#f6eadf', text: '#764527'};
    box(666, 791, 395, 78, {fill: badge.fill, radius: 10});
    text(result.passed ? 'PASSED' : 'BELOW PASSING MARKS', 863, 831, 30, {color: badge.text, weight: 700, max: 345});
    const details = [
        ['PASSING MARKS', attempt.passing + ' / ' + attempt.total],
        ['EXAM DATE', examinationDate(attempt.submittedAt)]
    ];
    details.forEach(([label, value], i) => {
        const x = 82 + 530 * i;
        box(x, 1094, 506, 190, {fill: palette.paper, stroke: palette.line, radius: 12});
        text(label, x + 35, 1155, 24, {align: 'left', color: palette.gold, weight: 700, max: 420});
        text(value, x + 35, 1216, 43, {serif: true, align: 'left', weight: 700, max: 420});
    });
    rule(82, 1361, width - 82, 1361);
    text('REHAAN COMPUTERS · EXAMINATION CENTRE', 82, 1424, 23, {align: 'left', color: palette.muted, weight: 700});
}

export function makeExamDocument(attempt, isCertificate = false) {
    if (!attempt.result || (isCertificate && !attempt.result.certificateId)) throw Error('This document is awaiting release.');
    const canvas = document.createElement('canvas');
    canvas.width = isCertificate ? 2100 : 1200;
    canvas.height = isCertificate ? 1485 : 1500;
    (isCertificate ? certificate : resultSheet)(canvas, attempt);
    return canvas;
}

function noticeLines(ctx, value) {
    ctx.font = '34px Arial, sans-serif';
    return value.split(/\r?\n/).flatMap(paragraph => {
        const lines = [];
        let line = '';
        for (const word of paragraph.trim().split(/\s+/)) {
            const next = line ? line + ' ' + word : word;
            if (line && ctx.measureText(next).width > 970) { lines.push(line); line = word; }
            else line = next;
        }
        return [...lines, line];
    });
}

export function makeExamNotice(attempt) {
    if (!attempt?.scheduledAt || !attempt.name || !attempt.admission) throw Error('Schedule this exam before downloading the notice.');
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    const measure = canvas.getContext('2d');
    if (!measure) throw Error('This browser cannot export an exam notice.');
    const instructions = noticeLines(measure, attempt.instructions || 'Check in at the Examination Centre before your exam.');
    canvas.height = 1370 + instructions.length * 47;
    const {width, height} = canvas;
    const {ctx, text, box, rule, monogram} = paint(canvas);
    const blue = ctx.createLinearGradient(0, 0, width, 440);
    blue.addColorStop(0, '#0b192c');
    blue.addColorStop(0.62, '#152a46');
    blue.addColorStop(1, '#203b56');
    const gold = ctx.createLinearGradient(0, 0, width, 300);
    gold.addColorStop(0, '#b99557');
    gold.addColorStop(0.45, '#f2ddb1');
    gold.addColorStop(1, '#bc9658');
    box(0, 0, width, height, {fill: palette.ivory});
    box(0, 0, width, 371, {fill: blue});
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, 371);
    ctx.clip();
    for (const radius of [148, 190, 232, 274]) {
        ctx.beginPath();
        ctx.arc(1110, 84, radius, 0, 2 * Math.PI);
        ctx.strokeStyle = '#e9ce962a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }
    ctx.restore();
    box(27, 27, width - 54, height - 54, {stroke: gold, radius: 14});
    box(0, 368, width, 4, {fill: gold});
    monogram(138, 112, 46);
    text('Rehaan Computers', 213, 97, 53, {serif: true, color: palette.ivory, align: 'left', max: 850});
    text('CHARANGAM, BEERWAH', 215, 151, 22, {color: palette.lightGold, align: 'left', weight: 700});
    rule(84, 201, 1116, 201, '#bba06d', 1);
    text('Examination Notice', 82, 270, 78, {serif: true, color: palette.ivory, align: 'left'});
    text(attempt.title, 86, 331, 31, {color: palette.lightGold, align: 'left', weight: 700, max: 1030});

    text('CANDIDATE', 86, 427, 22, {color: palette.gold, align: 'left', weight: 700});
    text(attempt.name, 83, 480, 52, {serif: true, weight: 700, align: 'left', max: 1030});
    text('Admission No. ' + attempt.admission + '  ·  ' + attempt.subject, 86, 533, 28,
        {color: palette.muted, align: 'left', max: 1030});

    box(84, 580, 1032, 157, {fill: blue, radius: 18});
    box(84, 604, 5, 109, {fill: gold, radius: 2});
    text('SCHEDULED START', 120, 624, 22, {align: 'left', color: palette.lightGold, weight: 700});
    text(examinationDateTime(attempt.scheduledAt), 117, 685, 53,
        {align: 'left', serif: true, color: palette.paper, max: 950});

    const items = [
        ['VENUE', 'Rehaan Computers, Charangam'],
        ['EXAM LENGTH', attempt.duration + ' min  ·  ' + attempt.questionCount + ' questions'],
        ['MARKS', attempt.total + ' total  ·  ' + attempt.passing + ' to pass'],
        ['EXAM TIMERS', examClock(examQuestionSeconds(attempt)) + ' each  ·  ' + examClock(examReviewSeconds(attempt.duration)) + ' review'],
    ];
    items.forEach(([label, value], index) => {
        const x = 84 + (index % 2) * 524;
        const y = 765 + Math.floor(index / 2) * 127;
        box(x, y, 508, 110, {fill: palette.paper, stroke: palette.line, radius: 12});
        text(label, x + 28, y + 32, 21, {color: palette.gold, align: 'left', weight: 700});
        text(value, x + 28, y + 73, 31, {align: 'left', weight: 700, max: 452});
    });
    box(84, 1031, 1032, 199 + instructions.length * 47, {fill: '#f2ebdd', radius: 14});
    text('EXAM INSTRUCTIONS', 114, 1076, 22, {align: 'left', color: palette.gold, weight: 700});
    instructions.forEach((line, i) => text(line, 114, 1127 + 47 * i, 34, {align: 'left', max: 970}));
    rule(114, 1129 + instructions.length * 47, 1086, 1129 + instructions.length * 47);
    text('Questions advance automatically. Final review opens before submission.', 114, 1169 + instructions.length * 47,
        27, {align: 'left', color: palette.muted, weight: 700, max: 970});
    text('REHAAN COMPUTERS  ·  EXAMINATION CENTRE', width / 2, height - 72, 23,
        {color: palette.muted, weight: 700});
    return canvas;
}

async function downloadPng(canvas, prefix, number) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('The exam image could not be exported.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const admission = String(number || '').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 48);
    link.download = prefix + (admission || 'student') + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function downloadExamDocument(attempt, isCertificate = false) {
    return downloadPng(makeExamDocument(attempt, isCertificate),
        isCertificate ? 'RC-Exam-Certificate-' : 'RC-Exam-Result-', attempt.result.admission);
}

export function downloadExamNotice(attempt) {
    return downloadPng(makeExamNotice(attempt), 'RC-Exam-Notice-', attempt.admission);
}
