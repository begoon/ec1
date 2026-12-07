import { byOpcode, hex, type Instruction } from "./ec1isa";
import { decodeReal, encodeReal, parseReal, realText } from "./ec1real";

const O = 8;
const G = 4;
const L = 2;
const E = 1;
const encoder = new TextEncoder();
const wordHex = (word: number) => hex(word >>> 0, 8);
const relation = (left: number, right = 0) => left === right ? E : left < right ? L : G;
const signedWord = (value: bigint) => Number(BigInt.asIntN(32, value));

interface Runtime {
  readByte?: () => number;
  write?: (data: Uint8Array) => void;
  diagnostic?: (message: string) => void;
  trace?: boolean;
  maxSteps?: number;
}

export class Machine {
  readonly memory: Uint8Array;
  readonly view: DataView;
  ilc: number;
  ccr = 0;
  halted = false;
  steps = 0;
  tracing: boolean;
  private nextInput: number | undefined;
  private traceDetails: string[] | undefined;

  constructor(image: { memory: Uint8Array; entry: number }, private runtime: Runtime = {}) {
    this.memory = image.memory;
    this.view = new DataView(this.memory.buffer, this.memory.byteOffset, this.memory.byteLength);
    this.ilc = image.entry;
    this.tracing = runtime.trace ?? false;
  }

  register(index: number) {
    return this.view.getInt32(index * 4);
  }

  private setRegister(index: number, value: number) {
    this.view.setInt32(index * 4, value);
  }

  private alignWord(address: number) {
    if (address & 3) throw new Error(`word addressing at ${hex(address, 4)}`);
  }

  private readWord(address: number) {
    this.alignWord(address);
    const word = this.view.getInt32(address);
    this.traceDetails?.push(`[${hex(address, 4)}]=${word} (${wordHex(word)})`);
    return word;
  }

  private writeWord(address: number, value: number) {
    this.alignWord(address);
    this.view.setInt32(address, value);
    this.traceDetails?.push(`[${hex(address, 4)}]<-${value | 0} (${wordHex(value)})`);
  }

  private integerResult(register: number, result: bigint) {
    const word = signedWord(result);
    this.setRegister(register, word);
    this.ccr = BigInt(word) === result ? relation(word) : O;
  }

  run() {
    while (!this.halted) this.step();
  }

  step() {
    if (this.halted) return;
    let pc = this.ilc;
    let subject = false;
    for (;;) {
      const tracing = this.tracing;
      let mnemonic = "";
      try {
        if (this.steps >= (this.runtime.maxSteps ?? Infinity)) throw new Error("instruction limit reached");
        if (pc & 1) throw new Error(subject ? "execute address" : "illegal instruction address");
        const first = this.memory[pc];
        const instruction = byOpcode.get(first & 127);
        if (!instruction) throw new Error(`unimplemented instruction ${hex(first & 127, 2)}`);
        const short = instruction.format === "RR";
        const size = short ? 2 : 4;
        if (!short && pc === 0xfffe) throw new Error("wraparound instruction");
        const fields = this.memory[pc + 1];
        const r1 = fields >>> 4;
        const r2 = fields & 15;
        const address = short ? 0 : this.view.getUint16(pc + 2);
        const immediate = (r2 << 16) | address;
        const indirect = Boolean(first & 128);
        const oldRegister = this.register(r1);
        const oldCCR = this.ccr;
        const { operation, format } = instruction;
        mnemonic = instruction.mnemonic;
        this.traceDetails = tracing ? [] : undefined;
        if (!subject) this.ilc = (pc + size) & 0xffff;
        this.steps++;

        let effective: number | undefined;
        if (format === "RR") {
          if (!operation.endsWith("String")) {
            effective = indirect ? this.register(r2) & 0xffff : r2 * 4;
            this.traceDetails?.push(indirect ? `R${hex(r2, 1)} low16 -> ${hex(effective, 4)}` : `4 * ${r2} -> ${hex(effective, 4)}`);
          }
        } else if (format !== "IM" && !(operation === "supervisor" && [0, 4, 8, 9, 15].includes(r1))) {
          let base = address;
          if (indirect) {
            if (address & 1) throw new Error(`indirect address at ${hex(address, 4)}`);
            base = this.view.getUint16(address);
            this.traceDetails?.push(`pointer [${hex(address, 4)}] = ${hex(base, 4)}`);
          }
          const index = operation.endsWith("Multiple") || r2 === 0 ? 0 : this.register(r2) & 0xffff;
          effective = (base + index) & 0xffff;
          this.traceDetails?.push(`${hex(base, 4)} + ${hex(index, 4)} -> ${hex(effective, 4)}`);
        }

        this.execute(instruction, r1, r2, immediate, effective ?? 0);
        if (tracing) {
          const bytes = [...this.memory.slice(pc, pc + size)];
          bytes[0] = first;
          bytes[1] = fields;
          if (!short) {
            bytes[2] = address >>> 8;
            bytes[3] = address & 255;
          }
          const operand = format === "IM" ? `#${hex(immediate, 5)}` : short
            ? `${indirect ? "*" : ""}R${hex(r2, 1)}`
            : `${indirect ? "*" : ""}${hex(address, 4)},R${hex(r2, 1)}`;
          const details = this.traceDetails!.join(", ");
          const newRegister = this.register(r1);
          const firstField = hex(r1, 1);
          const register = instruction.mask || operation === "supervisor" || operation === "execute" ? "" :
            `R${firstField}=${oldRegister} (${wordHex(oldRegister)}) -> ${newRegister} (${wordHex(newRegister)})`;
          this.runtime.diagnostic?.([
            hex(pc, 4),
            bytes.map(byte => hex(byte, 2)).join(""),
            `${mnemonic},${firstField} ${operand}`,
            details,
            register,
            `CCR ${hex(oldCCR, 1)} -> ${hex(this.ccr, 1)}`,
            `ILC ${hex(this.ilc, 4)}`,
          ].filter(Boolean).join("  "));
        }
        this.traceDetails = undefined;
        if (operation !== "execute") return;
        pc = effective!;
        subject = true;
      } catch (error) {
        this.traceDetails = undefined;
        throw new Error(`${hex(pc, 4)}${mnemonic ? " " + mnemonic : ""}: ${(error as Error).message}`);
      }
    }
  }

  private execute(instruction: Instruction, r1: number, r2: number, immediate: number, address: number) {
    const { operation, format } = instruction;
    const character = format === "CH";
    const original = this.register(r1);
    const operand = () => {
      if (format === "IM") {
        if (instruction.immediate === "real") return immediate << 12;
        return instruction.immediate === "logical" ? immediate : (immediate << 12) >> 12;
      }
      if (!character) return this.readWord(address);
      const byte = this.memory[address];
      this.traceDetails?.push(`[${hex(address, 4)}]=${byte} (${hex(byte, 2)})`);
      return byte;
    };
    const store = (value: number) => {
      if (character) {
        this.memory[address] = value;
        this.traceDetails?.push(`[${hex(address, 4)}]<-${value & 255} (${hex(value & 255, 2)})`);
      } else this.writeWord(address, value);
    };
    const result = (value: number, flags = relation(value)) => {
      this.setRegister(r1, value);
      this.ccr = flags;
    };

    switch (operation) {
      case "execute":
        return;
      case "supervisor":
        this.supervisor(r1, r2, address);
        return;
      case "address":
        this.setRegister(r1, address);
        return;
      case "branchSet":
        if (this.ccr & r1) this.ilc = address;
        return;
      case "branchReset":
        if (!(this.ccr & r1)) this.ilc = address;
        return;
      case "link":
        this.setRegister(r1, this.ilc);
        this.ilc = address;
        return;
      case "saveCondition":
        store(this.ccr & r1 ? -1 : 0);
        return;
      case "compareString":
      case "moveString":
        this.stringOperation(operation === "compareString", r1, r2);
        return;
      case "loadMultiple":
      case "storeMultiple": {
        const count = ((r2 - r1) & 15) + 1;
        this.alignWord(address);
        const targets = Array.from({ length: count }, (_, i) => (address + i * 4) & 0xffff);
        const registers = Array.from({ length: count }, (_, i) => (r1 + i) & 15);
        if (operation === "loadMultiple") targets.map(target => this.readWord(target)).forEach((word, i) => this.setRegister(registers[i], word));
        else registers.map(register => this.register(register)).forEach((word, i) => this.writeWord(targets[i], word));
        return;
      }
      case "load":
        result(operand());
        return;
      case "negative":
        this.integerResult(r1, -BigInt(operand()));
        return;
      case "store":
        store(original);
        this.ccr = relation(character ? original & 255 : original);
        return;
      case "swap": {
        const value = operand();
        store(original);
        result(character ? (original & ~255) | value : value, relation(value));
        return;
      }
      case "compare":
        this.ccr = relation(character ? original & 255 : original, operand());
        return;
      case "minimum":
      case "maximum": {
        const value = operation === "minimum" ? Math.min(original, operand()) : Math.max(original, operand());
        result(value, relation(value, original));
        return;
      }
      case "and":
      case "or":
      case "xor":
      case "not": {
        const right = operand();
        let value = operation === "and" ? original & right : operation === "or" ? original | right :
          operation === "xor" ? original ^ right : ~right;
        if (character) value &= 255;
        const allOnes = character ? 255 : -1;
        result(character ? (original & ~255) | value : value, value === allOnes ? G : value === 0 ? E : L);
        return;
      }
      case "add":
        this.integerResult(r1, BigInt(original) + BigInt(operand()));
        return;
      case "subtract":
        this.integerResult(r1, BigInt(original) - BigInt(operand()));
        return;
      case "reverseSubtract":
        this.integerResult(r1, BigInt(operand()) - BigInt(original));
        return;
      case "multiply":
        this.integerResult(r1, BigInt(original) * BigInt(operand()));
        return;
      case "divide":
      case "reverseDivide":
      case "remainder":
      case "reverseRemainder": {
        const right = operand();
        const reverse = operation.startsWith("reverse");
        const dividend = BigInt(reverse ? right : original);
        const divisor = BigInt(reverse ? original : right);
        if (divisor === 0n) throw new Error("zero divisor");
        const positiveDivisor = divisor < 0n ? -divisor : divisor;
        const remainder = ((dividend % positiveDivisor) + positiveDivisor) % positiveDivisor;
        if (operation.toLowerCase().endsWith("remainder")) result(Number(remainder));
        else this.integerResult(r1, (dividend - remainder) / divisor);
        return;
      }
      case "float": {
        const value = encodeReal([BigInt(operand()), 1n]);
        result(value);
        return;
      }
      case "fix":
      case "floor":
      case "ceiling": {
        const [n, d] = decodeReal(operand());
        const integral = n / d;
        const remainder = n % d;
        if (operation === "fix") {
          const word = signedWord(integral);
          if (BigInt(word) === integral) result(word);
          else result(0, O | E);
        } else {
          const adjust = operation === "floor" && remainder < 0n ? -1n : operation === "ceiling" && remainder > 0n ? 1n : 0n;
          result(encodeReal([integral + adjust, 1n]));
        }
        return;
      }
      case "realAdd":
      case "realSubtract":
      case "reverseRealSubtract":
      case "realMultiply":
      case "realDivide":
      case "reverseRealDivide": {
        const [a, b] = decodeReal(original);
        const [c, d] = decodeReal(operand());
        this.traceDetails?.push(`real left=${realText(original)}, right=${Number(c) / Number(d)}`);
        let n: bigint;
        let denominator: bigint;
        switch (operation) {
          case "realAdd": n = a * d + c * b; denominator = b * d; break;
          case "realSubtract": n = a * d - c * b; denominator = b * d; break;
          case "reverseRealSubtract": n = c * b - a * d; denominator = b * d; break;
          case "realMultiply": n = a * c; denominator = b * d; break;
          case "realDivide": n = a * d; denominator = b * c; break;
          case "reverseRealDivide": n = c * b; denominator = d * a; break;
        }
        if (!denominator) throw new Error("zero divisor");
        const value = encodeReal([n, denominator]);
        this.traceDetails?.push(`real result=${realText(value)}`);
        result(value);
        return;
      }
      case "shiftLogical":
      case "shiftCircular":
      case "shiftArithmetic":
      case "shiftReal": {
        const count = (address << 16) >> 16;
        const magnitude = BigInt(Math.min(Math.abs(count), 32));
        const bits = BigInt(original >>> 0);
        if (operation === "shiftCircular") {
          const shift = count & 31;
          result(((original << shift) | (original >>> ((32 - shift) & 31))) | 0);
        } else if (operation === "shiftReal") {
          const absolute = Math.abs(original);
          let fraction = BigInt(absolute & 0xffffff);
          fraction = (count >= 0 ? fraction << (magnitude * 4n) : fraction >> (magnitude * 4n)) & 0xffffffn;
          if (!fraction) {
            result(0);
            return;
          }
          const exponent = (absolute >>> 24) - count;
          if (exponent < 0 || exponent > 127) throw new Error("real format");
          result(((exponent << 24) + Number(fraction)) * (original < 0 ? -1 : 1));
        } else {
          const arithmetic = operation === "shiftArithmetic";
          const source = arithmetic ? BigInt(original) : bits;
          const wide = count >= 0 ? source << magnitude : source >> magnitude;
          const value = signedWord(wide);
          const lost = count >= 0
            ? wide !== (arithmetic ? BigInt(value) : BigInt(value >>> 0))
            : !arithmetic && (wide << magnitude) !== source;
          result(value, relation(value) | (lost ? O : 0));
        }
        return;
      }
      default:
        throw new Error(`missing implementation for ${instruction.mnemonic}`);
    }
  }

  private stringOperation(compare: boolean, mask: number, r2: number) {
    const second = (r2 + 1) & 15;
    const descriptor = this.register(second);
    let source = this.register(r2) & 0xffff;
    let target = descriptor & 0xffff;
    let remaining = descriptor >>> 16;
    const stride = (mask << 28) >> 28;
    if (compare) this.ccr = E;
    while (remaining) {
      if (compare) {
        this.ccr = relation(this.memory[source], this.memory[target]);
        if (this.ccr !== E) break;
      } else this.memory[target] = this.memory[source];
      remaining--;
      source = (source + stride) & 0xffff;
      target = (target + 1) & 0xffff;
    }
    this.setRegister(r2, source);
    this.setRegister(second, (remaining << 16) | target);
  }

  private peekInput() {
    return this.nextInput ??= this.runtime.readByte?.() ?? -1;
  }

  private takeInput() {
    const byte = this.peekInput();
    this.nextInput = undefined;
    return byte;
  }

  private inputToken() {
    const isSpace = (byte: number) => byte === 32 || (byte >= 9 && byte <= 13);
    while (isSpace(this.peekInput())) this.takeInput();
    let token = "";
    while (this.peekInput() >= 0 && !isSpace(this.peekInput())) token += String.fromCharCode(this.takeInput());
    if (!token) throw new Error("end of input");
    return token;
  }

  private supervisor(service: number, r2: number, address: number) {
    switch (service) {
      case 0:
        this.halted = true;
        return;
      case 1: {
        this.alignWord(address);
        const token = this.inputToken();
        const number = Number(token);
        if (!/^[+-]?\d+$/.test(token) || !Number.isInteger(number) || number < -2147483648 || number > 2147483647) {
          throw new Error(`invalid input integer ${token}`);
        }
        this.writeWord(address, number);
        return;
      }
      case 2:
        this.alignWord(address);
        this.writeWord(address, encodeReal(parseReal(this.inputToken())));
        return;
      case 3: {
        let byte = this.takeInput();
        while (byte === 0) byte = this.takeInput();
        if (byte < 0) throw new Error("end of input");
        const guestByte = byte === 10 ? 12 : byte;
        this.memory[address] = guestByte;
        this.traceDetails?.push(`[${hex(address, 4)}]<-${guestByte} (${hex(guestByte, 2)})`);
        return;
      }
      case 4:
        for (let byte = this.takeInput(); byte >= 0 && byte !== 10; byte = this.takeInput()) { /* discard record */ }
        return;
      case 5: {
        const word = this.readWord(address);
        this.runtime.write?.(encoder.encode(`${word} `));
        return;
      }
      case 6: {
        const word = this.readWord(address);
        this.runtime.write?.(encoder.encode(`${realText(word)} `));
        return;
      }
      case 7: {
        const byte = this.memory[address];
        this.traceDetails?.push(`[${hex(address, 4)}]=${byte} (${hex(byte, 2)})`);
        if (byte !== 0) this.runtime.write?.(Uint8Array.of(byte === 0x0c ? 10 : byte === 0x1c ? 12 : byte));
        return;
      }
      case 8:
        this.runtime.write?.(Uint8Array.of(10));
        return;
      case 9:
        if (r2 > 1) throw new Error("trace selector must be 0 or 1");
        this.tracing = r2 === 1;
        return;
      case 10: {
        const descriptor = this.readWord(address);
        this.dump(descriptor & 0xffff, descriptor >>> 16);
        return;
      }
      default:
        throw new Error(`unsupported supervisor service ${hex(service, 1)}`);
    }
  }

  dump(low: number, high: number) {
    if (!Number.isInteger(low) || !Number.isInteger(high) || low < 0 || high >= 65536 || high < low) throw new Error("invalid dump range");
    let previous = "";
    let repeats = 0;
    const reportRepeats = () => {
      if (repeats) this.runtime.diagnostic?.(`  * previous line repeated ${repeats} time(s)`);
      repeats = 0;
    };
    for (let address = low; address <= high; address += 16) {
      const bytes = this.memory.slice(address, Math.min(address + 16, high + 1));
      const octets = [...bytes].map(byte => hex(byte, 2)).join(" ");
      if (octets === previous) {
        repeats++;
        continue;
      }
      reportRepeats();
      previous = octets;
      const chars = [...bytes].map(byte => byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : ".").join("");
      const words: string[] = [];
      for (let at = Math.ceil(address / 4) * 4; at + 3 < address + bytes.length; at += 4) {
        const word = this.view.getInt32(at);
        words.push(`${word}/${realText(word)}`);
      }
      const opcodes: string[] = [];
      for (let at = Math.ceil(address / 2) * 2; at + 1 < address + bytes.length; at += 2) {
        opcodes.push(byOpcode.get(this.memory[at] & 127)?.mnemonic ?? "?");
      }
      this.runtime.diagnostic?.(`${hex(address, 4)}  ${octets.padEnd(47)}  |${chars}|  ${words.join(" ")}  ${opcodes.join(" ")}`);
    }
    reportRepeats();
  }
}
