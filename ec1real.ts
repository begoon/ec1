export type Ratio = readonly [numerator: bigint, denominator: bigint];

export function decodeReal(word: number): Ratio {
  const signed = word | 0;
  const magnitude = Math.abs(signed);
  const fraction = BigInt(magnitude & 0xffffff) * (signed < 0 ? -1n : 1n);
  const power = ((magnitude >>> 24) - 64 - 6) * 4;
  return power >= 0 ? [fraction << BigInt(power), 1n] : [fraction, 1n << BigInt(-power)];
}

export function encodeReal([numerator, denominator]: Ratio, digits = 6): number {
  if (!numerator) return 0;
  const negative = (numerator < 0n) !== (denominator < 0n);
  let n = numerator < 0n ? -numerator : numerator;
  let d = denominator < 0n ? -denominator : denominator;
  let exponent = 64;
  while (n >= d && exponent <= 127) {
    d <<= 4n;
    exponent++;
  }
  while (n * 16n < d && exponent >= 0) {
    n <<= 4n;
    exponent--;
  }
  if (exponent < 0 || exponent > 127) throw new Error("real format");
  const magnitude = (exponent << (digits * 4)) + Number((n << BigInt(digits * 4)) / d);
  return negative ? -magnitude : magnitude;
}

export function parseReal(token: string): Ratio {
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(token);
  if (!match || !(match[2] || match[3])) throw new Error(`invalid real ${token}`);
  const fraction = match[3] ?? "";
  const n = BigInt(match[1] + (match[2] + fraction));
  if (!n) return [0n, 1n];
  const power = Number(match[4] ?? 0) - fraction.length;
  if (Math.abs(power) > 1000) throw new Error("real format");
  return power >= 0 ? [n * 10n ** BigInt(power), 1n] : [n, 10n ** BigInt(-power)];
}

export function realText(word: number) {
  const [n, d] = decodeReal(word);
  return String(Number(n) / Number(d));
}
