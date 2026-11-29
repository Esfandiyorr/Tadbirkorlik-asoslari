type Position = { part: number; offset: number };
const PREFIX = 'sq-reading:';

export function readBookPosition(id: string): Position {
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + id) || 'null');
    if (value && Number.isSafeInteger(value.part) && value.part >= 0) {
      return {
        part: value.part,
        offset: Number.isFinite(value.offset) ? Math.min(1, Math.max(0, value.offset)) : 0,
      };
    }
  } catch {
    // Reading works when browser storage is unavailable.
  }
  return { part: 0, offset: 0 };
}

export function writeBookPosition(id: string, position: Position) {
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify(position));
    localStorage.setItem('sq-last-book', id);
  } catch {
    // Browser storage is optional.
  }
}

export function lastBookId(): string | null {
  try {
    return localStorage.getItem('sq-last-book');
  } catch {
    return null;
  }
}
