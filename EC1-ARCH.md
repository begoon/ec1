# EC-1 architecture

Source: Charles Wetherell, *Etudes for Programmers*, chapter 25, printed pp. 107–123. See [OPCODES.md](OPCODES.md) for instruction encodings.

## Machine state

Memory contains 65,536 eight-bit characters addressed from `0000` to `FFFF`. A word is four characters on a four-character boundary, with the most significant character first. The sixteen word registers R0–RF overlay addresses `0000`–`003F`. Register n begins at address 4n. Register and memory operations use the same bytes.

The 16-bit instruction location counter (ILC) points to the next instruction during execution. The four-bit condition code register (CCR) has masks `8` (overflow), `4` (greater), `2` (less), and `1` (equal). Each instruction that sets the CCR replaces it. Testing the CCR leaves it intact. The simulator initializes unspecified memory and the CCR to zero and starts at the load file's entry address.

## Instruction formats and addressing

Bits are numbered from the most significant end. Bit 0 is the indirect flag, and bits 1–7 are the opcode. Bits 8–11 hold R1 or a four-bit mask. Instructions start at even addresses. RR instructions are two characters long. RS, IM, and CH are four characters long. The opcode descriptions determine the format, including the RS instructions in the `4x`, `6x`, and `7x` ranges.

| Format | Encoding after the first character | Effective operand |
| --- | --- | --- |
| RR | R1/mask, R2 | Address 4 × R2, or the low halfword of R2 with indirection. CCS and MCS always use the register pair directly. |
| RS and CH | R1/mask, R2, 16-bit address | With indirection, read the big-endian halfword at the address field first. The pointer location must be even. Then add R2's low halfword if R2 is nonzero and keep the low 16 bits. |
| IM | R1, 20-bit immediate | Signed two's complement, unsigned logical vector, or short real depending on the opcode. The indirect bit is ignored. |

For LM and STM, R2 ends the register range and the address calculation uses index zero. A range can wrap from RF to R0. CCS and MCS use two successive registers, wrapping from RF to R0. The first low halfword holds the source address. The second register holds length in the high halfword and destination in the low halfword. Their four-bit source stride is signed and the destination advances by one. CCS stops at a mismatch, leaving the first unequal addresses and remaining count in the descriptor. MCS moves one character at a time, so overlapping strings follow the order of the moves.

EX executes the addressed instruction with the ILC already pointing past EX. Its subject advances the ILC only through an explicit branch. Nested EX instructions reuse that ILC. The simulator counts each subject against its optional instruction limit. Effective address arithmetic and sequential ILC advancement wrap at 16 bits.

## Data and arithmetic

Integers are signed 32-bit two's complement, and ordinary arithmetic stores the low 32 bits and sets O alone on overflow. Integer division chooses the quotient that yields a nonnegative remainder smaller than the absolute divisor. Character operands are unsigned. Character logical operations evaluate the CCR on the low byte, with all ones yielding G, all zeros E, and a mixed result L.

A positive real has a seven-bit exponent biased by hexadecimal `40` and a normalized 24-bit fraction. Its value is fraction × 16^(stored exponent − 64 − 6), where fraction here is the unsigned integer in the fraction field. Negation takes the two's complement of the entire word. The short form drops the low twelve bits. All-zero fraction represents zero. Real arithmetic truncates the magnitude when reducing to a 24-bit fraction. It faults on an exponent outside the representable range. SHIFTR shifts the fraction at fixed width and adjusts the exponent as specified, which can preserve an unnormalized result.

Where the book gives conflicting rules, this implementation follows these readings.

- SVC is `2E` and RREMR is `17` (pp. 115, 117, 121). Table 25-1 omits SVC and resolves the duplicate `07` in the prose.
- MIN and MAX compare the final value with the original register value, matching the listed CCR masks (p. 120).
- FIX overflow produces zero and sets O and E. SHIFTL and SHIFTA combine O with the relation of the result when bits are lost under their respective rules (pp. 119–120).
- LM and STM capture source words before writing destinations. This makes overlap with the register block deterministic (p. 115).
- SHIFTC reduces the count modulo 32. Other integer shifts saturate at 32 bits. SHIFTR shifts out the entire fraction at six hexadecimal places.

## Exceptions and supervisor

The machine reports illegal instruction address (odd ILC), unimplemented opcode, odd indirect pointer location, misaligned word operand, real format error, odd EX target, zero divisor, and a long instruction starting at `FFFE`. The report identifies the offending instruction address. The host supervisor terminates with an error on a fault.

The SVC selector is the R1 field itself. R2 is an index selector for services that use the effective address.

| Selector (hex) | Action |
| --- | --- |
| 0 | Exit |
| 1, 2, 3 | Read integer, real, or character to the effective address |
| 4 | Skip the rest of the input record |
| 5, 6, 7 | Write integer, real, or character from the effective address |
| 8 | Write an end of record |
| 9 | Turn tracing off (R2 = 0) or on (R2 = 1) |
| A | Dump memory. An aligned descriptor word holds the inclusive low address in its low halfword and the inclusive high address in its high halfword. |
| F | Reserved for implementation use |

Host input and output use bytes. Guest NL (`0C`) maps to host LF (`0A`) at the stream boundary. Guest FS (`1C`) writes host form feed, and character I/O ignores NUL. Numeric input accepts decimal tokens separated by ASCII whitespace and leaves the delimiter available to the following operation. Numeric output ends with one blank. A read past EOF and unsupported supervisor calls report runtime errors. Trace and dump output go to the diagnostic stream.

## Absolute load files

A `.hex` file contains one record per line. Each record is 80 characters with uppercase hexadecimal digits and space padding. Data records begin with one checksum digit and a three-digit sequence number starting at `000`. The checksum is the low nibble of the sum of the sequence and data digits. Each following group contains a one-digit byte count, four-digit starting address, and two digits per byte. The first blank at a group boundary ends the data. The final record starts with `END` followed by the four-digit entry address and padding.

The reader also accepts right-trimmed records and CRLF. It warns on unexpected sequence numbers and rejects malformed records, bad checksums, writes beyond memory, and missing entry records. With overlapping groups, later data wins.

## Assembler and simulator command line

```sh
bun ec1asm.ts examples/sum.asm
printf '4 5\n' | bun ec1sim.ts examples/sum.hex
```

The assembler takes an optional output filename after the source filename. Mnemonics, directives, register names, and labels are case-insensitive. Use `label:` for a definition and `;` for a line comment. The book's notation works directly, for example `L,R1 *pointer,R0`. Commas or whitespace separate operands. Use decimal literals or the `0x` prefix for hexadecimal. Single hex digits are also accepted for register numbers and four-bit fields. For masks and services, `A`–`F` denote literal values.

| Directive | Purpose |
| --- | --- |
| `.ORG address` | Change the assembly address, initially `0x40` |
| `.ALIGN n` | Advance to the next multiple of a literal positive integer |
| `.BYTE value, ...` | Emit bytes |
| `.HALF value, ...` | Emit 16-bit big-endian halfwords |
| `.WORD value, ...` | Emit 32-bit big-endian words |
| `.REAL value, ...` | Emit EC-1 words from decimal real literals |
| `.ASCII "text", ...` | Emit byte-valued characters from strings with JSON escapes |
| `.SPACE n` | Emit n zero bytes |
| `.ENTRY address` | Set the entry address, which defaults to the first instruction |

Addresses and integer data can use labels, including forward references. Origin, alignment, and space lengths use integer literals. A real immediate accepts a decimal literal or a raw 20-bit pattern written with `0x`. A signed integer immediate written as unsigned hexadecimal can supply the raw 20-bit pattern.

### Chapter 26 source notation

The [Pythagoras listing](examples/pythagoras.asm) uses the book's labels in column one, full-line `*` comments, decimal register numbers, and omitted index fields (default R0). Inline comments start with `;`. A label that shares a name with an instruction or directive needs a colon. A symbol can have a signed literal offset without spaces, as in `Square+4`.

| Directive | Behavior in the absolute assembler |
| --- | --- |
| `DEF name` | Declare a defined symbol and list it as `DEF` with `--map` |
| `REF name` | Require a symbol defined in the inputs, including a `--with` source |
| `MAP name` | List a defined symbol as `MAP` with `--map` |
| `DSC 'c'` | Emit one byte from a single-quoted character |
| `DSF number` | Word-align the location and label, then emit one EC-1 real word |
| `END address` | Select the entry address and end the source |

`--with support.asm` assembles the support file before the main listing in the same absolute image and shares its symbols with the main listing. Use `.ORG` to place support code and set the next assembly address for the main source. With `--map`, the assembler prints hexadecimal addresses for the declared `DEF` and `MAP` symbols on stdout.

The simulator also takes `--trace` and `--max-steps=N`. A guest can toggle tracing or request a dump through SVC without affecting its output stream.
