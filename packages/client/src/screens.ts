import {
  CHARACTER_NAME_PATTERN,
  CLOTHING_PALETTE,
  HAIR_PALETTE,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  USERNAME_PATTERN,
  type CreateCharacterRequest,
} from '@game/shared';
import { api, errorText, tokenStore } from './api.js';

/** Small DOM helper: element with attributes and children. Text is set with textContent only. */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...kids: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

function field(label: string, input: HTMLInputElement): HTMLLabelElement {
  return el('label', {}, label, input);
}

function showIn(host: HTMLElement, card: HTMLElement): void {
  host.replaceChildren(card);
  host.hidden = false;
  card.querySelector('input')?.focus();
}

/** Sign in or sign up. Resolves with the token once the server accepts. */
export function authScreen(host: HTMLElement): Promise<string> {
  return new Promise((resolve) => {
    let signingUp = false;
    const user = el('input', {
      name: 'username',
      autocomplete: 'username',
      required: '',
      maxlength: '20',
    });
    const pass = el('input', {
      name: 'password',
      type: 'password',
      required: '',
      minlength: String(MIN_PASSWORD_LENGTH),
      maxlength: String(MAX_PASSWORD_LENGTH),
    });
    const email = el('input', {
      name: 'email',
      type: 'email',
      autocomplete: 'email',
      maxlength: '254',
    });
    const age = el('input', { name: 'age', type: 'checkbox' });
    const signUpOnly = el(
      'div',
      { class: 'signup-only' },
      field('Email (for a later password reset)', email),
      el('label', { class: 'check' }, age, ' I am 13 or older'),
    );
    const msg = el('p', { class: 'msg', role: 'alert' });
    const submit = el('button', { type: 'submit' });
    const toggle = el('button', { type: 'button', class: 'link' });
    const title = el('h1');

    function mode(up: boolean): void {
      signingUp = up;
      title.textContent = up ? 'Create account' : 'Sign in';
      submit.textContent = up ? 'Sign up' : 'Sign in';
      toggle.textContent = up ? 'I already have an account' : 'Create an account';
      signUpOnly.hidden = !up;
      email.required = up;
      pass.autocomplete = up ? 'new-password' : 'current-password';
      msg.textContent = '';
    }
    mode(false);
    toggle.addEventListener('click', () => mode(!signingUp));

    const form = el(
      'form',
      { novalidate: '' },
      field('Username', user),
      field('Password', pass),
      signUpOnly,
      msg,
      submit,
      toggle,
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void (async () => {
        const username = user.value.trim();
        if (!USERNAME_PATTERN.test(username))
          return void (msg.textContent = 'Username: 3 to 20 letters, digits or _.');
        if (pass.value.length < MIN_PASSWORD_LENGTH)
          return void (msg.textContent = `Password: at least ${MIN_PASSWORD_LENGTH} characters.`);
        if (signingUp && !age.checked)
          return void (msg.textContent = 'You must be 13 or older to play.');
        submit.disabled = true;
        msg.textContent = '';
        try {
          const r = signingUp
            ? await api.register({
                username,
                password: pass.value,
                email: email.value.trim(),
                ageConfirmed: true,
              })
            : await api.login({ username, password: pass.value });
          tokenStore.set(r.token);
          host.hidden = true;
          resolve(r.token);
        } catch (err) {
          msg.textContent = errorText(err);
          submit.disabled = false;
        }
      })();
    });
    showIn(host, el('div', { class: 'card' }, title, form));
  });
}

/** Pick name, hair and clothing. Resolves once the server has saved the character. */
export function characterScreen(host: HTMLElement, token: string): Promise<void> {
  return new Promise((resolve) => {
    let hair: number = HAIR_PALETTE[3];
    let clothing: number = CLOTHING_PALETTE[0];
    const name = el('input', { name: 'name', required: '', maxlength: '16', autocomplete: 'off' });
    const msg = el('p', { class: 'msg', role: 'alert' });
    const preview = el('div', { class: 'preview', 'aria-hidden': 'true' });

    function swatches(
      label: string,
      palette: readonly number[],
      pick: (c: number) => void,
      current: () => number,
    ) {
      const row = el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': label });
      for (const c of palette) {
        const b = el('button', {
          type: 'button',
          role: 'radio',
          'aria-label': hex(c),
          style: `background:${hex(c)}`,
        });
        b.addEventListener('click', () => {
          pick(c);
          refresh();
        });
        row.append(b);
      }
      const refresh = (): void => {
        Array.from(row.children).forEach((b, i) =>
          b.setAttribute('aria-checked', String(palette[i] === current())),
        );
        preview.style.setProperty('--hair', hex(hair));
        preview.style.setProperty('--clothing', hex(clothing));
      };
      refresh();
      return row;
    }
    const hairRow = swatches(
      'Hair colour',
      HAIR_PALETTE,
      (c) => (hair = c),
      () => hair,
    );
    const clothRow = swatches(
      'Clothing colour',
      CLOTHING_PALETTE,
      (c) => (clothing = c),
      () => clothing,
    );

    const submit = el('button', { type: 'submit' }, 'Start playing');
    const form = el(
      'form',
      { novalidate: '' },
      field('Character name', name),
      el('p', {}, 'Hair'),
      hairRow,
      el('p', {}, 'Clothing'),
      clothRow,
      preview,
      msg,
      submit,
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void (async () => {
        const n = name.value.trim();
        if (!CHARACTER_NAME_PATTERN.test(n))
          return void (msg.textContent =
            'Name: 3 to 16 letters, digits, spaces, _ or -, starting with a letter.');
        submit.disabled = true;
        try {
          const body: CreateCharacterRequest = { name: n, hair, clothing };
          await api.createCharacter(body, token);
          host.hidden = true;
          resolve();
        } catch (err) {
          msg.textContent = errorText(err);
          submit.disabled = false;
        }
      })();
    });
    showIn(host, el('div', { class: 'card' }, el('h1', {}, 'Create your character'), form));
  });
}

/** Full-page notice, for example when the same character logs in somewhere else. */
export function noticeScreen(
  host: HTMLElement,
  text: string,
  button: string,
  onClick: () => void,
): void {
  const b = el('button', { type: 'button' }, button);
  b.addEventListener('click', onClick);
  showIn(host, el('div', { class: 'card' }, el('p', {}, text), b));
}
