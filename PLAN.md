# EC-1 implementation plan

Implement the Educational Computer, Model 1 from chapter 25 of Charles Wetherell’s *Etudes for Programmers* (printed pp. 107–123).

1. Write `EC1-ARCH.md` for machine state, encoding, addressing, data types, faults, supervisor calls, and the absolute load file format. Record decisions where the book leaves behavior open or disagrees with itself.
2. Write `OPCODES.md` from the individual instruction descriptions and reconcile them with Table 25-1. Share instruction metadata between the assembler and simulator.
3. Build `ec1asm.ts` as a two-pass Bun assembler with symbolic addresses and explicit data, alignment, origin, and entry directives. Emit chapter 25 absolute load records in `.hex` files.
4. After the assembler works, build a VS Code extension for EC-1 assembly highlighting. Use the implemented syntax for instructions, registers, directives, labels, literals, indirect operands, and comments.
5. Build `ec1sim.ts` to load and run `.hex` files. Get integer instructions and basic supervisor I/O working, then cover the remaining instructions, EC-1 real arithmetic, exceptions, tracing, and memory dumps.
6. Verify the pipeline with two guest programs covering integer arithmetic and branches, and character I/O and indirect addressing. Compare independently hand-encoded machine bytes and load records against the implementation.

The supervisor runs on the host and implements the book’s `SVC` interface. Program output and simulator diagnostics use separate streams. Chapter 26 linking and relocation are outside this implementation.

The end-to-end command line is `bun ec1asm.ts program.asm` followed by `bun ec1sim.ts program.hex`.
