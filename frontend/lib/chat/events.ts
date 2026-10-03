/** Window event that asks the active composer to take focus (new chat, `/` shortcut). */
export const FOCUS_COMPOSER_EVENT = 'refinery:focus-composer';

export function requestComposerFocus() {
  window.dispatchEvent(new CustomEvent(FOCUS_COMPOSER_EVENT));
}
