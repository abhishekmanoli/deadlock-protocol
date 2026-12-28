import { Vector } from '../algorithms/bankersAlgorithm';

export function formatVector(vec: Vector, labels?: string[]): string {
  if (!labels) return `[${vec.join(', ')}]`;
  return vec.map((v, i) => `${labels[i] ?? `R${i}`}:${v}`).join(' · ');
}

export function formatSequence(labels: string[]): string {
  return labels.length > 0 ? labels.join(' → ') : '—';
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
