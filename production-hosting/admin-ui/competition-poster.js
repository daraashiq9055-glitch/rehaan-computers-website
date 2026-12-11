import { drawSignaturePoster } from './signature-poster-art.js?v=1';

export async function downloadFame({ students, period, monthly = false, provisional = false, demo = false }) {
  if (!Array.isArray(students) || !students.length) {
    throw new Error('No submitted scores for this period yet.');
  }
  const safePeriod = String(period ?? '');
  const canvas = await drawSignaturePoster({ students, period: safePeriod, monthly, provisional, demo });
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Image export failed. Please retry.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const title = monthly ? 'Monthly-Top-7' : 'Weekly-Top-3';
  link.download = 'RC-Learn-' + title + '-' + safePeriod.replace(/[^a-z0-9-]/gi, '-') + '.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return blob;
}
