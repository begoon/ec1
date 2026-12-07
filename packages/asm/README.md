# @ec-1/asm

Assembler for the EC-1, the Educational Computer from Wetherell’s *Etudes for Programmers*. Turns an EC-1 assembly source into a load image (`.hex`) for [@ec-1/sim](https://www.npmjs.com/package/@ec-1/sim).

```sh
npx @ec-1/asm program.asm                # writes program.hex
npx @ec-1/asm program.asm out.hex --map  # also prints the symbol map
npx @ec-1/asm main.asm --with support.asm
```

Needs Node 18 or later. Language, instruction set and examples: [github.com/begoon/ec1](https://github.com/begoon/ec1). Online playground: [demin.ws/ec1](https://demin.ws/ec1).
