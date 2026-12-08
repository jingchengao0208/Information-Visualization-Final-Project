import { reducedMotion } from "./palette.js";

const ROLL_MS = 390;
const pending = new WeakMap();

function numberGroups(text, tailOnly) {
  const offset = tailOnly ? text.lastIndexOf("→") + 1 : 0;
  return [...text.slice(offset).matchAll(/[+−-]?\d[\d,]*(?:\.\d+)?/g)].map(match => ({
    text: match[0],
    start: offset + match.index
  }));
}

function digitPlaces(text) {
  const decimal = text.indexOf(".");
  const matches = [...text.matchAll(/\d/g)];
  const integerDigits = decimal < 0 ? matches.length : matches.filter(match => match.index < decimal).length;
  return matches.map((match, index) => ({
    digit: match[0],
    index: match.index,
    place: integerDigits - index - 1
  }));
}

const numericValue = text => Number(text.replaceAll(",", "").replace("−", "-"));

export function rollNumber(element, value, { from, delay = 0, tailOnly = false, direction } = {}) {
  if (!element) return;
  const text = String(value);
  const previous = from === undefined ? element.textContent : String(from);
  if (from === undefined && previous === text) return;

  clearTimeout(pending.get(element));
  pending.delete(element);
  element.textContent = text;
  if (previous === text || reducedMotion()) return;

  const groups = numberGroups(text, tailOnly);
  const previousGroups = numberGroups(previous, tailOnly);
  const document = element.ownerDocument;
  const result = document.createDocumentFragment();
  const wait = Number.isFinite(delay) ? Math.max(0, delay) : 0;
  let firstRoll;
  let end = 0;

  groups.forEach((group, index) => {
    result.append(text.slice(end, group.start));
    end = group.start + group.text.length;
    const oldText = previousGroups[index]?.text ?? "";
    const oldDigits = new Map(digitPlaces(oldText).map(({ place, digit }) => [place, digit]));
    const down = direction === -1 || (direction === undefined && numericValue(group.text) < numericValue(oldText));
    const number = document.createElement("span");
    number.className = "atlas-roll-number";
    number.style.setProperty("--roll-duration", `${ROLL_MS}ms`);
    if (wait) number.style.setProperty("--roll-delay", `${wait}ms`);
    if (down) number.classList.add("atlas-roll-down");
    let cursor = 0;

    for (const { digit, index: position, place } of digitPlaces(group.text)) {
      const oldDigit = oldDigits.get(place);
      if (oldDigit === digit) continue;
      number.append(group.text.slice(cursor, position));
      cursor = position + 1;

      const viewport = document.createElement("span");
      viewport.className = "atlas-roll-digit";
      firstRoll ??= viewport;
      const next = document.createElement("span");
      next.className = "atlas-roll-in";
      next.textContent = digit;
      viewport.append(next);
      if (oldDigit !== undefined) {
        const old = document.createElement("span");
        old.className = "atlas-roll-out";
        old.setAttribute("aria-hidden", "true");
        old.dataset.glyph = oldDigit;
        viewport.append(old);
      }
      number.append(viewport);
    }

    number.append(group.text.slice(cursor));
    result.append(cursor ? number : group.text);
  });

  if (!firstRoll) return;
  result.append(text.slice(end));
  element.replaceChildren(result);
  pending.set(element, setTimeout(() => {
    if (element.contains(firstRoll) && element.textContent === text) element.textContent = text;
    pending.delete(element);
  }, ROLL_MS + wait + 80));
}
