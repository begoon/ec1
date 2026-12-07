import { expect, test } from "bun:test";
import { assemble } from "./ec1asm";
import { assembleWithMap, AssemblyDiagnostic } from "./ec1assembler";
import { readImage } from "./ec1hex";
import { byOpcode } from "./ec1isa";
import { Machine } from "./ec1sim";

function run(source: string, input = "", support?: string, maxSteps = 100) {
  let cursor = 0;
  let output = "";
  const diagnostics: string[] = [];
  const machine = new Machine(readImage(assemble(source, support)), {
    readByte: () => cursor < input.length ? input.charCodeAt(cursor++) : -1,
    write: data => { output += String.fromCharCode(...data); },
    diagnostic: line => diagnostics.push(line),
    maxSteps,
  });
  machine.run();
  return { machine, output, diagnostics };
}

test("chapter 25 load record plus an independently encoded program", () => {
  const warnings: string[] = [];
  const image = readImage("E10241A2301020304207FF1BEC\n010380040401FFFFF2E000000\nEND0040\n", message => warnings.push(message));
  expect([...image.memory.slice(0x1a23, 0x1a27)]).toEqual([1, 2, 3, 4]);
  expect([...image.memory.slice(0x07ff, 0x0801)]).toEqual([0x1b, 0xec]);
  expect(warnings).toHaveLength(1);
  const machine = new Machine(image);
  machine.run();
  expect(machine.register(1)).toBe(-1);
  expect(assemble("start: LI,R1 -1\nSVC,0 0,R0\n.entry start")).toBe(
    "C00080040401FFFFF2E000000".padEnd(80) + "\n" + "END0040".padEnd(80) + "\n",
  );
});

test("all opcode encodings reconcile with Table 25-1 and the SVC description", () => {
  const table = [
    "LR AR L A LI AI LC AC",
    "LNR SR LN S LNI SI LNC SC",
    "STR RSR ST RS - RSI STC RSC",
    "SWAPR MR SWAP M - MI SWAPC MC",
    "ANDR DR AND D ANDI DI ANDC DC",
    "ORR RDR OR RD ORI RDI ORC RDC",
    "XORR REMR XOR REM XORI REMI XORC REMC",
    "NOTR RREMR NOT RREM NOTI RREMI NOTC RREMC",
    "BCSR FAR BCS FA - FAI - FLOOR",
    "BCRR FSR BCR FS - FSI - CEIL",
    "BALR RFSR BAL RFS - RFSI - MIN",
    "SACR FMR SAC FM - FMI SACC MAX",
    "CR FDR C FD CI FDI CC SHIFTL",
    "- RFDR - RFD - RFDI - SHIFTC",
    "CCS FLOATR SVC FLOAT LA FLOATI LM SHIFTA",
    "MCS FIXR EX FIX - FIXI STM SHIFTR",
  ];
  for (const [row, line] of table.entries()) {
    for (const [column, mnemonic] of line.split(" ").entries()) {
      const opcode = 16 * column + row;
      const instruction = byOpcode.get(opcode);
      expect(instruction?.mnemonic ?? "-").toBe(mnemonic);
      if (!instruction) continue;
      const first = instruction.mask ? "1" : "R1";
      const tail = instruction.format === "RR" ? "R2" : instruction.format === "IM" ? "1" : "0x0100,R2";
      const image = readImage(assemble(`${mnemonic},${first} ${tail}`));
      expect(image.memory[0x40]).toBe(opcode);
      const machine = new Machine(image, { readByte: () => -1 });
      machine.view.setInt32(4, 1);
      machine.view.setInt32(8, 0x100);
      machine.view.setInt32(0x200, 1);
      if (mnemonic !== "SVC") {
        try {
          machine.step();
        } catch (error) {
          expect(String(error)).toMatch(/zero divisor|real format/);
        }
      }
    }
  }
});

test("both example programs exercise the supervisor and addressing modes", async () => {
  const sum = await Bun.file(new URL("./examples/sum.asm", import.meta.url)).text();
  const echo = await Bun.file(new URL("./examples/echo.asm", import.meta.url)).text();
  expect(run(sum, "4 -9\n").output).toBe("-5 \n");
  expect(run(sum, "2147483647 1\n").output).toBe("!\n");
  expect(run(echo, "Z").output).toBe("Z\n");
  expect(run(echo, "\0\n").output).toBe("\n\n");
});

test("integer remainder is nonnegative and real instructions use EC-1 encoding", () => {
  const { machine, output } = run(`
    LI,R1 -7
    DI,R1 3
    LI,R2 -7
    REMI,R2 3
    FLOATI,R3 -2
    FAI,R3 0.5
    ST,R3 data,R0
    SVC,6 data,R0
    FIXI,R4 -1.5
    SVC,0 0,R0
    .ALIGN 4
    data: .WORD 0
  `);
  expect(machine.register(1)).toBe(-3);
  expect(machine.register(2)).toBe(2);
  expect(machine.register(3) >>> 0).toBe(0xbee80000);
  expect(machine.register(4)).toBe(-1);
  expect(output).toBe("-1.5 ");
});

test("the Chapter 26 Pythagoras example prints T or F and exits", async () => {
  const source = await Bun.file(new URL("./examples/pythagoras.asm", import.meta.url)).text();
  const support = await Bun.file(new URL("./examples/pythagoras-support.asm", import.meta.url)).text();
  expect(() => assemble(source)).toThrow("REF Square needs a definition");
  expect(run(source, "", support).output).toBe("T");
  expect(run(source.replace(/^Z\s+DSF\s+5\./m, "Z DSF 6."), "", support).output).toBe("F");
});

test("the sieve prints every prime up to the supplied limit", async () => {
  const source = await Bun.file(new URL("./examples/sieve.asm", import.meta.url)).text();
  const sieve = (limit: number) => run(source, `${limit}\n`, undefined, 100_000).output;
  expect(sieve(0)).toBe("\n");
  expect(sieve(1)).toBe("\n");
  expect(sieve(2)).toBe("2 \n");
  expect(sieve(30)).toBe("2 3 5 7 11 13 17 19 23 29 \n");
  expect(sieve(-1)).toBe("Limit must be 0..4095.\n");
  expect(sieve(4096)).toBe("Limit must be 0..4095.\n");
  const expected: number[] = [];
  for (let n = 2; n <= 4095; n++) {
    if (expected.every(prime => n % prime !== 0)) expected.push(n);
  }
  expect(sieve(4095).trim().split(" ").map(Number)).toEqual(expected);
});

test("DSF aligns the label, symbol offsets use it, and END finishes the source", () => {
  const source = `
* The semicolon inside this literal is data.
Start   SVC,0 0
Glyph   DSC ';' ; Inline comment
RealVal DSF 3.
        .WORD RealVal+4
        END Start`;
  const { memory, entry } = readImage(assemble(source));
  expect(entry).toBe(0x40);
  expect([...memory.slice(0x44, 0x50)]).toEqual([59, 0, 0, 0, 0x41, 0x30, 0, 0, 0, 0, 0, 0x4c]);
  expect(() => assemble(source + "\nSVC,0 0")).toThrow("statement after END");
  expect(() => assemble("DEF Missing\nEND 64")).toThrow("DEF Missing needs a definition");
  expect(() => assemble("MAP Missing\nEND 64")).toThrow("MAP Missing needs a definition");
});

test("execute preserves the caller's next ILC and supervisor diagnostics stay separate", () => {
  const { machine, output, diagnostics } = run(`
    SVC,9 0,R1
    EX,R0 subject,R0
    SVC,9 0,R0
    SVC,A range,R0
    SVC,0 0,R0
    subject: LI,R1 12
    .ALIGN 4
    range: .WORD 0x003F0000
  `);
  expect(machine.register(1)).toBe(12);
  expect(output).toBe("");
  expect(diagnostics.some(line => line.includes("LI,1"))).toBe(true);
  expect(diagnostics.some(line => line.includes("previous line repeated"))).toBe(true);
});

test("invalid instructions, operands and images report their location", () => {
  expect(() => run("L,R1 *0x51,R0")).toThrow("0040 L: indirect address");
  expect(() => run("SVC,5 0x41,R0")).toThrow("0040 SVC: word addressing");
  expect(() => run("EX,R0 0x43,R0")).toThrow("0043: execute address");
  expect(() => run("LI,R1 1\nDI,R1 0")).toThrow("0044 DI: zero divisor");
  expect(() => assemble("L,R1 ,, 0,R0")).toThrow("line 1: invalid operand separator");
  expect(() => assemble("L,R1 missing,R0")).toThrow("line 1: unknown symbol");
  expect(() => readImage("D10241A2301020304207FF1BEC\nEND0040")).toThrow("checksum mismatch");
});

test("assembly diagnostics locate the bad operand for the playground", () => {
  try {
    assemble("; example\nL,R1 missing,R0");
    throw new Error("expected an assembly error");
  } catch (error) {
    expect(error).toBeInstanceOf(AssemblyDiagnostic);
    expect(error).toMatchObject({ line: 2, column: 6, detail: "unknown symbol or invalid integer missing" });
  }
});

test("assembly maps only emitted bytes to their exact source line", () => {
  const { emissions } = assembleWithMap(
    ".ORG 0x4e\nLI,R1 1\n.ALIGN 4\nX DSC 'A'\n.SPACE 0\nDSF 1.",
    ".ORG 0x38\n.WORD 0\n.ORG 0x40",
  );
  expect(emissions).toEqual([
    { file: "support", line: 2, address: 0x38, length: 4 },
    { file: "main", line: 2, address: 0x4e, length: 4 },
    { file: "main", line: 4, address: 0x54, length: 1 },
    { file: "main", line: 6, address: 0x58, length: 4 },
  ]);
});
