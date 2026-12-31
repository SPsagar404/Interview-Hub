import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('src/app/globals.css', 'utf8');
const token = (name: string) => {
  const hex = new RegExp(`--color-${name}: #([0-9a-f]{6})`).exec(css)?.[1];
  if (!hex) throw new Error(`No token ${name}`);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
const white = [255, 255, 255];

it.each(['ink', 'subtle', 'muted-text', 'accent-dark'])('%s is AA text on both grounds', (name) => {
  expect(ratio(token(name), white)).toBeGreaterThanOrEqual(4.5);
  expect(ratio(token(name), token('bg'))).toBeGreaterThanOrEqual(4.5);
});
it.each(['subtle', 'accent-text', 'good-text', 'info-text', 'warn-text', 'danger-text', 'accent-dark'])('%s is AA on its own badge tint', (name) => {
  expect(ratio(token(name), token(name).map((v) => v * 0.11 + 255 * 0.89))).toBeGreaterThanOrEqual(4.5);
});
it('input edges reach 3:1', () => expect(ratio(token('control'), white)).toBeGreaterThanOrEqual(3));
