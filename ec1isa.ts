export type Format = "RR" | "RS" | "IM" | "CH";
export type Immediate = "integer" | "logical" | "real";

export interface Instruction {
  opcode: number;
  mnemonic: string;
  format: Format;
  operation: string;
  flags: string;
  mask: boolean;
  immediate?: Immediate;
}

const instructions: Instruction[] = [];

function define(opcode: number, mnemonic: string, format: Format, operation: string, flags: string, mask = false, immediate?: Immediate) {
  instructions.push({ opcode, mnemonic, format, operation, flags, mask, immediate });
}

const forms = ["RR", "RS", "IM", "CH"] as const;
const integerFamilies = [
  [0x00, "load", "GLE GLE GLE GE", "LR L LI LC"],
  [0x01, "negative", "OGLE OGLE GLE LE", "LNR LN LNI LNC"],
  [0x02, "store", "GLE GLE - GE", "STR ST - STC"],
  [0x03, "swap", "GLE GLE - GE", "SWAPR SWAP - SWAPC"],
  [0x04, "and", "GLE GLE LE GLE", "ANDR AND ANDI ANDC"],
  [0x05, "or", "GLE GLE GLE GLE", "ORR OR ORI ORC"],
  [0x06, "xor", "GLE GLE GLE GLE", "XORR XOR XORI XORC"],
  [0x07, "not", "GLE GLE GLE GLE", "NOTR NOT NOTI NOTC"],
  [0x0c, "compare", "GLE GLE GLE GLE", "CR C CI CC"],
  [0x10, "add", "OGLE OGLE OGLE OGLE", "AR A AI AC"],
  [0x11, "subtract", "OGLE OGLE OGLE OGLE", "SR S SI SC"],
  [0x12, "reverseSubtract", "OGLE OGLE OGLE OGLE", "RSR RS RSI RSC"],
  [0x13, "multiply", "OGLE OGLE OGLE OGLE", "MR M MI MC"],
  [0x14, "divide", "OGLE OGLE OGLE GLE", "DR D DI DC"],
  [0x15, "reverseDivide", "OGLE OGLE GLE GLE", "RDR RD RDI RDC"],
  [0x16, "remainder", "GE GE GE GE", "REMR REM REMI REMC"],
  [0x17, "reverseRemainder", "GE GE GE GE", "RREMR RREM RREMI RREMC"],
] as const;

for (const [base, operation, conditionCodes, mnemonics] of integerFamilies) {
  forms.forEach((format, index) => {
    const mnemonic = mnemonics.split(" ")[index];
    if (mnemonic === "-") return;
    const immediate = format === "IM" ? (base >= 4 && base <= 7 ? "logical" : "integer") : undefined;
    define(base + index * 0x20, mnemonic, format, operation, conditionCodes.split(" ")[index], false, immediate);
  });
}

const realFamilies = [
  [0x18, "realAdd", "FAR FA FAI"],
  [0x19, "realSubtract", "FSR FS FSI"],
  [0x1a, "reverseRealSubtract", "RFSR RFS RFSI"],
  [0x1b, "realMultiply", "FMR FM FMI"],
  [0x1c, "realDivide", "FDR FD FDI"],
  [0x1d, "reverseRealDivide", "RFDR RFD RFDI"],
  [0x1e, "float", "FLOATR FLOAT FLOATI"],
  [0x1f, "fix", "FIXR FIX FIXI"],
] as const;

for (const [base, operation, mnemonics] of realFamilies) {
  mnemonics.split(" ").forEach((mnemonic, index) => {
    const immediate = index === 2 ? (operation === "float" ? "integer" : "real") : undefined;
    define(base + index * 0x20, mnemonic, forms[index], operation, operation === "fix" ? "OGLE" : "GLE", false, immediate);
  });
}

define(0x08, "BCSR", "RR", "branchSet", "-", true);
define(0x09, "BCRR", "RR", "branchReset", "-", true);
define(0x0a, "BALR", "RR", "link", "-");
define(0x0b, "SACR", "RR", "saveCondition", "-", true);
define(0x0e, "CCS", "RR", "compareString", "GLE", true);
define(0x0f, "MCS", "RR", "moveString", "-", true);
define(0x28, "BCS", "RS", "branchSet", "-", true);
define(0x29, "BCR", "RS", "branchReset", "-", true);
define(0x2a, "BAL", "RS", "link", "-");
define(0x2b, "SAC", "RS", "saveCondition", "-", true);
define(0x2e, "SVC", "RS", "supervisor", "-");
define(0x2f, "EX", "RS", "execute", "-");
define(0x4e, "LA", "RS", "address", "-");
define(0x6b, "SACC", "CH", "saveCondition", "-", true);
define(0x6e, "LM", "RS", "loadMultiple", "-");
define(0x6f, "STM", "RS", "storeMultiple", "-");
define(0x78, "FLOOR", "RS", "floor", "GLE");
define(0x79, "CEIL", "RS", "ceiling", "GLE");
define(0x7a, "MIN", "RS", "minimum", "LE");
define(0x7b, "MAX", "RS", "maximum", "GE");
define(0x7c, "SHIFTL", "RS", "shiftLogical", "OGLE");
define(0x7d, "SHIFTC", "RS", "shiftCircular", "GLE");
define(0x7e, "SHIFTA", "RS", "shiftArithmetic", "OGLE");
define(0x7f, "SHIFTR", "RS", "shiftReal", "GLE");

export const byOpcode = new Map(instructions.map(instruction => [instruction.opcode, instruction]));
export const byMnemonic = new Map(instructions.map(instruction => [instruction.mnemonic, instruction]));

export function hex(value: number, width: number) {
  return value.toString(16).toUpperCase().padStart(width, "0");
}
