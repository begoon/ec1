# @ec-1/sim

Simulator for the EC-1, the Educational Computer from Wetherell’s *Etudes for Programmers*. Runs a load image (`.hex`) made by [@ec-1/asm](https://www.npmjs.com/package/@ec-1/asm), with the program's input and output on stdin and stdout.

```sh
npx @ec-1/asm sieve.asm
printf '30\n' | npx @ec-1/sim sieve.hex
npx @ec-1/sim sieve.hex --trace --max-steps=1000
```

Needs Node 18 or later. Language, instruction set and examples: [github.com/begoon/ec1](https://github.com/begoon/ec1). Online playground: [demin.ws/ec1](https://demin.ws/ec1).
