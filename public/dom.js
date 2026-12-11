export const $ = id => document.getElementById(id);

export function node(tag, attributes = {}, ...children) {
  const result = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== null) result.setAttribute(name, value);
  }
  result.append(...children.flat().filter(value => value !== undefined && value !== null));
  return result;
}

export const button = (text, attributes = {}) => node('button', { type: 'button', ...attributes }, text);
export const option = (value, text) => node('option', { value }, text);
