import { byMnemonic } from "./ec1isa";
import { writeImage } from "./ec1hex";
import { encodeReal, parseReal } from "./ec1real";

const identifier = /^[A-Z_][A-Z_0-9]*$/i;
const integer = /^[+-]?(?:0x[\da-f]+|\d+)$/i;
const symbolOffset = /^([A-Z_][A-Z_0-9]*)([+-](?:0x[\da-f]+|\d+))?$/i;
export const directives = new Set([
  "DEF", "REF", "MAP", "DSC", "DSF", "END",
  ".ALIGN", ".ASCII", ".BYTE", ".ENTRY", ".HALF", ".ORG", ".REAL", ".SPACE", ".WORD",
]);

export class AssemblyDiagnostic extends Error {
  constructor(readonly line: number, readonly column: number, readonly detail: string, prefix: string) {
    super(`${prefix}: ${detail}`);
  }
}

type SourceFile = "main" | "support";

interface SourceLine { raw: string; file: SourceFile; line: number }

export interface Emission {
  file: SourceFile;
  line: number;
  address: number;
  length: number;
}

function diagnostic({ raw, file, line }: SourceLine, error: unknown) {
  const detail = (error as Error).message;
  const token = /^(?:unknown instruction or directive|unknown symbol or invalid integer|invalid register|invalid 4-bit field|invalid real|duplicate label) (\S+)/.exec(detail)?.[1]
    ?? /^(?:DEF|REF|MAP) (\S+) needs a definition/.exec(detail)?.[1];
  const tokens = [...raw.matchAll(/[^\s,;:*]+/g)];
  const match = token ? tokens.find(part => part[0] === token) : tokens.find(part => isOperation(part[0]));
  const column = (match?.index ?? raw.search(/\S|$/)) + 1;
  return new AssemblyDiagnostic(line, column, detail, `${file === "support" ? "support line" : "line"} ${line}`);
}

function isOperation(token: string) {
  const mnemonic = token.toUpperCase();
  return byMnemonic.has(mnemonic) || directives.has(mnemonic);
}

function readStatement(raw: string) {
  if (/^\s*\*/.test(raw)) return { tokens: [] };
  const explicit = /^\s*([A-Z_][A-Z_0-9]*)\s*:/i.exec(raw);
  const bare = /^([A-Z_][A-Z_0-9]*)\s+([.A-Z_][A-Z_0-9]*)(?=\s|,|;|$)/i.exec(raw);
  const label = explicit?.[1] ?? (bare && !isOperation(bare[1]) && isOperation(bare[2]) ? bare[1] : undefined);
  const statement = raw.slice(explicit?.[0].length ?? label?.length ?? 0);
  const tokens: string[] = [];
  let end = 0;
  for (const token of statement.matchAll(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^\s,;"']+|;/g)) {
    const separator = statement.slice(end, token.index);
    if (token[0] === ";" && /^\s*$/.test(separator)) return { label, tokens };
    if (!(tokens.length ? /^(?:\s+|\s*,\s*)$/ : /^\s*$/).test(separator) || token[0] === ";") {
      throw new Error("invalid operand separator");
    }
    tokens.push(token[0]);
    end = token.index + token[0].length;
  }
  const tail = statement.slice(end).trim();
  if (/^["']/.test(tail)) throw new Error("unterminated string");
  if (tail) throw new Error("trailing operand separator");
  return { label, tokens };
}

function numeric(token: string) {
  const sign = token.startsWith("-") ? -1 : 1;
  return sign * Number(token.replace(/^[+-]/, ""));
}

function range(value: number, low: number, high: number) {
  if (!Number.isSafeInteger(value) || value < low || value > high) {
    throw new Error(`value ${value} outside ${low}..${high}`);
  }
  return value;
}

function field(token: string, useRegister: boolean, allowRegister = useRegister) {
  const value = allowRegister ? token.replace(/^R/i, "") : token;
  if (/^[0-9A-F]$/i.test(value)) return parseInt(value, 16);
  if (integer.test(value)) return range(numeric(value), 0, 15);
  throw new Error(`invalid ${useRegister ? "register" : "4-bit field"} ${token}`);
}

function stringBytes(token: string) {
  const value: unknown = JSON.parse(token);
  if (typeof value !== "string") throw new Error("expected a double-quoted string");
  return [...value].map(char => range(char.codePointAt(0)!, 0, 255));
}

export function assembleWithMap(source: string, support = "") {
  const labels = new Map<string, number>();
  const declarations: { kind: "DEF" | "REF" | "MAP"; symbol: string; site: SourceLine }[] = [];
  const bytes = new Map<number, number>();
  const pending: { address: number; site: SourceLine; build: () => number[] }[] = [];
  let location = 0x0040;
  let start: { token: string; site: SourceLine } | undefined;
  let firstInstruction: number | undefined;
  let ended = false;

  function value(token: string) {
    if (integer.test(token)) return numeric(token);
    const expression = symbolOffset.exec(token);
    if (expression) {
      const base = labels.get(expression[1].toUpperCase());
      if (base !== undefined) return base + (expression[2] ? numeric(expression[2]) : 0);
    }
    throw new Error(`unknown symbol or invalid integer ${token}`);
  }

  function emit(site: SourceLine, size: number, build: () => number[]) {
    range(location + size, 0, 65536);
    pending.push({ address: location, site, build });
    location += size;
  }

  const lines: SourceLine[] = ([["support", support], ["main", source]] as const).flatMap(([file, text]) =>
    text.split(/\r?\n/).map((raw, index) => ({ raw, file, line: index + 1 })),
  );
  for (const site of lines) {
    const { raw } = site;
    try {
      const { label, tokens } = readStatement(raw);
      if (!label && !tokens.length) continue;
      if (ended) throw new Error("statement after END");
      const [name, ...args] = tokens;
      const mnemonic = name?.toUpperCase();
      // The book's DSF places its label on a word boundary.
      if (mnemonic === "DSF") location = Math.ceil(location / 4) * 4;
      if (label) {
        const key = label.toUpperCase();
        if (labels.has(key)) throw new Error(`duplicate label ${label}`);
        labels.set(key, range(location, 0, 65535));
      }
      if (!mnemonic) continue;

      function expect(count: number) {
        if (args.length !== count) throw new Error(`${mnemonic} expects ${count} operands`);
      }
      function constant() {
        expect(1);
        if (!integer.test(args[0])) throw new Error(`${mnemonic} requires an integer literal`);
        return numeric(args[0]);
      }

      switch (mnemonic) {
        case ".ORG":
          location = range(constant(), 0, 65535);
          continue;
        case ".ALIGN": {
          const multiple = range(constant(), 1, 65536);
          location = Math.ceil(location / multiple) * multiple;
          continue;
        }
        case ".SPACE": {
          const size = range(constant(), 0, 65536);
          emit(site, size, () => new Array<number>(size).fill(0));
          continue;
        }
        case ".ENTRY":
        case "END":
          expect(1);
          if (start) throw new Error("entry address already specified");
          start = { token: args[0], site };
          ended = mnemonic === "END";
          continue;
        case "DEF":
        case "REF":
        case "MAP":
          expect(1);
          if (!identifier.test(args[0])) throw new Error(`${mnemonic} requires a symbol name`);
          declarations.push({ kind: mnemonic, symbol: args[0], site });
          continue;
        case "DSC": {
          expect(1);
          if (!/^'(?:[^'\\]|\\['\\])'$/u.test(args[0])) throw new Error("DSC requires one single-quoted character");
          const value = args[0].slice(1, -1).replace(/^\\/, "").codePointAt(0)!;
          emit(site, 1, () => [range(value, 0, 255)]);
          continue;
        }
        case ".BYTE":
        case ".HALF":
        case ".WORD":
        case ".REAL":
        case "DSF":
        case ".ASCII": {
          if (!args.length) throw new Error(`${mnemonic} requires data`);
          const width = mnemonic === ".BYTE" ? 1 : mnemonic === ".HALF" ? 2 : 4;
          if (mnemonic === ".ASCII") {
            const data = args.flatMap(stringBytes);
            emit(site, data.length, () => data);
          } else {
            emit(site, args.length * width, () => args.flatMap(token => {
              const data = mnemonic === ".REAL" || mnemonic === "DSF" ? encodeReal(parseReal(token)) :
                range(value(token), -(2 ** (width * 8 - 1)), 2 ** (width * 8) - 1);
              return Array.from({ length: width }, (_, i) => (data >>> (8 * (width - i - 1))) & 255);
            }));
          }
          continue;
        }
      }

      const instruction = byMnemonic.get(mnemonic);
      if (!instruction) throw new Error(`unknown instruction or directive ${name}`);
      const { opcode, format, operation, mask, immediate } = instruction;
      const short = format === "RR";
      if (operation.endsWith("Multiple")) expect(3);
      else if (short || format === "IM" || args.length !== 3) expect(2);
      const first = field(args[0], !mask && operation !== "supervisor", operation === "supervisor" || !mask);
      const indirect = args[1].startsWith("*");
      const operand = indirect ? args[1].slice(1) : args[1];
      if (indirect && (format === "IM" || operation.endsWith("String"))) throw new Error(`${mnemonic} ignores indirection`);
      const head = opcode | (indirect ? 128 : 0);
      if (location & 1) throw new Error("instruction address must be even");
      firstInstruction ??= location;

      emit(site, short ? 2 : 4, () => {
        if (short) return [head, (first << 4) | field(operand, true)];
        if (format === "IM") {
          let data: number;
          if (immediate === "real") {
            data = /^0x/i.test(operand)
              ? range(value(operand), 0, 0xfffff) : encodeReal(parseReal(operand), 3);
          } else {
            const low = immediate === "logical" ? 0 : -0x80000;
            const high = immediate === "logical" || /^0x/i.test(operand) ? 0xfffff : 0x7ffff;
            data = range(value(operand), low, high);
          }
          data &= 0xfffff;
          return [head, (first << 4) | (data >>> 16), (data >>> 8) & 255, data & 255];
        }
        const address = range(value(operand), -32768, 65535);
        return [head, (first << 4) | field(args[2] ?? "0", true), (address >>> 8) & 255, address & 255];
      });
    } catch (error) {
      throw diagnostic(site, error);
    }
  }

  const symbols: { kind: "DEF" | "MAP"; name: string; address: number }[] = [];
  for (const { kind, symbol, site } of declarations) {
    const address = labels.get(symbol.toUpperCase());
    if (address === undefined) throw diagnostic(site, new Error(`${kind} ${symbol} needs a definition in the input sources`));
    if (kind !== "REF") symbols.push({ kind, name: symbol, address });
  }

  const emissions: Emission[] = [];
  for (const { address, site, build } of pending) {
    try {
      const data = build();
      data.forEach((byte, index) => {
        const target = address + index;
        if (bytes.has(target)) throw new Error(`overlapping data at 0x${target.toString(16)}`);
        bytes.set(target, byte);
      });
      if (data.length) emissions.push({ file: site.file, line: site.line, address, length: data.length });
    } catch (error) {
      throw diagnostic(site, error);
    }
  }
  let entry = firstInstruction ?? 0x40;
  if (start) {
    try {
      entry = range(value(start.token), 0, 65535);
      if (entry & 1) throw new Error("entry address must be even");
    } catch (error) {
      throw diagnostic(start.site, error);
    }
  }
  return { image: writeImage(bytes, entry), symbols, byteCount: bytes.size, emissions };
}

export function assemble(source: string, support?: string) {
  return assembleWithMap(source, support).image;
}
