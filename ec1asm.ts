import { readFileSync, writeFileSync } from "node:fs";
import { assembleWithMap } from "./ec1assembler";
import { hex } from "./ec1isa";

export { assemble } from "./ec1assembler";

export function main(args: string[], command = "bun ec1asm.ts") {
  try {
    const usage = `usage: ${command} source.asm [output.hex] [--with support.asm] [--map]`;
    const paths: string[] = [];
    let supportPath: string | undefined;
    let showMap = false;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--map") showMap = true;
      else if (arg === "--with") {
        if (supportPath || !args[i + 1] || args[i + 1].startsWith("--")) throw new Error(usage);
        supportPath = args[++i];
      } else if (arg.startsWith("--")) throw new Error(usage);
      else paths.push(arg);
    }
    const [source, output, ...extra] = paths;
    if (!source || extra.length) throw new Error(usage);
    const target = output ?? (source.endsWith(".asm") ? source.slice(0, -4) + ".hex" : source + ".hex");
    const support = supportPath ? readFileSync(supportPath, "utf8") : undefined;
    const { image, symbols } = assembleWithMap(readFileSync(source, "utf8"), support);
    writeFileSync(target, image);
    if (showMap) {
      for (const { kind, name, address } of symbols) console.log(`${hex(address, 4)} ${kind} ${name}`);
    }
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}

if (import.meta.main) main(process.argv.slice(2));
