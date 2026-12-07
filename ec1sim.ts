import { readSync, writeSync } from "node:fs";
import { readImage } from "./ec1hex";
import { Machine } from "./ec1machine";

export { Machine } from "./ec1machine";

if (import.meta.main) {
  try {
    const [path, ...options] = Bun.argv.slice(2);
    if (!path || path.startsWith("--")) throw new Error("usage: bun ec1sim.ts program.hex [--trace] [--max-steps=N]");
    let trace = false;
    let maxSteps = Infinity;
    for (const option of options) {
      if (option === "--trace") trace = true;
      else if (/^--max-steps=[1-9]\d*$/.test(option)) {
        maxSteps = Number(option.slice(12));
        if (!Number.isSafeInteger(maxSteps)) throw new Error("invalid instruction limit");
      } else throw new Error(`unknown option ${option}`);
    }
    const diagnostic = (message: string) => console.error(message);
    const input = new Uint8Array(4096);
    let cursor = 0;
    let length = 0;
    const machine = new Machine(readImage(await Bun.file(path).text(), diagnostic), {
      trace,
      maxSteps,
      diagnostic,
      readByte() {
        if (cursor === length) {
          length = readSync(0, input);
          cursor = 0;
        }
        return cursor < length ? input[cursor++] : -1;
      },
      write(data) {
        for (let offset = 0; offset < data.length;) offset += writeSync(1, data.subarray(offset));
      },
    });
    machine.run();
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
