const artwork = new URL('../quiz-art/signature/', import.meta.url);
const fullDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

async function loadArtwork(file) {
  const img = new Image();
  img.src = new URL(file, artwork);
  try {
    await img.decode();
    return img;
  } catch {
    throw new Error('Could not load the poster artwork. Refresh Admin and try again.');
  }
}

export async function drawSignaturePoster({ students, period, monthly, provisional, demo }) {
  const rows = students.slice(0, monthly ? 7 : 3).map((student, i) => ({
    ...student,
    rank: i + 1,
    name: String(student.name ?? 'Student').trim(),
  }));
  const file = monthly ? 'monthly.webp' : 'weekly.webp';
  const [backdrop, ...medallions] = await Promise.all(
    (monthly ? [file, 'silver.webp', 'bronze.webp'] : [file]).map(loadArtwork),
  );
  const canvas = document.createElement('canvas');
  canvas.width = 3072;
  canvas.height = 2048;
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) throw new Error('Image creation is unavailable in this browser.');
  g.setTransform(2, 0, 0, 2, 0, 0);
  const status = demo ? 'Sample standings' : provisional ? 'Provisional standings' : 'Official results';
  const monthDate = new Date(period + '-01T00:00:00Z');
  const monthLabel = Number.isFinite(monthDate.getTime()) ? monthYear.format(monthDate) : period;
  const serif = '"P052", "Palatino Linotype", "Nimbus Roman", Georgia, serif';
  const sans = '"Liberation Sans", Arial, sans-serif';
  function text(s, x, y, {
    font = serif, size = 44, fill = '#fff2d6', tracking = 0, align = 'center', bold = false, max = 0,
  } = {}) {
    g.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.letterSpacing = tracking + 'px';
    if (max && g.measureText(s).width > max) {
      const fitted = Math.floor(size * max / g.measureText(s).width);
      g.font = `${bold ? 'bold ' : ''}${fitted}px ${font}`;
    }
    g.fillStyle = fill;
    g.fillText(s, x, y);
    g.letterSpacing = '0px';
  }
  function caps(s, x, y, options = {}) {
    text(s.toUpperCase(), x, y, { font: sans, bold: true, size: 18, tracking: 3.5, ...options });
  }
  function line(x0, x1, y, color, weight = 1) {
    g.strokeStyle = color;
    g.lineWidth = weight;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
  }
  function foil(x, y, w, h, shades) {
    const gradient = g.createLinearGradient(x, y, x + w, y + h);
    shades.forEach((c, i) => gradient.addColorStop(i / (shades.length - 1), c));
    return gradient;
  }
  function diamond(x, y, r, fill) {
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }
  function clippedRect(x, y, w, h, cut) {
    g.beginPath();
    g.moveTo(x+cut, y);
    g.lineTo(x+w-cut, y);
    g.lineTo(x+w, y+cut);
    g.lineTo(x+w, y+h-cut);
    g.lineTo(x+w-cut, y+h);
    g.lineTo(x+cut, y+h);
    g.lineTo(x, y+h-cut);
    g.lineTo(x, y+cut);
    g.closePath();
  }
  function plaque(x, y, w, h, tones, field, featured = false) {
    const shine = foil(x, y, w, h, tones);
    g.save();
    g.shadowBlur = 22;
    g.shadowOffsetY = 7;
    g.shadowColor = '#0008';
    clippedRect(x, y, w, h, 17);
    g.fillStyle = foil(x, y, w * .15, h, field);
    g.fill();
    g.restore();
    g.lineWidth = featured ? 2.7 : 1.8;
    g.strokeStyle = shine;
    g.stroke();
    clippedRect(x+7, y+7, w-14, h-14, 13);
    g.lineWidth = .75;
    g.strokeStyle = tones[2] + '94';
    g.stroke();
    for (const edge of [x+16, x+w-16]) {
      diamond(edge, y+h/2, 3, tones[2]);
    }
  }
  function polishedRank(n, x, y, size, colors) {
    const foil = g.createLinearGradient(x, y - size*.78, x, y);
    colors.forEach((c, i) => foil.addColorStop(i / (colors.length - 1), c));
    g.save();
    g.shadowBlur = 14;
    g.shadowOffsetY = 5;
    g.shadowColor = '#000a';
    text(String(n), x, y, { size, fill: foil });
    g.restore();
  }
  const score = n => new Intl.NumberFormat('en-IN').format(n);
  const colours = {
    gold: ['#b37c43', '#fff3bd', '#e9b56e', '#ffe8a7'],
    silver: ['#7b889c', '#f3f8ff', '#b9cbe3', '#e4eef9'],
    bronze: ['#9c664a', '#ffe3cc', '#cf9070', '#ffe0c2'],
  };
  if (!monthly) {
    const split = 90;
    const top = 174;
    g.drawImage(backdrop, 0, 0, 1536, split, 0, 0, 1536, top);
    g.drawImage(backdrop, 0, split, 1536, 690 - split, 0, top, 1536, 695 - top);
    g.drawImage(backdrop, 0, 690, 1536, 334, 0, 695, 1536, 329);
    const start = new Date(period.slice(0, 10) + 'T00:00:00Z');
    const end = new Date(start.getTime() + 6 * 86400000);
    const opening = Number.isFinite(start.getTime()) ? dayMonth.format(start) : '';
    caps('RC Learn   ·   Rehaan Computers', 768, 65, { fill: '#e5be7d', size: 17, tracking: 5.2 });
    text('Weekly quiz results', 768, 124, { fill: '#fff1ce', size: 68 });
    text(opening ? opening + ' – ' + fullDate.format(end) : period, 768, 155, { size: 20, font: sans, fill: '#e0d9ce' });
    line(488, 586, 148, '#d4ad7654');
    line(950, 1048, 148, '#d4ad7654');
    diamond(481, 148, 3.5, '#d5ad72');
    diamond(1055, 148, 3.5, '#d5ad72');
    const field = {
      gold: ['#342612', '#101623', '#1f170f'],
      silver: ['#1c2939', '#101724', '#101620'],
      bronze: ['#2e1f1d', '#151a25', '#1d1417'],
    };
    const design = {
      1: { x: 768, rankY: 516, size: 185, label: 'Champion', metal: 'gold' },
      2: { x: 337, rankY: 560, size: 119, label: 'Second place', metal: 'silver' },
      3: { x: 1202, rankY: 560, size: 119, label: 'Third place', metal: 'bronze' },
    };
    for (const person of rows) {
      const { x, rankY, size, label, metal } = design[person.rank];
      const shade = colours[metal];
      polishedRank(person.rank, x, rankY, size, shade);
      const champion = person.rank === 1;
      const plateWidth = champion ? 430 : 391;
      plaque(x - plateWidth/2, champion ? 705 : 717, plateWidth, champion ? 238 : 226,
        shade, field[metal], champion);
      const ruleY = champion ? 742 : 749;
      line(x - 154, x - 106, ruleY - 6, shade[2] + '96');
      line(x + 106, x + 154, ruleY - 6, shade[2] + '96');
      caps(label, x, ruleY, { size: champion ? 18 : 16, fill: shade[3] });
      const words = person.name.trim().toLowerCase().replace(/(^|[\s-])\p{L}/gu, c => c.toUpperCase()).split(/\s+/);
      const last = words.pop();
      text(words.join(' '), x, 800, { size: champion ? 48 : 43, max: plateWidth - 47 });
      text(last, x, 845, { size: champion ? 48 : 43, max: plateWidth - 47 });
      text(score(person.score) + ' points', x, 891, { size: 25, fill: shade[3] });
      if (person.badge) caps(person.badge + ' tier', x, 921, {
        size: 12, tracking: 2.25, fill: '#dabbab',
      });
    }
    line(509, 1027, 952, '#d5b3735e');
    caps(status + '   ·   Charangam, Beerwah', 768, 976, { size: 11, fill: '#e2caa2', tracking: 3.3 });
  } else {
    g.drawImage(backdrop, 0, 0, 1536, 1024);
    caps('RC Learn   ·   Rehaan Computers', 768, 61, { fill: '#694524', size: 18, tracking: 5.5 });
    text('Monthly Top 7', 768, 151, { size: 96, fill: '#3e1518' });
    caps(monthLabel, 768, 201, { size: 18, fill: '#67401f', tracking: 4.5 });
    line(528, 752, 230, '#aa7934a6');
    line(784, 1008, 230, '#aa7934a6');
    diamond(768, 230, 7, '#a67531');
    diamond(768, 230, 3, '#f2d38b');
    line(163, 500, 786, '#e4ad5a93');
    polishedRank(1, 337, 561, 160, colours.gold);
    caps('Monthly champion', 330, 758, { size: 20, tracking: 4.5, fill: '#ffe3ac' });
    text(rows[0].name, 330, 824, { size: 62, fill: '#fff2db', max: 440 });
    text(score(rows[0].score) + ' points', 330, 871, { size: 29, fill: '#ffe6bd' });
    if (rows[0].badge) caps(rows[0].badge + ' tier', 330, 901, { size: 13, fill: '#ebc88e' });
    const left = 690;
    const right = 1431;
    caps(status, left, 309, { align: 'left', size: 14, fill: '#79543a', tracking: 3 });
    line(1000, right, 304, '#a67b4b82');
    const width = (right - left - 20) / 2;
    const honours = [
      { metal: 'silver', title: 'Second place', field: ['#23314a', '#111e32', '#1f2c42'] },
      { metal: 'bronze', title: 'Third place', field: ['#51262b', '#331820', '#44202a'] },
    ];
    honours.forEach(({ metal, title, field }, i) => {
      const x = left + (width + 20) * i;
      const c = x + width / 2;
      const border = colours[metal];
      const row = rows[i + 1];
      if (!row) return;
      const { name, score: points, badge } = row;
      plaque(x, 334, width, 281, border, field);
      g.save();
      g.shadowColor = '#0008';
      g.shadowBlur = 15;
      g.shadowOffsetY = 3;
      g.drawImage(medallions[i], c - 70, 347, 140, 140);
      g.restore();
      polishedRank(i + 2, c, 432, 57, border);
      line(c - 143, c - 92, 498, border[2] + '83');
      line(c + 92, c + 143, 498, border[2] + '83');
      caps(title, c, 502, { size: 15, fill: border[3], tracking: 2.6 });
      text(name, c, 550, { size: 43, max: width - 38, fill: '#fff2df' });
      text(score(points) + ' points', c, 581, { size: 24, fill: border[3] });
      if (badge) caps(badge + ' tier', c, 602, { size: 10.5, fill: '#e0cfc4', tracking: 1.8 });
    });
    caps('Rank', left + 7, 657, { align: 'left', size: 14, fill: '#724a31', tracking: 2.6 });
    caps('Student', 810, 657, { align: 'left', size: 14, fill: '#724a31', tracking: 2.6 });
    caps('Tier', 1272, 657, { align: 'right', size: 14, fill: '#724a31', tracking: 2.6 });
    caps('Points', right - 30, 657, { align: 'right', size: 14, fill: '#724a31', tracking: 2.6 });
    line(left, right, 669, '#a67b4ba1');
    rows.slice(3).forEach(({ name, score: points, badge }, i) => {
      const y = 712 + i * 55;
      text(String(i + 4).padStart(2, '0'), 731, y, { size: 33, fill: '#6e4035' });
      text(name, 810, y, { align: 'left', size: 36, fill: '#391a18', max: 350 });
      if (badge) caps(badge, 1272, y - 3, { align: 'right', size: 13, fill: '#795238', tracking: 2 });
      text(score(points), right - 30, y, { align: 'right', size: 34, fill: '#4d241d' });
      line(left, right - 17, y + 14, '#966f4075');
    });
    line(left, 1220, 926, '#966f40a1');
    caps('Charangam, Beerwah', 955, 956, { size: 13, tracking: 3.3, fill: '#714b2e' });
  }
  return canvas;
}
