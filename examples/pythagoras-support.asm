; Supply the external Square routine and set the initial return address.
        .ORG    0x38
        .WORD   Exit

        .ORG    0x0100
Square: .WORD   0
        FMR,1   1
        BCRR,0  *15
Exit:   SVC,0   0

; Start the listing at its usual absolute address.
        .ORG    0x40
