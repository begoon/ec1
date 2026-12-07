# EC-1

A TypeScript assembler and simulator for the Educational Computer, Model 1 from chapter 25 of Charles Wetherell’s *Etudes for Programmers*. Assemble EC‑1 source into the book’s checksummed absolute load format, then run the resulting image. A VS Code extension provides assembly syntax highlighting.

## Quick start

Install [Bun](https://bun.sh/) to run the assembler, simulator, and tests from source. Install [just](https://just.systems/) to use the recipes below.

```sh
just demo
just test
```

You can also run the sum example with Bun alone.

```sh
bun ec1asm.ts examples/sum.asm
printf '4 5\n' | bun ec1sim.ts examples/sum.hex
```

The program prints `9` followed by a blank and a newline. The assembler writes beside the source by default. Pass an explicit output path as its second argument to put the image elsewhere.

## Run with npx

The assembler and simulator are published to npm as [@ec-1/asm](https://www.npmjs.com/package/@ec-1/asm) and [@ec-1/sim](https://www.npmjs.com/package/@ec-1/sim). They need Node 18 or later, not Bun.

```sh
npx @ec-1/asm examples/sum.asm
printf '4 5\n' | npx @ec-1/sim examples/sum.hex
```

Both take the same arguments and options as `ec1asm.ts` and `ec1sim.ts`.

## Common commands

| Command | What it does |
| --- | --- |
| `just` | List recipes |
| `just assemble examples/sum.asm` | Assemble a source file to its default `.hex` path |
| `just assemble examples/sum.asm /tmp/sum.hex` | Assemble to a specified path |
| `printf '4 5\n' \| just run /tmp/sum.hex` | Run an image with input on stdin |
| `printf '4 5\n' \| just trace /tmp/sum.hex --max-steps=100` | Trace execution and cap the instruction count |
| `just demo` | Assemble and run all examples in a temporary directory |
| `just test` | Run the Bun regression suite |
| `just playground` | Build and serve the browser playground locally |
| `just build-playground` | Rebuild the static browser bundles under `docs/` |
| `just vsix` | Build a versioned VS Code package in the repository root |
| `just install-vsix` | Install the package for the version in the extension manifest |

Guest I/O goes through the EC‑1 supervisor instruction, `SVC`. Standard input feeds the guest and standard output carries its output. Traces, memory dumps, and errors go to standard error. Use `just trace image.hex 2>trace.log` to capture diagnostics while keeping guest output on the terminal.

## Examples

| Source | Input and behavior |
| --- | --- |
| [sum.asm](examples/sum.asm) | Read two signed decimal integers and print the sum. Print `!` on overflow. |
| [echo.asm](examples/echo.asm) | Read and echo one character using indexed indirect addressing. |
| [sieve.asm](examples/sieve.asm) | Read a decimal limit from 0 to 4095 and print all primes up to it using the Sieve of Eratosthenes. |
| [pythagoras.asm](examples/pythagoras.asm) | Check `X² + Y² = Z²` using EC‑1 real arithmetic and subroutine calls. Prints `T` for the supplied values `3, 4, 5`. |

The Chapter 26 listing preserves the book's instructions and comments, with semicolons marking inline comments. [Its companion source](examples/pythagoras-support.asm) supplies `Square` and the return address in the same absolute image.

```sh
just assemble examples/pythagoras.asm --with examples/pythagoras-support.asm --map
just run examples/pythagoras.hex
```

The assembler accepts the listing's `DEF`, `REF`, `MAP`, `DSC`, `DSF`, and `END` directives. The Chapter 26 relocatable object format and library search are outside this toolchain's scope.

## Browser playground

[Open the hosted EC-1 playground](https://demin.ws/ec1).

![EC-1 playground with the assembly editor, memory dump, and SVC input and output](assets/ec1.png)

Run `just playground` and open `http://127.0.0.1:4173`. The editor assembles as you type and shows the load image in 16-byte hex and character rows. Turn on **Follow** to highlight matching source and bytes when you hover over a source line or hex byte. **Run** executes the current successful assembly with the text in **Input**. The memory pane then shows post-run memory, with changed bytes highlighted. **Reset** restores the assembled image. Each source tab, its input, and the light or dark theme choice are saved in the browser's local storage. Loading an example opens it in a new tab.

To publish, select the repository branch and `/docs` as the GitHub Pages source. That directory contains the page and both browser bundles, so GitHub Pages can serve it as static files. Run `just build-playground` after changing the browser code or the shared assembler or simulator, then include the regenerated bundles with the source changes.

## VS Code

Install the package with `just install-vsix` or the VS Code CLI.

```sh
code --install-extension ./ec1-assembly-0.1.1.vsix
```

If another extension claims `.asm`, select **EC-1 Assembly** in the VS Code language picker or use the `.ec1.asm` suffix. Building the package with `just vsix` requires Node.js 22 or newer and `npx`. To place the result elsewhere, use `just vsix /tmp/ec1-packages`.

## Publishing

`just release` bumps both npm packages to the next patch version, commits, tags `vX.Y.Z` and pushes. The **publish** workflow then tests and publishes `@ec-1/asm` and `@ec-1/sim` with npm trusted publishing, so the repository holds no npm token. `just build-packages` builds the bundles locally under `packages/*/dist`.

One-time setup, for each package:

1. Create a GitHub environment named `npm` in the repository settings.
2. Publish the first version by hand, because npm adds a trusted publisher only to a package that exists: `cd packages/asm && npm publish --access public`, then the same in `packages/sim`.
3. Add the trusted publisher:

   ```sh
   npm trust github @ec-1/asm --file publish.yml --repository begoon/ec1 --environment npm --allow-publish
   npm trust github @ec-1/sim --file publish.yml --repository begoon/ec1 --environment npm --allow-publish
   ```

4. Optionally, set each package on npmjs.com to disallow publishing with tokens.

## Reference

- [EC-1 architecture](EC1-ARCH.md) covers registers, addressing, numeric formats, assembler syntax, SVC services, and the load format.
- [Opcode reference](OPCODES.md) gives encodings, operands, condition codes, and exceptions.
- [Implementation plan](PLAN.md) records the project scope.
- Charles Wetherell’s *Etudes for Programmers* specifies the architecture in chapter 25 (printed pp. 107–123) and gives the Pythagoras listing in chapter 26 (pp. 128–130).
