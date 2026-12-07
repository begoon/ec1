; Echo one character using an indirect address and a nonzero index.
        .ENTRY start
start:  LI,R1 1
        SVC,3 *pointer,R1
        SVC,7 *pointer,R1
        SVC,8 0,R0
        SVC,0 0,R0
pointer: .HALF buffer
buffer:  .SPACE 2
