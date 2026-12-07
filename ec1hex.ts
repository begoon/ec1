import { hex } from "./ec1isa";

function checksum(digits: string) {
  return hex([...digits].reduce((sum, digit) => sum + parseInt(digit, 16), 0) & 15, 1);
}

export function writeImage(bytes: Map<number, number>, entry: number) {
  const records: string[] = [];
  let data = "";
  function flush() {
    const payload = hex(records.length & 0xfff, 3) + data;
    records.push((checksum(payload) + payload).padEnd(80));
    data = "";
  }
  const addresses = [...bytes.keys()].sort((a, b) => a - b);
  for (let i = 0; i < addresses.length;) {
    const start = addresses[i];
    let value = "";
    while (value.length < 30 && addresses[i] === start + value.length / 2) {
      value += hex(bytes.get(addresses[i++])!, 2);
    }
    const group = hex(value.length / 2, 1) + hex(start, 4) + value;
    if (data.length + group.length > 76) flush();
    data += group;
  }
  if (data) flush();
  return [...records, ("END" + hex(entry, 4)).padEnd(80)].join("\n") + "\n";
}

export function readImage(source: string, warn: (message: string) => void = () => {}) {
  const memory = new Uint8Array(65536);
  const lines = source.split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  let entry: number | undefined;
  let sequence = 0;
  for (const [index, line] of lines.entries()) {
    const fail = (message: string): never => { throw new Error(`load record ${index + 1}: ${message}`); };
    if (entry !== undefined) fail("data follows END");
    if (line.length > 80 || /[^0-9A-FN ]/.test(line)) fail("invalid record");
    if (/^END[0-9A-F]{4} *$/.test(line)) {
      entry = parseInt(line.slice(3, 7), 16);
      continue;
    }
    const useful = line.split(" ", 1)[0];
    if (!/^[0-9A-F]{4,}$/.test(useful)) fail("invalid record header or data");
    if (checksum(useful.slice(1)) !== useful[0]) fail("checksum mismatch");
    const actual = parseInt(useful.slice(1, 4), 16);
    if (actual !== sequence) warn(`load record ${index + 1}: expected sequence ${hex(sequence, 3)}, got ${hex(actual, 3)}`);
    sequence = (actual + 1) & 0xfff;
    for (let i = 4; i < useful.length;) {
      const count = parseInt(useful[i++], 16);
      if (i + 4 + count * 2 > useful.length) fail("incomplete data group");
      const address = parseInt(useful.slice(i, i + 4), 16);
      i += 4;
      if (address + count > memory.length) fail("data group exceeds memory");
      for (let byte = 0; byte < count; byte++, i += 2) memory[address + byte] = parseInt(useful.slice(i, i + 2), 16);
    }
  }
  if (entry === undefined) throw new Error("missing END record");
  return { memory, entry };
}
