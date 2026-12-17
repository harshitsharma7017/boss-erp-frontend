import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// The first visit to a lazy route compiles its whole chunk inside a findBy. On a busy machine that took
// up to 2.5 s, over the 1 s default. Keep this below Vitest's 5 s test timeout, so a page that really
// hangs still fails, and fails with the query's own message.
configure({ asyncUtilTimeout: 4000 });

// jsdom has no modal <dialog> support; this is enough for open state, Escape and close events.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

// jsdom has no canvas; blurhash placeholders and image preparation fall back quietly.
HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext;
