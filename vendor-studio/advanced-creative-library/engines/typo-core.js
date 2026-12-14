/**
 * Shared Accessible Typography Engine
 * - Grapheme/word/line splitting via Intl.Segmenter
 * - Preserves full readable text for screen readers via aria-label & aria-hidden spans
 * - Clean deterministic restore() returning original DOM content untouched
 * License: MIT (Clean-room original studio engine)
 */

export function segmentGraphemes(text, locale = 'fr') {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter(locale, { granularity: 'grapheme' });
    return [...seg.segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

export function splitAccessibleText(element, { mode = 'words', wrapMask = false, locale = 'fr' } = {}) {
  const doc = element.ownerDocument;
  const originalHTML = element.innerHTML;
  const originalAria = element.getAttribute('aria-label');
  const rawText = (element.textContent || '').replace(/\s+/g, ' ').trim();

  if (!rawText) {
    return { text: '', units: [], restore() {} };
  }

  element.setAttribute('aria-label', rawText);
  element.textContent = '';

  const units = [];
  const words = rawText.split(' ');

  words.forEach((word, wIdx) => {
    const wordSpan = doc.createElement('span');
    wordSpan.setAttribute('aria-hidden', 'true');
    wordSpan.style.display = 'inline-block';
    wordSpan.style.whiteSpace = 'pre';
    if (wrapMask) {
      wordSpan.style.overflow = 'hidden';
      wordSpan.style.verticalAlign = 'top';
    }

    if (mode === 'chars') {
      const graphemes = segmentGraphemes(word, locale);
      graphemes.forEach((ch) => {
        const inner = doc.createElement('span');
        inner.className = 'wds-char';
        inner.textContent = ch;
        inner.style.display = 'inline-block';
        inner.style.willChange = 'transform, font-variation-settings';
        wordSpan.appendChild(inner);
        units.push(inner);
      });
    } else {
      const inner = doc.createElement('span');
      inner.className = 'wds-word';
      inner.textContent = word;
      inner.style.display = 'inline-block';
      inner.style.willChange = 'transform, opacity';
      wordSpan.appendChild(inner);
      units.push(inner);
    }

    element.appendChild(wordSpan);
    if (wIdx < words.length - 1) {
      const space = doc.createTextNode(' ');
      element.appendChild(space);
    }
  });

  return {
    text: rawText,
    units,
    restore() {
      element.innerHTML = originalHTML;
      if (originalAria === null) element.removeAttribute('aria-label');
      else element.setAttribute('aria-label', originalAria);
    }
  };
}

export function buildVariationString(axes) {
  return Object.entries(axes)
    .map(([tag, val]) => `"${tag}" ${Number(val).toFixed(1)}`)
    .join(', ');
}
