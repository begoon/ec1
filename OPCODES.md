# EC-1 instruction set

Opcodes are seven-bit hexadecimal values. Add `80` to the first instruction byte to set indirection. `R1` and `R2` are register fields, `M` is a mask or a string stride, `S` is the supervisor service, and `A` is the 16-bit address field. An em dash in the CCR column means the instruction leaves it untouched. See [EC1-ARCH.md](EC1-ARCH.md) for effective addresses, faults, and choices made where descriptions conflict.

| Opcode | Mnemonic | Format | Assembly operands | CCR | Operand faults |
| --- | --- | --- | --- | --- | --- |
| 00 | LR | RR | `LR,R1 R2` | GLE | W |
| 01 | LNR | RR | `LNR,R1 R2` | OGLE | W |
| 02 | STR | RR | `STR,R1 R2` | GLE | W |
| 03 | SWAPR | RR | `SWAPR,R1 R2` | GLE | W |
| 04 | ANDR | RR | `ANDR,R1 R2` | GLE | W |
| 05 | ORR | RR | `ORR,R1 R2` | GLE | W |
| 06 | XORR | RR | `XORR,R1 R2` | GLE | W |
| 07 | NOTR | RR | `NOTR,R1 R2` | GLE | W |
| 08 | BCSR | RR | `BCSR,M R2` | — | — |
| 09 | BCRR | RR | `BCRR,M R2` | — | — |
| 0A | BALR | RR | `BALR,R1 R2` | — | — |
| 0B | SACR | RR | `SACR,M R2` | — | W |
| 0C | CR | RR | `CR,R1 R2` | GLE | W |
| 0E | CCS | RR | `CCS,M R2` | GLE | — |
| 0F | MCS | RR | `MCS,M R2` | — | — |
| 10 | AR | RR | `AR,R1 R2` | OGLE | W |
| 11 | SR | RR | `SR,R1 R2` | OGLE | W |
| 12 | RSR | RR | `RSR,R1 R2` | OGLE | W |
| 13 | MR | RR | `MR,R1 R2` | OGLE | W |
| 14 | DR | RR | `DR,R1 R2` | OGLE | W, Z |
| 15 | RDR | RR | `RDR,R1 R2` | OGLE | W, Z |
| 16 | REMR | RR | `REMR,R1 R2` | GE | W, Z |
| 17 | RREMR | RR | `RREMR,R1 R2` | GE | W, Z |
| 18 | FAR | RR | `FAR,R1 R2` | GLE | W, F |
| 19 | FSR | RR | `FSR,R1 R2` | GLE | W, F |
| 1A | RFSR | RR | `RFSR,R1 R2` | GLE | W, F |
| 1B | FMR | RR | `FMR,R1 R2` | GLE | W, F |
| 1C | FDR | RR | `FDR,R1 R2` | GLE | W, Z, F |
| 1D | RFDR | RR | `RFDR,R1 R2` | GLE | W, Z, F |
| 1E | FLOATR | RR | `FLOATR,R1 R2` | GLE | W |
| 1F | FIXR | RR | `FIXR,R1 R2` | OGLE | W |
| 20 | L | RS | `L,R1 A,R2` | GLE | W |
| 21 | LN | RS | `LN,R1 A,R2` | OGLE | W |
| 22 | ST | RS | `ST,R1 A,R2` | GLE | W |
| 23 | SWAP | RS | `SWAP,R1 A,R2` | GLE | W |
| 24 | AND | RS | `AND,R1 A,R2` | GLE | W |
| 25 | OR | RS | `OR,R1 A,R2` | GLE | W |
| 26 | XOR | RS | `XOR,R1 A,R2` | GLE | W |
| 27 | NOT | RS | `NOT,R1 A,R2` | GLE | W |
| 28 | BCS | RS | `BCS,M A,R2` | — | — |
| 29 | BCR | RS | `BCR,M A,R2` | — | — |
| 2A | BAL | RS | `BAL,R1 A,R2` | — | — |
| 2B | SAC | RS | `SAC,M A,R2` | — | W |
| 2C | C | RS | `C,R1 A,R2` | GLE | W |
| 2E | SVC | RS | `SVC,S A,R2` | — | SVC |
| 2F | EX | RS | `EX,R1 A,R2` | — | X |
| 30 | A | RS | `A,R1 A,R2` | OGLE | W |
| 31 | S | RS | `S,R1 A,R2` | OGLE | W |
| 32 | RS | RS | `RS,R1 A,R2` | OGLE | W |
| 33 | M | RS | `M,R1 A,R2` | OGLE | W |
| 34 | D | RS | `D,R1 A,R2` | OGLE | W, Z |
| 35 | RD | RS | `RD,R1 A,R2` | OGLE | W, Z |
| 36 | REM | RS | `REM,R1 A,R2` | GE | W, Z |
| 37 | RREM | RS | `RREM,R1 A,R2` | GE | W, Z |
| 38 | FA | RS | `FA,R1 A,R2` | GLE | W, F |
| 39 | FS | RS | `FS,R1 A,R2` | GLE | W, F |
| 3A | RFS | RS | `RFS,R1 A,R2` | GLE | W, F |
| 3B | FM | RS | `FM,R1 A,R2` | GLE | W, F |
| 3C | FD | RS | `FD,R1 A,R2` | GLE | W, Z, F |
| 3D | RFD | RS | `RFD,R1 A,R2` | GLE | W, Z, F |
| 3E | FLOAT | RS | `FLOAT,R1 A,R2` | GLE | W |
| 3F | FIX | RS | `FIX,R1 A,R2` | OGLE | W |
| 40 | LI | IM | `LI,R1 int20` | GLE | — |
| 41 | LNI | IM | `LNI,R1 int20` | GLE | — |
| 44 | ANDI | IM | `ANDI,R1 bits20` | LE | — |
| 45 | ORI | IM | `ORI,R1 bits20` | GLE | — |
| 46 | XORI | IM | `XORI,R1 bits20` | GLE | — |
| 47 | NOTI | IM | `NOTI,R1 bits20` | GLE | — |
| 4C | CI | IM | `CI,R1 int20` | GLE | — |
| 4E | LA | RS | `LA,R1 A,R2` | — | — |
| 50 | AI | IM | `AI,R1 int20` | OGLE | — |
| 51 | SI | IM | `SI,R1 int20` | OGLE | — |
| 52 | RSI | IM | `RSI,R1 int20` | OGLE | — |
| 53 | MI | IM | `MI,R1 int20` | OGLE | — |
| 54 | DI | IM | `DI,R1 int20` | OGLE | Z |
| 55 | RDI | IM | `RDI,R1 int20` | GLE | Z |
| 56 | REMI | IM | `REMI,R1 int20` | GE | Z |
| 57 | RREMI | IM | `RREMI,R1 int20` | GE | Z |
| 58 | FAI | IM | `FAI,R1 short real` | GLE | F |
| 59 | FSI | IM | `FSI,R1 short real` | GLE | F |
| 5A | RFSI | IM | `RFSI,R1 short real` | GLE | F |
| 5B | FMI | IM | `FMI,R1 short real` | GLE | F |
| 5C | FDI | IM | `FDI,R1 short real` | GLE | Z, F |
| 5D | RFDI | IM | `RFDI,R1 short real` | GLE | Z, F |
| 5E | FLOATI | IM | `FLOATI,R1 int20` | GLE | — |
| 5F | FIXI | IM | `FIXI,R1 short real` | OGLE | — |
| 60 | LC | CH | `LC,R1 A,R2` | GE | — |
| 61 | LNC | CH | `LNC,R1 A,R2` | LE | — |
| 62 | STC | CH | `STC,R1 A,R2` | GE | — |
| 63 | SWAPC | CH | `SWAPC,R1 A,R2` | GE | — |
| 64 | ANDC | CH | `ANDC,R1 A,R2` | GLE | — |
| 65 | ORC | CH | `ORC,R1 A,R2` | GLE | — |
| 66 | XORC | CH | `XORC,R1 A,R2` | GLE | — |
| 67 | NOTC | CH | `NOTC,R1 A,R2` | GLE | — |
| 6B | SACC | CH | `SACC,M A,R2` | — | — |
| 6C | CC | CH | `CC,R1 A,R2` | GLE | — |
| 6E | LM | RS | `LM,R1 A,R2` | — | W |
| 6F | STM | RS | `STM,R1 A,R2` | — | W |
| 70 | AC | CH | `AC,R1 A,R2` | OGLE | — |
| 71 | SC | CH | `SC,R1 A,R2` | OGLE | — |
| 72 | RSC | CH | `RSC,R1 A,R2` | OGLE | — |
| 73 | MC | CH | `MC,R1 A,R2` | OGLE | — |
| 74 | DC | CH | `DC,R1 A,R2` | GLE | Z |
| 75 | RDC | CH | `RDC,R1 A,R2` | GLE | Z |
| 76 | REMC | CH | `REMC,R1 A,R2` | GE | Z |
| 77 | RREMC | CH | `RREMC,R1 A,R2` | GE | Z |
| 78 | FLOOR | RS | `FLOOR,R1 A,R2` | GLE | W |
| 79 | CEIL | RS | `CEIL,R1 A,R2` | GLE | W |
| 7A | MIN | RS | `MIN,R1 A,R2` | LE | W |
| 7B | MAX | RS | `MAX,R1 A,R2` | GE | W |
| 7C | SHIFTL | RS | `SHIFTL,R1 A,R2` | OGLE | — |
| 7D | SHIFTC | RS | `SHIFTC,R1 A,R2` | GLE | — |
| 7E | SHIFTA | RS | `SHIFTA,R1 A,R2` | OGLE | — |
| 7F | SHIFTR | RS | `SHIFTR,R1 A,R2` | GLE | F |

W means word alignment, Z means zero divisor, F means real format, and X means an odd Execute target. SVC operand faults depend on the selected service. Indirect RS and CH operands also require an even pointer address. Fetch faults apply independently of this table.

## Effects and exceptions

- Loads and stores set the CCR from the transferred value. Negative loads negate the source. Swaps exchange source and destination, then set the CCR from the value loaded. The character swap preserves the high 24 bits of the register.
- AND, OR, XOR, and NOT use the result's bit pattern. Immediate logical operands are zero-extended and character logical instructions preserve the register's high 24 bits.
- BCS variants branch when CCR and the mask intersect. BCR variants branch when they do not intersect. BAL variants save the next ILC in R1. SAC variants write all ones for a matching mask and all zeros otherwise.
- Comparisons set the CCR for the first operand relative to the second. CCS and MCS use the register-pair descriptor described in the architecture.
- LA returns an effective address. LM and STM transfer successive words for the register range. EX executes the addressed instruction. SVC calls the host supervisor.
- Integer and real arithmetic update R1. Reverse operations swap the operand roles while keeping R1 as the destination. Divide and remainder instructions can fault on a zero divisor. Multiply stores the low 32 integer bits and reports integer overflow through the CCR.
- FLOAT converts an integer source to a real. FIX truncates a real source to an integer. FLOOR and CEIL produce real-valued integral results rounded down and up, respectively. Real arithmetic and SHIFTR can fault on an unrepresentable result.
- MIN and MAX select a signed word. SHIFTL loses bits at both ends, SHIFTA propagates the sign on right shifts, and SHIFTC rotates. SHIFTR takes its signed shift count in hexadecimal places and compensates the exponent.
- Every word memory operand requires four-character alignment. Indirect RS/CH pointer locations must be even, and EX subject addresses must be even. Opcode values omitted from the table fault as unimplemented.

Source: instruction descriptions on printed pp. 111–120 and Table 25-1 on p. 121 of *Etudes for Programmers*.
