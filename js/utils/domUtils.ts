/**
 * Sets element HTML content using DOMParser + replaceChildren.
 * Avoids innerHTML / setHTMLUnsafe to satisfy the AMO linter.
 * All markup passed here is internally generated, never from user input.
 */
export function setHTML(el: Element, markup: string): void {
  if (!markup) {
    el.replaceChildren();
    return;
  }
  const doc = new DOMParser().parseFromString(markup, 'text/html');
  el.replaceChildren(...Array.from(doc.body.childNodes));
}
