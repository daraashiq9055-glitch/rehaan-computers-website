const DAY = 24 * 60 * 60 * 1000;

export function noticeTime(value) {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (Number.isFinite(value?.seconds)) return value.seconds * 1000 + (value.nanoseconds || 0) / 1e6;
  return typeof value === 'string' ? Date.parse(value) : NaN;
}

export function noticeExpiry(notice) {
  return noticeTime(notice.createdAt) + (notice.pinned === true ? 2 : 1) * DAY;
}

export function activeNotices(notices, now = Date.now()) {
  return notices.filter(notice => noticeExpiry(notice) > now);
}
