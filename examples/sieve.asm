; Sieve of Eratosthenes. Read a decimal limit from 0 to 4095.
; composite[n] is a byte. A zero byte means n has not been crossed off.
        .ENTRY start

start:  SVC,1 limit
        L,R1 limit
        BCS,2 invalid
        CI,R1 4095
        BCS,4 invalid
        CI,R1 2
        BCS,2 finish

        LI,R2 2              ; p, the candidate prime
        LI,R5 1              ; mark for a composite number
candidate:
        LR,R3 R2
        MR,R3 R2             ; start crossing off at p*p
        CR,R3 R1
        BCS,4 scan_start     ; stop sieving when p*p exceeds the limit
        LC,R4 composite,R2
        BCS,4 next_candidate

mark:   STC,R5 composite,R3
        AR,R3 R2             ; advance to the next multiple of p
        CR,R3 R1
        BCR,4 mark           ; continue while the multiple is <= the limit

next_candidate:
        AI,R2 1
        BCR,0 candidate

scan_start:
        LI,R2 2
scan:   LC,R4 composite,R2
        BCS,4 next_value
        ST,R2 prime
        SVC,5 prime
next_value:
        AI,R2 1
        CR,R2 R1
        BCR,4 scan

finish: SVC,8 0
        SVC,0 0

invalid:
        LI,R2 0
message_byte:
        LC,R4 message,R2
        BCS,1 finish
        SVC,7 message,R2
        AI,R2 1
        BCR,0 message_byte

        .ALIGN 4
limit:  .WORD 0
prime:  .WORD 0
message:
        .ASCII "Limit must be 0..4095."
        .BYTE 0
composite:
        .SPACE 4096
