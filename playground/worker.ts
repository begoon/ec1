import { Machine } from "../ec1machine";
import { readImage } from "../ec1hex";

self.onmessage = ({ data }: MessageEvent<{ image: string; input: string }>) => {
  const input = new TextEncoder().encode(data.input);
  let cursor = 0;
  let output = "";
  let error = "";
  const machine = new Machine(readImage(data.image), {
    maxSteps: 100_000,
    readByte: () => input[cursor++] ?? -1,
    write: bytes => {
      if (output.length + bytes.length > 65_536) throw new Error("output limit reached");
      output += String.fromCharCode(...bytes);
    },
  });
  try {
    machine.run();
  } catch (failure) {
    error = (failure as Error).message;
  }
  self.postMessage({
    memory: machine.memory,
    ilc: machine.ilc,
    ccr: machine.ccr,
    output,
    error,
    steps: machine.steps,
  }, { transfer: [machine.memory.buffer] });
};
