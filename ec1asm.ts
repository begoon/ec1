import { assembleWithMap } from "./ec1assembler";
import { hex } from "./ec1isa";

export { assemble } from "./ec1assembler";

if (import.meta.main) {
  try {
    const usage = "usage: bun ec1asm.ts source.asm [output.hex] [--with support.asm] [--map]";
    const args = Bun.argv.slice(2);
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
    const support = supportPath ? await Bun.file(supportPath).text() : undefined;
    const { image, symbols } = assembleWithMap(await Bun.file(source).text(), support);
    await Bun.write(target, image);
    if (showMap) {
      for (const { kind, name, address } of symbols) console.log(`${hex(address, 4)} ${kind} ${name}`);
    }
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
