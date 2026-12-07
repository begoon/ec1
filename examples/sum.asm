; Read two integers, print their sum, and end the output record.
        .ENTRY start
start:  SVC,1 left,R0
        SVC,1 right,R0
        L,R1 left,R0
        A,R1 right,R0
        BCS,8 overflow,R0
        ST,R1 total,R0
        SVC,5 total,R0
        SVC,8 0,R0
        SVC,0 0,R0
overflow:
        SVC,7 marker,R0
        SVC,8 0,R0
        SVC,0 0,R0
        .ALIGN 4
left:   .WORD 0
right:  .WORD 0
total:  .WORD 0
marker: .ASCII "!"
