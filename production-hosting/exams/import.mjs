import {optionTextKey, repeatedOptions} from './option-text.mjs';

const maxRows = 1000;
const maxBytes = 10 * 1024 * 1024;
const local = (element, name) => [...element.getElementsByTagNameNS('*', name)];
const compact = value => String(value ?? '').trim();
const fold = value => compact(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
const header = value => fold(value).replace(/[^a-z0-9]/g, '');
const labels = ['A', 'B', 'C', 'D'];
const trueFalse = options => fold(options[0]) === 'true' && fold(options[1]) === 'false';
const difficultyLevels = ['easy', 'intermediate', 'hard'];
const difficultyAliases = new Map([['beginner', 'easy'], ['medium', 'intermediate'], ['moderate', 'intermediate'],
    ['difficult', 'hard'], ['advanced', 'hard']]);
const normalizeLevel = value => {
    const level = fold(value);
    return difficultyAliases.get(level) || level || 'intermediate';
};

const explicitKey = /^(?:correct\s+)?(?:answer(?:\s+key)?|ans\.?|option|choice)(?:\s*[:=.-]\s*|\s+)/i;
const multipleKeys = /^\s*\(?[A-D1-4]\)?\s*(?:[,;/&+–—-]|\band\b|\bor\b)\s*\(?[A-D1-4]\)?(?:$|\s*[,;/&+–—-])/i;

export function answerIndex(value, options = []) {
    const raw = compact(value);
    if (!raw) return null;
    const exact = text => {
        const value = optionTextKey(text);
        const find = normalize => options.flatMap((option, index) =>
            normalize(optionTextKey(option)) === normalize(value) ? [index] : []);
        const matches = find(v => v);
        if (matches.length) return matches.length === 1 ? matches[0] : null;
        const folded = find(v => v.toLowerCase());
        return folded.length === 1 ? folded[0] : null;
    };
    const text = raw.replace(explicitKey, '').trim();
    const direct = text.match(/^(?:\(([A-D1-4])\)|\[([A-D1-4])\]|([A-D1-4])[.):]?)$/i);
    const marked = text.match(/^[-_]+([A-D])[-_]*$|^([A-D])[-_]+$/i);
    const label = (direct || marked)?.slice(1).find(Boolean);
    if (label) return /^[1-4]$/.test(label) ? Number(label) - 1 : label.toUpperCase().charCodeAt(0) - 65;
    const matchingText = exact(raw) ?? exact(text);
    if (matchingText !== null) return matchingText;
    const labeled = text.match(/^(?:\(([A-D])\)|([A-D])[.):\-])\s*(.+)$/i);
    if (!labeled) return null;
    const index = (labeled[1] || labeled[2]).toUpperCase().charCodeAt(0) - 65;
    return exact(labeled[3]) === index ? index : null;
}

export function markedAnswerIssue(item) {
    if (Number.isInteger(item.answer) && item.answer >= 0 && item.answer < item.options.length) return '';
    return item.originalKey && multipleKeys.test(item.originalKey.replace(explicitKey, '')) ?
        'Multiple answers marked. Choose one correct option.' : 'Missing or invalid answer';
}

export function rowIssues(item) {
    const issues = [];
    if (!compact(item.prompt)) issues.push('Missing question');
    if (item.prompt?.length > 1200) issues.push('Question is too long');
    if (item.options.length === 2) {
        if (!trueFalse(item.options)) issues.push('Use True followed by False');
    } else if (item.options.length !== 4 || item.options.some(value => !compact(value))) issues.push('Missing option');
    if (item.options.some(value => value?.length > 350)) issues.push('Option is too long');
    const repeated = repeatedOptions(item.options);
    if (repeated) issues.push('Options ' + repeated.map(i => labels[i]).join(' and ') + ' have identical text.');
    const answerIssue = markedAnswerIssue(item);
    if (answerIssue) issues.push(answerIssue);
    if (!Number.isInteger(item.marks) || item.marks < 1 || item.marks > 100) issues.push('Invalid marks');
    if (item.difficulty != null && !difficultyLevels.includes(item.difficulty)) issues.push('Choose a difficulty');
    return issues;
}

function finish(entries) {
    if (!entries.length) throw Error('No questions were found. Use question, option A–D, and correct answer columns, or paste a labeled question.');
    if (entries.length > maxRows) throw Error('Import 1,000 rows or fewer at a time.');
    const known = new Set();
    return entries.map((entry, index) => {
        const choices = labels.map((_, i) => compact(entry.options?.[i]));
        const options = trueFalse(choices) && !choices[2] && !choices[3] ? ['True', 'False'] : choices;
        const item = {
            row: entry.row || index + 2,
            prompt: compact(entry.prompt), options,
            originalKey: compact(entry.key),
            answer: answerIndex(entry.key, options),
            marks: entry.marks === undefined || entry.marks === null || compact(entry.marks) === '' ? 1 : Number(entry.marks),
            kind: /practical|scenario|application/i.test(compact(entry.kind)) ? 'practical' : 'theory',
            difficulty: normalizeLevel(entry.difficulty)
        };
        const key = fold(item.prompt);
        item.duplicate = Boolean(key && known.has(key));
        known.add(key);
        return {...item, issues: [...rowIssues(item), ...(item.duplicate ? ['Duplicate question'] : [])]};
    });
}

const aliases = {
    prompt: ['question', 'questiontext', 'prompt', 'mcq'],
    a: ['optiona', 'a', 'choicea', 'option1'],
    b: ['optionb', 'b', 'choiceb', 'option2'],
    c: ['optionc', 'c', 'choicec', 'option3'],
    d: ['optiond', 'd', 'choiced', 'option4'],
    key: ['correctans', 'correctanswer', 'answer', 'answerkey', 'correctoption'],
    marks: ['marks', 'mark', 'points', 'weight'],
    kind: ['kind', 'category', 'questiontype', 'typeofquestion'],
    difficulty: ['difficulty', 'difficultylevel', 'level']
};

function fromTable(rows) {
    const start = rows.findIndex(row => row.cells.some(cell => aliases.prompt.includes(header(cell))) &&
        [aliases.a, aliases.b].every(group => row.cells.some(cell => group.includes(header(cell)))));
    if (start < 0) return [];
    const headings = rows[start].cells.map(header);
    const positions = Object.fromEntries(Object.entries(aliases).map(([field, names]) => [field, headings.findIndex(label => names.includes(label))]));
    return rows.slice(start + 1).filter(row => row.cells.some(compact)).map(row => ({
        row: row.row, prompt: row.cells[positions.prompt],
        options: ['a', 'b', 'c', 'd'].map(label => row.cells[positions[label]]),
        key: row.cells[positions.key], marks: row.cells[positions.marks], kind: row.cells[positions.kind],
        difficulty: row.cells[positions.difficulty]
    }));
}

function delimited(text, delimiter) {
    const rows = [];
    let cells = [], cell = '', quotes = false, row = 1, start = 1;
    for (let i = 0; i <= text.length; i++) {
        const character = i === text.length ? '\n' : text[i];
        if (character === '"') {
            if (!quotes && !cell) quotes = true;
            else if (quotes && text[i + 1] === '"') { cell += '"'; i++; }
            else if (quotes) quotes = false;
            else cell += character;
        } else if (character === delimiter && !quotes) {
            cells.push(cell); cell = '';
        } else if (character === '\n') {
            if (quotes) cell += '\n';
            else {
                cells.push(cell);
                rows.push({row: start, cells});
                cells = []; cell = ''; start = row + 1;
            }
            row++;
        } else if (character !== '\r') {
            cell += character;
        }
    }
    if (quotes) throw Error('The file contains an unclosed quoted cell.');
    return rows;
}

export function parseText(text) {
    const value = String(text).replace(/^\uFEFF/, '');
    if (value.length > 1600000) throw Error('Use a smaller question set.');
    for (const delimiter of ['\t', ',', ';', '|']) {
        if (!value.split(/\r?\n/, 5).some(line => line.includes(delimiter))) continue;
        let items = [];
        try { items = fromTable(delimited(value, delimiter)); } catch { /* Try labeled text below. */ }
        if (items.length) return finish(items);
    }
    const entries = [];
    let record = null;
    const flush = () => { if (record?.prompt) entries.push(record); };
    for (const [index, raw] of value.split(/\r?\n/).entries()) {
        const line = compact(raw);
        if (!line) continue;
        const question = line.match(/^(?:question\s*(?:\d+\s*)?[:.)-]\s*|q\s*\d+\s*[.):\-]\s*|\d+\s*[.)]\s*)(.+)/i);
        const option = line.match(/^(?:option\s*)?\(?([A-D])\s*[).:\-]\s*(.*)/i);
        const key = line.match(/^(?:correct\s*(?:answer|ans)|answer\s*key|answer|ans)\s*[:=.-]\s*(.*)/i);
        const marks = line.match(/^(?:marks?|points)\s*[:=.-]\s*(\d+)/i);
        const kind = line.match(/^(?:type|kind)\s*[:=.-]\s*(.*)/i);
        const difficulty = line.match(/^(?:difficulty|level)\s*[:=.-]\s*(.*)/i);
        if (question) {
            flush();
            record = {row: Math.max(2, index + 1), prompt: question[1], options: []};
        } else if (option && record) record.options[option[1].toUpperCase().charCodeAt(0) - 65] = option[2];
        else if (key && record) record.key = key[1];
        else if (marks && record) record.marks = marks[1];
        else if (kind && record) record.kind = kind[1];
        else if (difficulty && record) record.difficulty = difficulty[1];
        else if (!record || record.options.filter(compact).length === 4) {
            flush();
            record = {row: Math.max(2, index + 1), prompt: line, options: []};
        } else if (!record.options.filter(compact).length) record.prompt += ' ' + line;
    }
    flush();
    if (!entries.some(item => item.options.some(compact))) {
        throw Error('Paste the question, its options and Answer: on separate lines. For True/False, use A. True and B. False.');
    }
    return finish(entries);
}

function xml(bytes) {
    const text = new TextDecoder().decode(bytes);
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('The file contains an unsupported XML document.');
    const document = new DOMParser().parseFromString(text, 'application/xml');
    if (local(document, 'parsererror').length) throw Error('The file contains invalid XML.');
    return document;
}

async function openOffice(file, match) {
    const {unzipSync} = await import('./vendor/fflate.mjs');
    let expanded = 0;
    return unzipSync(new Uint8Array(await file.arrayBuffer()), {
        filter: item => {
            if (!match.test(item.name)) return false;
            expanded += item.originalSize;
            if (item.originalSize > 12 * 1024 * 1024 || expanded > 24 * 1024 * 1024) throw Error('The document expands beyond the import limit.');
            return true;
        }
    });
}

function position(cell) {
    const letters = (cell.getAttribute('r') || 'A').match(/^[A-Z]+/)?.[0] || 'A';
    return [...letters].reduce((sum, character) => sum * 26 + character.charCodeAt(0) - 64, 0) - 1;
}

async function excel(file) {
    const files = await openOffice(file, /^xl\/(?:sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/);
    const ss = files['xl/sharedStrings.xml'];
    const strings = ss ? local(xml(ss), 'si').map(node => local(node, 't').map(t => t.textContent).join('')) : [];
    const names = Object.keys(files).filter(name => name.startsWith('xl/worksheets/')).sort();
    for (const name of names) {
        const rows = local(xml(files[name]), 'row').slice(0, maxRows + 25).map((node, index) => {
            const cells = [];
            for (const cell of local(node, 'c')) {
                const col = position(cell);
                if (col > 100) continue;
                const value = local(cell, 'v')[0]?.textContent;
                const type = cell.getAttribute('t');
                cells[col] = type === 's' ? strings[Number(value)] : type === 'inlineStr' ?
                    local(cell, 't').map(part => part.textContent).join('') : value;
            }
            return {row: Number(node.getAttribute('r')) || index + 1, cells};
        });
        const items = fromTable(rows);
        if (items.length) return finish(items);
    }
    throw Error('No matching question sheet was found. Use columns for question, options and correct answer.');
}

async function word(file) {
    const files = await openOffice(file, /^word\/document\.xml$/);
    if (!files['word/document.xml']) throw Error('This Word document could not be read.');
    const doc = xml(files['word/document.xml']);
    const line = node => local(node, 't').map(item => item.textContent).join('');
    for (const table of local(doc, 'tbl')) {
        const rows = local(table, 'tr').map((row, i) => ({row: i + 1, cells: local(row, 'tc').map(line)}));
        const items = fromTable(rows);
        if (items.length) return finish(items);
    }
    return parseText(local(doc, 'p').map(line).join('\n'));
}

let ocrModule;
async function ocrWorker() {
    ocrModule ||= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = new URL('./vendor/tesseract.min.js', import.meta.url);
        script.onload = () => globalThis.Tesseract ? resolve(globalThis.Tesseract) : reject(Error('The scan reader did not load.'));
        script.onerror = () => reject(Error('The scan reader did not load.'));
        document.head.append(script);
    }).catch(error => { ocrModule = null; throw error; });
    const ocr = await ocrModule;
    return ocr.createWorker('eng', 1, {
        workerBlobURL: false,
        workerPath: new URL('./vendor/tesseract-worker.min.js', import.meta.url).href,
        corePath: new URL('./vendor/ocr/', import.meta.url).href,
        langPath: new URL('./vendor/ocr/', import.meta.url).href,
        cacheMethod: 'none'
    });
}

async function imageText(image) {
    const worker = await ocrWorker();
    try { return (await worker.recognize(image)).data.text; }
    finally { await worker.terminate(); }
}

async function pdf(file) {
    const library = await import('./vendor/pdf.mjs');
    library.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.mjs', import.meta.url).href;
    const loading = library.getDocument({data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false,
        useWasm: false, disableFontFace: true});
    let reader;
    try {
        reader = await loading.promise;
        if (reader.numPages > 40) throw Error('Split PDFs longer than 40 pages.');
        const pages = [];
        for (let i = 1; i <= reader.numPages; i++) {
            const page = await reader.getPage(i);
            const content = await page.getTextContent();
            const text = content.items.map(item => item.str ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
            if (text.trim().length > 10) pages.push(text);
            else {
                if (reader.numPages > 10) throw Error('Split scanned PDFs into files of up to 10 pages.');
                const canvas = document.createElement('canvas');
                const unscaled = page.getViewport({scale: 1});
                const viewport = page.getViewport({scale: Math.min(1.6, 1800 / Math.max(unscaled.width, unscaled.height))});
                canvas.width = Math.ceil(viewport.width);
                canvas.height = Math.ceil(viewport.height);
                await page.render({canvasContext: canvas.getContext('2d'), canvas, viewport}).promise;
                pages.push(await imageText(canvas));
            }
            page.cleanup();
        }
        return parseText(pages.join('\n'));
    } finally {
        await loading.destroy();
    }
}

export async function importQuestions(file) {
    if (!file?.size || file.size > maxBytes) throw Error('Choose a file between 1 byte and 10 MB.');
    const extension = file.name.split('.').at(-1)?.toLowerCase();
    if (['xlsx', 'xlsm'].includes(extension)) return excel(file);
    if (extension === 'docx') return word(file);
    if (extension === 'pdf') return pdf(file);
    if (['txt', 'csv', 'tsv'].includes(extension)) return parseText(await file.text());
    if (['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(extension)) {
        const preview = await createImageBitmap(file);
        try {
            const scale = Math.min(1, 2400 / Math.max(preview.width, preview.height));
            const image = document.createElement('canvas');
            image.width = Math.ceil(preview.width * scale);
            image.height = Math.ceil(preview.height * scale);
            image.getContext('2d').drawImage(preview, 0, 0, image.width, image.height);
            return parseText(await imageText(image));
        } finally { preview.close(); }
    }
    throw Error('Convert this file to Excel (.xlsx), Word (.docx), PDF, CSV, plain text, or an image. You can also paste the questions.');
}
