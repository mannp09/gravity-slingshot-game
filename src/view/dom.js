export const $ = (id) => document.getElementById(id);

/** Make an element. Text only ever goes in as text. */
export function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Copy, and say so on the button for a moment. */
export async function copy(button, text) {
  const before = button.dataset.words ?? button.textContent;
  button.dataset.words = before;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copy Blocked';
  }
  clearTimeout(button.timer);
  button.timer = setTimeout(() => (button.textContent = before), 1600);
}
