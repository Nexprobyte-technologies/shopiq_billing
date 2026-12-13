export function computeEan13CheckDigit(digits12: string): string {
  const sum = digits12.split('').reduce((acc, ch, idx) => {
    const n = Number(ch);
    return acc + (Number.isFinite(n) ? n : 0) * (idx % 2 === 0 ? 1 : 3);
  }, 0);
  const mod = sum % 10;
  return String((10 - mod) % 10);
}

export function buildBarcodeCandidate(): string {
  // 12-digit body (India prefix 890 + time/random digits) + EAN-13 check digit
  const timePart = Date.now().toString().slice(-7);
  const randPart = Math.floor(100 + Math.random() * 900).toString();
  const body = `890${timePart}${randPart}`.slice(0, 12).padEnd(12, '0');
  return `${body}${computeEan13CheckDigit(body)}`;
}

export function normalizeBarcode(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/[\s\r\n\t]+/g, '');
}

export function isBlankBarcode(value: unknown): boolean {
  return normalizeBarcode(value).length === 0;
}

export function generateUniqueEan13(used: Iterable<string> = []): string {
  const taken = new Set<string>();
  for (const value of used) {
    const normalized = normalizeBarcode(value);
    if (normalized) taken.add(normalized);
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = buildBarcodeCandidate();
    if (!taken.has(candidate)) return candidate;
  }

  // Deterministic fallback that is extremely unlikely to collide.
  const body = `99${Date.now().toString().slice(-10)}`.slice(0, 12).padEnd(12, '0');
  return `${body}${computeEan13CheckDigit(body)}`;
}
