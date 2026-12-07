var Me=[];function p(e,t,n,o,r,i=!1,s){Me.push({opcode:e,mnemonic:t,format:n,operation:o,flags:r,mask:i,immediate:s})}var Xe=["RR","RS","IM","CH"],yt=[[0,"load","GLE GLE GLE GE","LR L LI LC"],[1,"negative","OGLE OGLE GLE LE","LNR LN LNI LNC"],[2,"store","GLE GLE - GE","STR ST - STC"],[3,"swap","GLE GLE - GE","SWAPR SWAP - SWAPC"],[4,"and","GLE GLE LE GLE","ANDR AND ANDI ANDC"],[5,"or","GLE GLE GLE GLE","ORR OR ORI ORC"],[6,"xor","GLE GLE GLE GLE","XORR XOR XORI XORC"],[7,"not","GLE GLE GLE GLE","NOTR NOT NOTI NOTC"],[12,"compare","GLE GLE GLE GLE","CR C CI CC"],[16,"add","OGLE OGLE OGLE OGLE","AR A AI AC"],[17,"subtract","OGLE OGLE OGLE OGLE","SR S SI SC"],[18,"reverseSubtract","OGLE OGLE OGLE OGLE","RSR RS RSI RSC"],[19,"multiply","OGLE OGLE OGLE OGLE","MR M MI MC"],[20,"divide","OGLE OGLE OGLE GLE","DR D DI DC"],[21,"reverseDivide","OGLE OGLE GLE GLE","RDR RD RDI RDC"],[22,"remainder","GE GE GE GE","REMR REM REMI REMC"],[23,"reverseRemainder","GE GE GE GE","RREMR RREM RREMI RREMC"]];for(let[e,t,n,o]of yt)Xe.forEach((r,i)=>{let s=o.split(" ")[i];if(s==="-")return;let c=r==="IM"?e>=4&&e<=7?"logical":"integer":void 0;p(e+i*32,s,r,t,n.split(" ")[i],!1,c)});var Ct=[[24,"realAdd","FAR FA FAI"],[25,"realSubtract","FSR FS FSI"],[26,"reverseRealSubtract","RFSR RFS RFSI"],[27,"realMultiply","FMR FM FMI"],[28,"realDivide","FDR FD FDI"],[29,"reverseRealDivide","RFDR RFD RFDI"],[30,"float","FLOATR FLOAT FLOATI"],[31,"fix","FIXR FIX FIXI"]];for(let[e,t,n]of Ct)n.split(" ").forEach((o,r)=>{let i=r===2?t==="float"?"integer":"real":void 0;p(e+r*32,o,Xe[r],t,t==="fix"?"OGLE":"GLE",!1,i)});p(8,"BCSR","RR","branchSet","-",!0);p(9,"BCRR","RR","branchReset","-",!0);p(10,"BALR","RR","link","-");p(11,"SACR","RR","saveCondition","-",!0);p(14,"CCS","RR","compareString","GLE",!0);p(15,"MCS","RR","moveString","-",!0);p(40,"BCS","RS","branchSet","-",!0);p(41,"BCR","RS","branchReset","-",!0);p(42,"BAL","RS","link","-");p(43,"SAC","RS","saveCondition","-",!0);p(46,"SVC","RS","supervisor","-");p(47,"EX","RS","execute","-");p(78,"LA","RS","address","-");p(107,"SACC","CH","saveCondition","-",!0);p(110,"LM","RS","loadMultiple","-");p(111,"STM","RS","storeMultiple","-");p(120,"FLOOR","RS","floor","GLE");p(121,"CEIL","RS","ceiling","GLE");p(122,"MIN","RS","minimum","LE");p(123,"MAX","RS","maximum","GE");p(124,"SHIFTL","RS","shiftLogical","OGLE");p(125,"SHIFTC","RS","shiftCircular","GLE");p(126,"SHIFTA","RS","shiftArithmetic","OGLE");p(127,"SHIFTR","RS","shiftReal","GLE");var Wt=new Map(Me.map((e)=>[e.opcode,e])),_=new Map(Me.map((e)=>[e.mnemonic,e]));function E(e,t){return e.toString(16).toUpperCase().padStart(t,"0")}function je(e){return E([...e].reduce((t,n)=>t+parseInt(n,16),0)&15,1)}function ze(e,t){let n=[],o="";function r(){let s=E(n.length&4095,3)+o;n.push((je(s)+s).padEnd(80)),o=""}let i=[...e.keys()].sort((s,c)=>s-c);for(let s=0;s<i.length;){let c=i[s],a="";while(a.length<30&&i[s]===c+a.length/2)a+=E(e.get(i[s++]),2);let u=E(a.length/2,1)+E(c,4)+a;if(o.length+u.length>76)r();o+=u}if(o)r();return[...n,("END"+E(t,4)).padEnd(80)].join(`
`)+`
`}function Ke(e,t=()=>{}){let n=new Uint8Array(65536),o=e.split(/\r?\n/);if(o.at(-1)==="")o.pop();let r,i=0;for(let[s,c]of o.entries()){let a=(b)=>{throw Error(`load record ${s+1}: ${b}`)};if(r!==void 0)a("data follows END");if(c.length>80||/[^0-9A-FN ]/.test(c))a("invalid record");if(/^END[0-9A-F]{4} *$/.test(c)){r=parseInt(c.slice(3,7),16);continue}let u=c.split(" ",1)[0];if(!/^[0-9A-F]{4,}$/.test(u))a("invalid record header or data");if(je(u.slice(1))!==u[0])a("checksum mismatch");let d=parseInt(u.slice(1,4),16);if(d!==i)t(`load record ${s+1}: expected sequence ${E(i,3)}, got ${E(d,3)}`);i=d+1&4095;for(let b=4;b<u.length;){let D=parseInt(u[b++],16);if(b+4+D*2>u.length)a("incomplete data group");let M=parseInt(u.slice(b,b+4),16);if(b+=4,M+D>n.length)a("data group exceeds memory");for(let y=0;y<D;y++,b+=2)n[M+y]=parseInt(u.slice(b,b+2),16)}}if(r===void 0)throw Error("missing END record");return{memory:n,entry:r}}function vt(e){let t=e|0,n=Math.abs(t),o=BigInt(n&16777215)*(t<0?-1n:1n),r=((n>>>24)-64-6)*4;return r>=0?[o<<BigInt(r),1n]:[o,1n<<BigInt(-r)]}function Fe([e,t],n=6){if(!e)return 0;let o=e<0n!==t<0n,r=e<0n?-e:e,i=t<0n?-t:t,s=64;while(r>=i&&s<=127)i<<=4n,s++;while(r*16n<i&&s>=0)r<<=4n,s--;if(s<0||s>127)throw Error("real format");let c=(s<<n*4)+Number((r<<BigInt(n*4))/i);return o?-c:c}function Te(e){let t=/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(e);if(!t||!(t[2]||t[3]))throw Error(`invalid real ${e}`);let n=t[3]??"",o=BigInt(t[1]+(t[2]+n));if(!o)return[0n,1n];let r=Number(t[4]??0)-n.length;if(Math.abs(r)>1000)throw Error("real format");return r>=0?[o*10n**BigInt(r),1n]:[o,10n**BigInt(-r)]}function Yt(e){let[t,n]=vt(e);return String(Number(t)/Number(n))}var wt=/^[A-Z_][A-Z_0-9]*$/i,ke=/^[+-]?(?:0x[\da-f]+|\d+)$/i,At=/^([A-Z_][A-Z_0-9]*)([+-](?:0x[\da-f]+|\d+))?$/i,ie=new Set(["DEF","REF","MAP","DSC","DSF","END",".ALIGN",".ASCII",".BYTE",".ENTRY",".HALF",".ORG",".REAL",".SPACE",".WORD"]);class ae extends Error{line;column;detail;constructor(e,t,n,o){super(`${o}: ${n}`);this.line=e;this.column=t;this.detail=n}}function oe({raw:e,file:t,line:n},o){let r=o.message,i=/^(?:unknown instruction or directive|unknown symbol or invalid integer|invalid register|invalid 4-bit field|invalid real|duplicate label) (\S+)/.exec(r)?.[1]??/^(?:DEF|REF|MAP) (\S+) needs a definition/.exec(r)?.[1],s=[...e.matchAll(/[^\s,;:*]+/g)],a=((i?s.find((u)=>u[0]===i):s.find((u)=>$e(u[0])))?.index??e.search(/\S|$/))+1;return new ae(n,a,r,`${t==="support"?"support line":"line"} ${n}`)}function $e(e){let t=e.toUpperCase();return _.has(t)||ie.has(t)}function It(e){if(/^\s*\*/.test(e))return{tokens:[]};let t=/^\s*([A-Z_][A-Z_0-9]*)\s*:/i.exec(e),n=/^([A-Z_][A-Z_0-9]*)\s+([.A-Z_][A-Z_0-9]*)(?=\s|,|;|$)/i.exec(e),o=t?.[1]??(n&&!$e(n[1])&&$e(n[2])?n[1]:void 0),r=e.slice(t?.[0].length??o?.length??0),i=[],s=0;for(let a of r.matchAll(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^\s,;"']+|;/g)){let u=r.slice(s,a.index);if(a[0]===";"&&/^\s*$/.test(u))return{label:o,tokens:i};if(!(i.length?/^(?:\s+|\s*,\s*)$/:/^\s*$/).test(u)||a[0]===";")throw Error("invalid operand separator");i.push(a[0]),s=a.index+a[0].length}let c=r.slice(s).trim();if(/^["']/.test(c))throw Error("unterminated string");if(c)throw Error("trailing operand separator");return{label:o,tokens:i}}function se(e){return(e.startsWith("-")?-1:1)*Number(e.replace(/^[+-]/,""))}function A(e,t,n){if(!Number.isSafeInteger(e)||e<t||e>n)throw Error(`value ${e} outside ${t}..${n}`);return e}function Ge(e,t,n=t){let o=n?e.replace(/^R/i,""):e;if(/^[0-9A-F]$/i.test(o))return parseInt(o,16);if(ke.test(o))return A(se(o),0,15);throw Error(`invalid ${t?"register":"4-bit field"} ${e}`)}function Mt(e){let t=JSON.parse(e);if(typeof t!=="string")throw Error("expected a double-quoted string");return[...t].map((n)=>A(n.codePointAt(0),0,255))}function Je(e,t=""){let n=new Map,o=[],r=new Map,i=[],s=64,c,a,u=!1;function d(f){if(ke.test(f))return se(f);let h=At.exec(f);if(h){let L=n.get(h[1].toUpperCase());if(L!==void 0)return L+(h[2]?se(h[2]):0)}throw Error(`unknown symbol or invalid integer ${f}`)}function b(f,h,L){A(s+h,0,65536),i.push({address:s,site:f,build:L}),s+=h}let D=[["support",t],["main",e]].flatMap(([f,h])=>h.split(/\r?\n/).map((L,w)=>({raw:L,file:f,line:w+1})));for(let f of D){let{raw:h}=f;try{let P=function(R){if(x.length!==R)throw Error(`${S} expects ${R} operands`)},Se=function(){if(P(1),!ke.test(x[0]))throw Error(`${S} requires an integer literal`);return se(x[0])},{label:L,tokens:w}=It(h);if(!L&&!w.length)continue;if(u)throw Error("statement after END");let[te,...x]=w,S=te?.toUpperCase();if(S==="DSF")s=Math.ceil(s/4)*4;if(L){let R=L.toUpperCase();if(n.has(R))throw Error(`duplicate label ${L}`);n.set(R,A(s,0,65535))}if(!S)continue;switch(S){case".ORG":s=A(Se(),0,65535);continue;case".ALIGN":{let R=A(Se(),1,65536);s=Math.ceil(s/R)*R;continue}case".SPACE":{let R=A(Se(),0,65536);b(f,R,()=>Array(R).fill(0));continue}case".ENTRY":case"END":if(P(1),c)throw Error("entry address already specified");c={token:x[0],site:f},u=S==="END";continue;case"DEF":case"REF":case"MAP":if(P(1),!wt.test(x[0]))throw Error(`${S} requires a symbol name`);o.push({kind:S,symbol:x[0],site:f});continue;case"DSC":{if(P(1),!/^'(?:[^'\\]|\\['\\])'$/u.test(x[0]))throw Error("DSC requires one single-quoted character");let R=x[0].slice(1,-1).replace(/^\\/,"").codePointAt(0);b(f,1,()=>[A(R,0,255)]);continue}case".BYTE":case".HALF":case".WORD":case".REAL":case"DSF":case".ASCII":{if(!x.length)throw Error(`${S} requires data`);let R=S===".BYTE"?1:S===".HALF"?2:4;if(S===".ASCII"){let F=x.flatMap(Mt);b(f,F.length,()=>F)}else b(f,x.length*R,()=>x.flatMap((F)=>{let Ie=S===".REAL"||S==="DSF"?Fe(Te(F)):A(d(F),-(2**(R*8-1)),2**(R*8)-1);return Array.from({length:R},(Ye,St)=>Ie>>>8*(R-St-1)&255)}));continue}}let Ze=_.get(S);if(!Ze)throw Error(`unknown instruction or directive ${te}`);let{opcode:xt,format:ne,operation:re,mask:Ue,immediate:ye}=Ze,Ce=ne==="RR";if(re.endsWith("Multiple"))P(3);else if(Ce||ne==="IM"||x.length!==3)P(2);let ve=Ge(x[0],!Ue&&re!=="supervisor",re==="supervisor"||!Ue),we=x[1].startsWith("*"),N=we?x[1].slice(1):x[1];if(we&&(ne==="IM"||re.endsWith("String")))throw Error(`${S} ignores indirection`);let Ae=xt|(we?128:0);if(s&1)throw Error("instruction address must be even");a??=s,b(f,Ce?2:4,()=>{if(Ce)return[Ae,ve<<4|Ge(N,!0)];if(ne==="IM"){let F;if(ye==="real")F=/^0x/i.test(N)?A(d(N),0,1048575):Fe(Te(N),3);else{let Ie=ye==="logical"?0:-524288,Ye=ye==="logical"||/^0x/i.test(N)?1048575:524287;F=A(d(N),Ie,Ye)}return F&=1048575,[Ae,ve<<4|F>>>16,F>>>8&255,F&255]}let R=A(d(N),-32768,65535);return[Ae,ve<<4|Ge(x[2]??"0",!0),R>>>8&255,R&255]})}catch(L){throw oe(f,L)}}let M=[];for(let{kind:f,symbol:h,site:L}of o){let w=n.get(h.toUpperCase());if(w===void 0)throw oe(L,Error(`${f} ${h} needs a definition in the input sources`));if(f!=="REF")M.push({kind:f,name:h,address:w})}let y=[];for(let{address:f,site:h,build:L}of i)try{let w=L();if(w.forEach((te,x)=>{let S=f+x;if(r.has(S))throw Error(`overlapping data at 0x${S.toString(16)}`);r.set(S,te)}),w.length)y.push({file:h.file,line:h.line,address:f,length:w.length})}catch(w){throw oe(h,w)}let G=a??64;if(c)try{if(G=A(d(c.token),0,65535),G&1)throw Error("entry address must be even")}catch(f){throw oe(c.site,f)}return{image:ze(r,G),symbols:M,byteCount:r.size,emissions:y}}var Qe=`; Read two integers, print their sum, and end the output record.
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
`;var et=`; Sieve of Eratosthenes. Read a decimal limit from 0 to 4095.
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
`;var tt=`; Echo one character using an indirect address and a nonzero index.
        .ENTRY start
start:  LI,R1 1
        SVC,3 *pointer,R1
        SVC,7 *pointer,R1
        SVC,8 0,R0
        SVC,0 0,R0
pointer: .HALF buffer
buffer:  .SPACE 2
`;var nt=`*
*   This program tests the Pythagorean relation on the values stored at
*   X, Y, and Z.  The external procedure Square is used to calculate
*   the square of a value and is entered one word past its head.
*   The symbol Good goes on the map only.
*
            DEF     Pythagoras
            REF     Square
            MAP     Good
*
Add         FAR,2   1           ; Add register 1 to register 2 and
            BCRR,0  *15         ; return via register 15.
Pythagoras  L,1     X           ; Square X.
            BAL,15  Square+4    ; Into register 1.
            LR,2    1           ; Save it in register 2.
            L,1     Y           ; Do the same for Y
            BAL,15  Square+4    ; and add it in
            BAL,15  Add         ; to the sum.
            L,1     Z           ; Now square Z, subtract
            BAL,15  Square+4    ; the running sum, and test
            FSR,1   2           ; for zero.
            BCS,1   Good
            SVC,7   False       ; Print 'F' and quit.
            SVC,0   0
Good        SVC,7   True        ; Print 'T' and exit via
            BCRR,0  *14         ; register 14.
True        DSC     'T'         ; Define a character constant.
False       DSC     'F'
X           DSF     3.          ; Define a real constant.
Y           DSF     4.
Z           DSF     5.
            END     Pythagoras
`;var rt=`; Supply the external Square routine and set the initial return address.
        .ORG    0x38
        .WORD   Exit

        .ORG    0x0100
Square: .WORD   0
        FMR,1   1
        BCRR,0  *15
Exit:   SVC,0   0

; Start the listing at its usual absolute address.
        .ORG    0x40
`;var ct={pythagoras:{name:"pythagoras.asm",source:rt.trimEnd()+`

`+nt,input:""},sum:{name:"sum.asm",source:Qe,input:`4 5
`},echo:{name:"echo.asm",source:tt,input:"Z"},sieve:{name:"sieve.asm",source:et,input:`100
`}},l=(e)=>document.getElementById(e),m=l("source"),k=l("file-name"),fe=l("input"),pe=l("output"),Be=l("run"),lt=l("jump-error"),ce=l("diagnostic"),ot=l("run-status"),Dt=l("save-status"),le=l("tabs"),He=l("highlight"),Ve=l("line-numbers"),ut=l("source-panel"),C=l("memory-scroll"),U=l("memory-rows"),st=l("memory-register"),Pe=l("reset-memory"),Ot=l("ilc-value"),Nt=l("ccr-value"),it=l("ccr-flags"),ge=l("follow"),Z=l("address"),ue=l("examples"),de=l("theme"),z=l("close-tab-dialog"),dt="ec1-playground.workspace.v1",Bt="ec1-playground.theme",me=!1;function mt(e){document.documentElement.dataset.theme=e?"dark":"light",de.setAttribute("aria-pressed",String(e)),de.title=e?"Switch to light mode":"Switch to dark mode",de.firstElementChild.textContent=e?"☀︎":"☾",document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue("--page").trim()}function Ht(){try{let t=JSON.parse(localStorage.getItem(dt)??"null");if(t&&typeof t==="object"&&"tabs"in t&&"active"in t&&Array.isArray(t.tabs)){if(t.tabs.every((n)=>n&&["id","name","source","input"].every((o)=>typeof n[o]==="string"))&&t.tabs.some((n)=>n.id===t.active))return t}}catch{me=!0}let e={id:crypto.randomUUID(),...ct.pythagoras};return{tabs:[e],active:e.id}}var g=Ht(),H=()=>g.tabs.find((e)=>e.id===g.active),I,v,O=new Uint8Array(65536),W,De=64,K="Assembled image",T,ft,Oe=new Map,he=new Uint32Array(65536),B=0,Re,Y,X,Ne;function Q(){try{localStorage.setItem(dt,JSON.stringify(g)),me=!1}catch{me=!0}Dt.textContent=me?"Browser storage unavailable":"Saved locally"}function pt(e,t){let n=e.trim()||"untitled.asm",o=new Set(g.tabs.filter((a)=>a.id!==t).map((a)=>a.name.toLowerCase()));if(!o.has(n.toLowerCase()))return n;let r=/\.[^.]+$/.exec(n),i=r&&r.index>0?n.slice(0,r.index):n,s=i===n?"":r[0],c=1;while(o.has(`${i}_${c}${s}`.toLowerCase()))c++;return`${i}_${c}${s}`}function gt(){le.replaceChildren(...g.tabs.map((o)=>{let r=document.createElement("div");r.className=o.id===g.active?"tab-item active":"tab-item",r.role="presentation";let i=document.createElement("button");i.className="tab",i.id="tab-"+o.id,i.type="button",i.role="tab",i.setAttribute("aria-controls","source-panel"),i.setAttribute("aria-selected",String(o.id===g.active)),i.tabIndex=o.id===g.active?0:-1,i.textContent=o.name,i.addEventListener("click",()=>J(o)),i.addEventListener("keydown",(c)=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(c.key))return;c.preventDefault();let a=g.tabs.indexOf(o),u=g.tabs.length,d=c.key==="Home"?0:c.key==="End"?u-1:(a+(c.key==="ArrowRight"?1:-1)+u)%u;J(g.tabs[d]),l("tab-"+g.active).focus()});let s=document.createElement("button");return s.type="button",s.id="close-"+o.id,s.className="close-tab",s.textContent="×",s.setAttribute("aria-label",`Close ${o.name}`),s.addEventListener("click",()=>{Ne=o,z.returnValue="",l("close-tab-message").textContent=`Close ${o.name} and remove its saved contents from this browser?`,z.showModal()}),r.append(i,s),r})),l("source-panel").setAttribute("aria-labelledby","tab-"+g.active);let e=l("tab-"+g.active),t=le.getBoundingClientRect(),n=e.parentElement.getBoundingClientRect();if(n.left<t.left)le.scrollLeft+=n.left-t.left;if(n.right>t.right)le.scrollLeft+=n.right-t.right}function j(){T?.terminate(),T=void 0,window.clearTimeout(ft)}function q(e,t=!1){ot.textContent=e,ot.dataset.kind=t?"error":"",Be.disabled=!I||Boolean(T),Pe.disabled=Boolean(T)}function J(e){j(),g.active=e.id,m.value=e.source,m.setSelectionRange(0,0),m.scrollTop=m.scrollLeft=0,k.value=e.name,fe.value=e.input,pe.textContent="",gt(),bt(!0),q("Ready"),Q()}function _e(e){let t={id:crypto.randomUUID(),name:pt(e?.name??"untitled.asm"),source:e?.source??"",input:e?.input??""};if(g.tabs.push(t),J(t),!e)k.focus(),k.select()}z.addEventListener("close",()=>{let e=Ne;if(Ne=void 0,!e||z.returnValue!=="close")return;let t=g.tabs.indexOf(e);if(t<0)return;if(g.tabs.splice(t,1),!g.tabs.length){_e();return}if(g.active===e.id)J(g.tabs[Math.min(t,g.tabs.length-1)]);else gt(),Q();l("tab-"+g.active).focus()});function Ee(e,t){let n=document.createElement("span");return n.className=t,n.textContent=e,n}var Vt=/;.*$|"(?:[^"\\]|\\.)*(?:"|$)|'(?:[^'\\]|\\.)*(?:'|$)|\.?[A-Z_][A-Z_0-9]*|(?:0x[0-9a-f]+|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)|\*|[^]/gi;function Pt(e,t){let n=document.createElement("div");if(n.className="code-line",t===v?.line)n.classList.add("error-line");if(/^\s*\*/.test(e))return n.append(Ee(e,"comment")),n;let o=/^\s*([A-Z_][A-Z_0-9]*)\s*:/i.exec(e)??/^([A-Z_][A-Z_0-9]*)\s+([.A-Z_][A-Z_0-9]*)(?=\s|,|;|$)/i.exec(e),r=o?.[2]?.toUpperCase(),i=!r||ie.has(r)||_.has(r)?o?.[1]:void 0,s=!1;for(let c of e.matchAll(Vt)){let a=c[0],u=a.toUpperCase(),d="";if(!s&&a===i)d="label";else if(a.startsWith(";"))d="comment";else if(/^["']/.test(a))d="string";else if(!s&&ie.has(u))d="directive",s=!0;else if(!s&&_.has(u))d="mnemonic",s=!0;else if(/^R(?:1[0-5]|0X[0-9A-F]|[0-9A-F])$/.test(u))d="register";else if(/^\.?\d/.test(a))d="literal";else if(a==="*")d="indirect";if(t===v?.line&&c.index+1===v.column)d+=" error-token";n.append(d?Ee(a,d):document.createTextNode(a))}return n}function xe(){He.style.transform=`translate(${-m.scrollLeft}px, ${-m.scrollTop}px)`,Ve.style.transform=`translateY(${-m.scrollTop}px)`}function _t(){let e=m.value.split(`
`),t=document.createDocumentFragment(),n=document.createDocumentFragment();for(let o=0;o<e.length;o++){t.append(Pt(e[o],o+1));let r=document.createElement("div");if(r.textContent=String(o+1),o+1===v?.line)r.className="error-line";n.append(r)}Ve.replaceChildren(n),He.replaceChildren(t),xe()}function at(e,t){He.children[e-1]?.classList.toggle("linked-line",t),Ve.children[e-1]?.classList.toggle("linked-line",t)}function ht(){for(let e of U.querySelectorAll(".linked-byte"))e.classList.remove("linked-byte");if(!B)return;for(let e of U.querySelectorAll(`[data-source-line="${B}"]`))e.classList.add("linked-byte")}function ee(e,t){let n=ge.checked?Oe.get(e):void 0,o=n?e:0;if(o===B)return;if(at(B,!1),B=o,at(B,!0),ht(),!n)return;if(t==="source"){let r=parseFloat(getComputedStyle(U).getPropertyValue("--row")),i=Math.floor(n.address/16)*r,s=(Math.floor((n.address+n.length-1)/16)+1)*r;if(i<C.scrollTop||s>C.scrollTop+C.clientHeight)C.scrollTop=i<C.scrollTop||s-i>C.clientHeight?i:s-C.clientHeight,V()}else{let r=getComputedStyle(m),i=parseFloat(r.lineHeight),s=parseFloat(r.paddingTop)+(e-1)*i;if(s<m.scrollTop||s+i>m.scrollTop+m.clientHeight)m.scrollTop=Math.max(0,s-m.clientHeight/2),xe()}}function Rt(){if(Re===void 0)return;let e=getComputedStyle(m),t=Re-m.getBoundingClientRect().top+m.scrollTop-parseFloat(e.paddingTop);ee(Math.floor(t/parseFloat(e.lineHeight))+1,"source")}function Et(){if(!Y)return;let e=document.elementFromPoint(Y.x,Y.y);X=e?.closest("[data-register]")?.dataset.register,We();let t=e?.closest("[data-source-line]");ee(Number(t?.dataset.sourceLine??0),"hex")}function We(){if(!X){st.textContent="";return}let e=Number(X.slice(1))*4,t=Array.from(O.subarray(e,e+4),(n)=>E(n,2));st.textContent=`${X} ${E(e,4)}-${E(e+3,4)} ${t.join(" ")}`}function qe(){let e=m.value.slice(0,m.selectionStart);l("cursor").textContent=`Ln ${e.split(`
`).length}, Col ${e.length-e.lastIndexOf(`
`)}`}function be(e,t){Ot.textContent=e===void 0?"—":E(e,4),Nt.textContent=t===void 0?"—":E(t,1);let n=[];for(let[o,r]of Array.from(it.children).entries()){let i=t!==void 0&&Boolean(t&8>>o);if(r.setAttribute("data-set",String(i)),i)n.push(r.getAttribute("title"))}it.setAttribute("aria-label",t===void 0?"Condition flags unavailable":n.length?`Active condition flags: ${n.join(", ")}`:"No condition flags set")}function V(){let e=parseFloat(getComputedStyle(U).getPropertyValue("--row")),t=Math.max(0,Math.floor(C.scrollTop/e)-2),n=Math.min(4096,t+Math.ceil(C.clientHeight/e)+5),o=document.createDocumentFragment();for(let r=t;r<n;r++){let i=r*16,s=document.createElement("div");if(s.className="memory-row",s.style.top=`${r*e}px`,De>=i&&De<i+16)s.classList.add("selected");let c=document.createElement("span");c.textContent=E(i,4);let a=document.createElement("span"),u=i<64,d,b="";for(let M=0;M<16;M++){let y=i+M,G=O[y];if(u&&M%4===0){if(M)a.append(" ");d=Ee("","register-word");let L=`R${y/4}`;d.dataset.register=L,d.title=`${L} · ${E(y,4)}–${E(y+3,4)}`,a.append(d)}else if(M)(d??a).append(" ");let f=I&&G!==I.memory[y],h=Ee(E(G,2),f?"changed":G===0?"zero":"");if(he[y])h.dataset.sourceLine=String(he[y]);if(!d)h.title=E(y,4);(d??a).append(h),b+=G>=32&&G<=126?String.fromCharCode(G):"."}let D=document.createElement("span");D.textContent=b,s.append(c,a,D),o.append(s)}U.replaceChildren(o),ht(),We(),l("memory-state").textContent=K,Pe.hidden=!I||O===I.memory}function Le(e,t=!1){De=e;let n=parseFloat(getComputedStyle(U).getPropertyValue("--row"));C.scrollTop=t?0:Math.max(0,(Math.floor(e/16)-2)*n),Z.value=E(e,4),V()}function bt(e=!1){if(v=void 0,B=0,he.fill(0),Oe.clear(),e)W=void 0,O=new Uint8Array(65536);try{let{image:t,byteCount:n,emissions:o}=Je(m.value),{memory:r,entry:i}=Ke(t);I={image:t,memory:r,entry:i},be(i,0),Oe=new Map(o.map((s)=>[s.line,s]));for(let{line:s,address:c,length:a}of o)he.fill(s,c,c+a);if(O=r,K="Assembled image",ce.dataset.kind="ok",ce.textContent=`${n.toLocaleString()} bytes · Entry ${E(i,4)}`,!W)Le(i,i<128);W=r}catch(t){if(I=void 0,be(),v=t instanceof ae?t:void 0,W)O=W;if(K=W?"Last successful assembly":"No assembled image",ce.dataset.kind="error",ce.textContent=v?`Line ${v.line}, Col ${v.column} · ${v.detail}`:t.message,e)Le(64)}lt.hidden=!v,Be.disabled=!I||Boolean(T),_t(),V(),qe()}function Lt(){if(!I||T)return;pe.textContent="";let e=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});T=e,q("Running…"),e.onmessage=({data:t})=>{if(T!==e)return;j(),pe.textContent=t.output,O=t.memory,be(t.ilc,t.ccr),K=t.error?"Memory at fault":"After run",q(t.error||`Exited · ${t.steps.toLocaleString()} instructions`,Boolean(t.error)),V()},e.onerror=(t)=>{if(t.preventDefault(),T!==e)return;j(),q(t.message||"Unable to start the simulator",!0)},ft=window.setTimeout(()=>{if(T!==e)return;j(),q("Execution timed out",!0)},3000),e.postMessage({image:I.image,input:fe.value})}l("add-tab").addEventListener("click",()=>_e());mt(document.documentElement.dataset.theme==="dark");de.addEventListener("click",()=>{let e=document.documentElement.dataset.theme!=="dark";mt(e);try{localStorage.setItem(Bt,e?"dark":"light")}catch{}});ue.addEventListener("change",()=>{if(ue.value)_e(ct[ue.value]);ue.value=""});k.addEventListener("input",()=>{H().name=pt(k.value,g.active),l("tab-"+g.active).textContent=H().name,l("close-"+g.active).setAttribute("aria-label",`Close ${H().name}`),Q()});k.addEventListener("blur",()=>{k.value=H().name});k.addEventListener("keydown",(e)=>{if(e.key==="Enter")k.blur()});fe.addEventListener("input",()=>{H().input=fe.value,Q()});m.addEventListener("input",()=>{j(),H().source=m.value,Q(),bt(),q(pe.textContent?"Output from last run":"Ready")});ut.addEventListener("pointermove",(e)=>{if(e.pointerType==="touch")return;Re=e.clientY,Rt()});ut.addEventListener("pointerleave",()=>{Re=void 0,ee(0,"source")});m.addEventListener("scroll",()=>{xe(),Rt()});for(let e of["keyup","click","select","focus"])m.addEventListener(e,qe);m.addEventListener("keydown",(e)=>{if(e.key==="Tab"&&!e.shiftKey)e.preventDefault(),document.execCommand("insertText",!1,"    ")});document.addEventListener("keydown",(e)=>{if(!z.open&&(e.metaKey||e.ctrlKey)&&e.key==="Enter")e.preventDefault(),Lt()});lt.addEventListener("click",()=>{if(!v)return;let n=m.value.split(`
`).slice(0,v.line-1).reduce((o,r)=>o+r.length+1,0)+v.column-1;m.focus(),m.setSelectionRange(n,n),m.scrollTop=Math.max(0,(v.line-3)*parseFloat(getComputedStyle(m).lineHeight)),xe(),qe()});l("memory-jump").addEventListener("submit",(e)=>{e.preventDefault();let t=Z.value.trim().replace(/^0x/i,"");if(!/^[0-9a-f]{1,4}$/i.test(t)){Z.setCustomValidity("Enter an address from 0000 to FFFF."),Z.reportValidity();return}Le(parseInt(t,16))});Z.addEventListener("input",()=>Z.setCustomValidity(""));ge.checked=!1;ge.addEventListener("change",()=>{if(!ge.checked)ee(0,"hex")});l("show-registers").addEventListener("click",()=>Le(0));Pe.addEventListener("click",()=>{if(!I||T)return;O=I.memory,be(I.entry,0),K="Assembled image",V(),C.focus({preventScroll:!0})});C.addEventListener("pointermove",(e)=>{if(e.pointerType==="touch")return;Y={x:e.clientX,y:e.clientY},Et()});C.addEventListener("pointerleave",()=>{Y=void 0,X=void 0,We(),ee(0,"hex")});C.addEventListener("scroll",()=>{V(),Et()});new ResizeObserver(V).observe(C);Be.addEventListener("click",Lt);J(H());
