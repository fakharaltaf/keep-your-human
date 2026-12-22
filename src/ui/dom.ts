// Tiny DOM helpers for the HTML interface layer.
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string | null | undefined)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) e.append(k);
  return e;
}

export const sprite = (name: string, alt = '') => el('img', { src: `${import.meta.env.BASE_URL}sprites/${name}.svg`, alt, draggable: 'false' });

export function button(label: string, onClick: () => void, cls = 'btn', icon?: string) {
  const b = el('button', { type: 'button', class: cls }, icon ? sprite(icon) : null, el('span', { text: label }));
  b.addEventListener('click', onClick);
  return b;
}

export const ui = () => document.getElementById('ui')!;
