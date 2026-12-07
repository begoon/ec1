import { assembleWithMap, AssemblyDiagnostic, directives, type Emission } from "../ec1assembler";
import { readImage } from "../ec1hex";
import { byMnemonic, hex } from "../ec1isa";
import sum from "../examples/sum.asm";
import sieve from "../examples/sieve.asm";
import echo from "../examples/echo.asm";
import pythagoras from "../examples/pythagoras.asm";
import support from "../examples/pythagoras-support.asm";

const examples: Record<string, { name: string; source: string; input: string }> = {
  pythagoras: { name: "pythagoras.asm", source: support.trimEnd() + "\n\n" + pythagoras, input: "" },
  sum: { name: "sum.asm", source: sum, input: "4 5\n" },
  echo: { name: "echo.asm", source: echo, input: "Z" },
  sieve: { name: "sieve.asm", source: sieve, input: "100\n" },
};

interface SourceTab {
  id: string;
  name: string;
  source: string;
  input: string;
}

interface Workspace {
  tabs: SourceTab[];
  active: string;
}

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const source = get<HTMLTextAreaElement>("source");
const nameInput = get<HTMLInputElement>("file-name");
const input = get<HTMLTextAreaElement>("input");
const output = get("output");
const run = get<HTMLButtonElement>("run");
const errorButton = get<HTMLButtonElement>("jump-error");
const status = get("diagnostic");
const runStatus = get("run-status");
const saveStatus = get("save-status");
const tabsElement = get("tabs");
const highlighter = get("highlight");
const lineNumbers = get("line-numbers");
const editor = get("source-panel");
const scroll = get("memory-scroll");
const rows = get("memory-rows");
const memoryRegister = get("memory-register");
const resetMemoryButton = get<HTMLButtonElement>("reset-memory");
const ilcValue = get("ilc-value");
const ccrValue = get("ccr-value");
const ccrFlags = get("ccr-flags");
const follow = get<HTMLInputElement>("follow");
const addressInput = get<HTMLInputElement>("address");
const picker = get<HTMLSelectElement>("examples");
const theme = get<HTMLButtonElement>("theme");
const closeDialog = get<HTMLDialogElement>("close-tab-dialog");

const storageKey = "ec1-playground.workspace.v1";
const themeKey = "ec1-playground.theme";
let storageFailed = false;

function setTheme(dark: boolean) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  theme.setAttribute("aria-pressed", String(dark));
  theme.title = dark ? "Switch to light mode" : "Switch to dark mode";
  theme.firstElementChild!.textContent = dark ? "☀︎" : "☾";
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content =
    getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
}

function loadWorkspace(): Workspace {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (saved && typeof saved === "object" && "tabs" in saved && "active" in saved && Array.isArray(saved.tabs)) {
      if (saved.tabs.every(tab => tab && ["id", "name", "source", "input"].every(field => typeof tab[field] === "string")) &&
          saved.tabs.some(tab => tab.id === saved.active)) return saved as Workspace;
    }
  } catch {
    storageFailed = true;
  }
  const tab = { id: crypto.randomUUID(), ...examples.pythagoras };
  return { tabs: [tab], active: tab.id };
}

const workspace = loadWorkspace();
const active = () => workspace.tabs.find(tab => tab.id === workspace.active)!;
let assembled: { image: string; memory: Uint8Array; entry: number } | undefined;
let error: AssemblyDiagnostic | undefined;
let memory = new Uint8Array(65536);
let lastLoad: Uint8Array | undefined;
let selectedAddress = 0x40;
let memoryMode = "Assembled image";
let worker: Worker | undefined;
let timeout: number | undefined;
let lineRanges = new Map<number, Emission>();
const addressLines = new Uint32Array(65536);
let linkedLine = 0;
let editorPointerY: number | undefined;
let hexPointer: { x: number; y: number } | undefined;
let hoveredRegister: string | undefined;
let pendingClose: SourceTab | undefined;

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(workspace));
    storageFailed = false;
  } catch {
    storageFailed = true;
  }
  saveStatus.textContent = storageFailed ? "Browser storage unavailable" : "Saved locally";
}

function uniqueName(name: string, except?: string) {
  const base = name.trim() || "untitled.asm";
  const used = new Set(workspace.tabs.filter(tab => tab.id !== except).map(tab => tab.name.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  const extension = /\.[^.]+$/.exec(base);
  const stem = extension && extension.index > 0 ? base.slice(0, extension.index) : base;
  const suffix = stem === base ? "" : extension![0];
  let index = 1;
  while (used.has(`${stem}_${index}${suffix}`.toLowerCase())) index++;
  return `${stem}_${index}${suffix}`;
}

function renderTabs() {
  tabsElement.replaceChildren(...workspace.tabs.map(tab => {
    const item = document.createElement("div");
    item.className = tab.id === workspace.active ? "tab-item active" : "tab-item";
    item.role = "presentation";
    const button = document.createElement("button");
    button.className = "tab";
    button.id = "tab-" + tab.id;
    button.type = "button";
    button.role = "tab";
    button.setAttribute("aria-controls", "source-panel");
    button.setAttribute("aria-selected", String(tab.id === workspace.active));
    button.tabIndex = tab.id === workspace.active ? 0 : -1;
    button.textContent = tab.name;
    button.addEventListener("click", () => openTab(tab));
    button.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = workspace.tabs.indexOf(tab);
      const count = workspace.tabs.length;
      const next = event.key === "Home" ? 0 : event.key === "End" ? count - 1 :
        (index + (event.key === "ArrowRight" ? 1 : -1) + count) % count;
      openTab(workspace.tabs[next]);
      get("tab-" + workspace.active).focus();
    });
    const close = document.createElement("button");
    close.type = "button";
    close.id = "close-" + tab.id;
    close.className = "close-tab";
    close.textContent = "×";
    close.setAttribute("aria-label", `Close ${tab.name}`);
    close.addEventListener("click", () => {
      pendingClose = tab;
      closeDialog.returnValue = "";
      get("close-tab-message").textContent = `Close ${tab.name} and remove its saved contents from this browser?`;
      closeDialog.showModal();
    });
    item.append(button, close);
    return item;
  }));
  get("source-panel").setAttribute("aria-labelledby", "tab-" + workspace.active);
  const chosen = get("tab-" + workspace.active);
  const visible = tabsElement.getBoundingClientRect();
  const bounds = chosen.parentElement!.getBoundingClientRect();
  if (bounds.left < visible.left) tabsElement.scrollLeft += bounds.left - visible.left;
  if (bounds.right > visible.right) tabsElement.scrollLeft += bounds.right - visible.right;
}

function stopRun() {
  worker?.terminate();
  worker = undefined;
  window.clearTimeout(timeout);
}

function setRunStatus(text: string, failed = false) {
  runStatus.textContent = text;
  runStatus.dataset.kind = failed ? "error" : "";
  run.disabled = !assembled || Boolean(worker);
  resetMemoryButton.disabled = Boolean(worker);
}

function openTab(tab: SourceTab) {
  stopRun();
  workspace.active = tab.id;
  source.value = tab.source;
  source.setSelectionRange(0, 0);
  source.scrollTop = source.scrollLeft = 0;
  nameInput.value = tab.name;
  input.value = tab.input;
  output.textContent = "";
  renderTabs();
  compile(true);
  setRunStatus("Ready");
  save();
}

function addTab(example?: { name: string; source: string; input: string }) {
  const tab = {
    id: crypto.randomUUID(),
    name: uniqueName(example?.name ?? "untitled.asm"),
    source: example?.source ?? "",
    input: example?.input ?? "",
  };
  workspace.tabs.push(tab);
  openTab(tab);
  if (!example) {
    nameInput.focus();
    nameInput.select();
  }
}

closeDialog.addEventListener("close", () => {
  const tab = pendingClose;
  pendingClose = undefined;
  if (!tab || closeDialog.returnValue !== "close") return;
  const index = workspace.tabs.indexOf(tab);
  if (index < 0) return;
  workspace.tabs.splice(index, 1);
  if (!workspace.tabs.length) {
    addTab();
    return;
  }
  if (workspace.active === tab.id) openTab(workspace.tabs[Math.min(index, workspace.tabs.length - 1)]);
  else {
    renderTabs();
    save();
  }
  get("tab-" + workspace.active).focus();
});

function styled(text: string, style: string) {
  const span = document.createElement("span");
  span.className = style;
  span.textContent = text;
  return span;
}

const lex = /;.*$|"(?:[^"\\]|\\.)*(?:"|$)|'(?:[^'\\]|\\.)*(?:'|$)|\.?[A-Z_][A-Z_0-9]*|(?:0x[0-9a-f]+|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)|\*|[^]/gi;

function highlightLine(text: string, index: number) {
  const row = document.createElement("div");
  row.className = "code-line";
  if (index === error?.line) row.classList.add("error-line");
  if (/^\s*\*/.test(text)) {
    row.append(styled(text, "comment"));
    return row;
  }
  const statement = /^\s*([A-Z_][A-Z_0-9]*)\s*:/i.exec(text) ??
    /^([A-Z_][A-Z_0-9]*)\s+([.A-Z_][A-Z_0-9]*)(?=\s|,|;|$)/i.exec(text);
  const bareMnemonic = statement?.[2]?.toUpperCase();
  const label = !bareMnemonic || directives.has(bareMnemonic) || byMnemonic.has(bareMnemonic) ? statement?.[1] : undefined;
  let seenOperation = false;
  for (const token of text.matchAll(lex)) {
    const value = token[0];
    const key = value.toUpperCase();
    let kind = "";
    if (!seenOperation && value === label) kind = "label";
    else if (value.startsWith(";")) kind = "comment";
    else if (/^["']/.test(value)) kind = "string";
    else if (!seenOperation && directives.has(key)) {
      kind = "directive";
      seenOperation = true;
    } else if (!seenOperation && byMnemonic.has(key)) {
      kind = "mnemonic";
      seenOperation = true;
    } else if (/^R(?:1[0-5]|0X[0-9A-F]|[0-9A-F])$/.test(key)) kind = "register";
    else if (/^\.?\d/.test(value)) kind = "literal";
    else if (value === "*") kind = "indirect";
    if (index === error?.line && token.index + 1 === error.column) kind += " error-token";
    row.append(kind ? styled(value, kind) : document.createTextNode(value));
  }
  return row;
}

function syncEditor() {
  highlighter.style.transform = `translate(${-source.scrollLeft}px, ${-source.scrollTop}px)`;
  lineNumbers.style.transform = `translateY(${-source.scrollTop}px)`;
}

function renderEditor() {
  const lines = source.value.split("\n");
  const code = document.createDocumentFragment();
  const numbers = document.createDocumentFragment();
  for (let index = 0; index < lines.length; index++) {
    code.append(highlightLine(lines[index], index + 1));
    const number = document.createElement("div");
    number.textContent = String(index + 1);
    if (index + 1 === error?.line) number.className = "error-line";
    numbers.append(number);
  }
  lineNumbers.replaceChildren(numbers);
  highlighter.replaceChildren(code);
  syncEditor();
}

function markLine(line: number, marked: boolean) {
  highlighter.children[line - 1]?.classList.toggle("linked-line", marked);
  lineNumbers.children[line - 1]?.classList.toggle("linked-line", marked);
}

function paintLinkedBytes() {
  for (const byte of rows.querySelectorAll(".linked-byte")) byte.classList.remove("linked-byte");
  if (!linkedLine) return;
  for (const byte of rows.querySelectorAll(`[data-source-line="${linkedLine}"]`)) byte.classList.add("linked-byte");
}

function linkLine(line: number, origin: "source" | "hex") {
  const range = follow.checked ? lineRanges.get(line) : undefined;
  const next = range ? line : 0;
  if (next === linkedLine) return;
  markLine(linkedLine, false);
  linkedLine = next;
  markLine(linkedLine, true);
  paintLinkedBytes();
  if (!range) return;

  if (origin === "source") {
    const rowHeight = parseFloat(getComputedStyle(rows).getPropertyValue("--row"));
    const first = Math.floor(range.address / 16) * rowHeight;
    const last = (Math.floor((range.address + range.length - 1) / 16) + 1) * rowHeight;
    if (first < scroll.scrollTop || last > scroll.scrollTop + scroll.clientHeight) {
      scroll.scrollTop = first < scroll.scrollTop || last - first > scroll.clientHeight ? first : last - scroll.clientHeight;
      renderMemory();
    }
  } else {
    const style = getComputedStyle(source);
    const height = parseFloat(style.lineHeight);
    const top = parseFloat(style.paddingTop) + (line - 1) * height;
    if (top < source.scrollTop || top + height > source.scrollTop + source.clientHeight) {
      source.scrollTop = Math.max(0, top - source.clientHeight / 2);
      syncEditor();
    }
  }
}

function linkAtEditorPointer() {
  if (editorPointerY === undefined) return;
  const style = getComputedStyle(source);
  const y = editorPointerY - source.getBoundingClientRect().top + source.scrollTop - parseFloat(style.paddingTop);
  linkLine(Math.floor(y / parseFloat(style.lineHeight)) + 1, "source");
}

function linkAtHexPointer() {
  if (!hexPointer) return;
  const target = document.elementFromPoint(hexPointer.x, hexPointer.y);
  hoveredRegister = target?.closest<HTMLElement>("[data-register]")?.dataset.register;
  showRegisterPreview();
  const byte = target?.closest<HTMLElement>("[data-source-line]");
  linkLine(Number(byte?.dataset.sourceLine ?? 0), "hex");
}

function showRegisterPreview() {
  if (!hoveredRegister) {
    memoryRegister.textContent = "";
    return;
  }
  const first = Number(hoveredRegister.slice(1)) * 4;
  const bytes = Array.from(memory.subarray(first, first + 4), byte => hex(byte, 2));
  memoryRegister.textContent = `${hoveredRegister} ${hex(first, 4)}-${hex(first + 3, 4)} ${bytes.join(" ")}`;
}

function showCursor() {
  const before = source.value.slice(0, source.selectionStart);
  get("cursor").textContent = `Ln ${before.split("\n").length}, Col ${before.length - before.lastIndexOf("\n")}`;
}

function showCpuRegisters(ilc?: number, ccr?: number) {
  ilcValue.textContent = ilc === undefined ? "—" : hex(ilc, 4);
  ccrValue.textContent = ccr === undefined ? "—" : hex(ccr, 1);
  const activeFlags: string[] = [];
  for (const [index, flag] of Array.from(ccrFlags.children).entries()) {
    const active = ccr !== undefined && Boolean(ccr & (8 >> index));
    flag.setAttribute("data-set", String(active));
    if (active) activeFlags.push(flag.getAttribute("title")!);
  }
  ccrFlags.setAttribute("aria-label", ccr === undefined ? "Condition flags unavailable" :
    (activeFlags.length ? `Active condition flags: ${activeFlags.join(", ")}` : "No condition flags set"));
}

function renderMemory() {
  const rowHeight = parseFloat(getComputedStyle(rows).getPropertyValue("--row"));
  const first = Math.max(0, Math.floor(scroll.scrollTop / rowHeight) - 2);
  const last = Math.min(4096, first + Math.ceil(scroll.clientHeight / rowHeight) + 5);
  const fragment = document.createDocumentFragment();
  for (let row = first; row < last; row++) {
    const start = row * 16;
    const line = document.createElement("div");
    line.className = "memory-row";
    line.style.top = `${row * rowHeight}px`;
    if (selectedAddress >= start && selectedAddress < start + 16) line.classList.add("selected");
    const location = document.createElement("span");
    location.textContent = hex(start, 4);
    const bytes = document.createElement("span");
    const registerRow = start < 0x40;
    let group: HTMLSpanElement | undefined;
    let characters = "";
    for (let offset = 0; offset < 16; offset++) {
      const address = start + offset;
      const value = memory[address];
      if (registerRow && offset % 4 === 0) {
        if (offset) bytes.append(" ");
        group = styled("", "register-word");
        const register = `R${address / 4}`;
        group.dataset.register = register;
        group.title = `${register} · ${hex(address, 4)}–${hex(address + 3, 4)}`;
        bytes.append(group);
      } else if (offset) {
        (group ?? bytes).append(" ");
      }
      const changed = assembled && value !== assembled.memory[address];
      const byte = styled(hex(value, 2), changed ? "changed" : value === 0 ? "zero" : "");
      if (addressLines[address]) byte.dataset.sourceLine = String(addressLines[address]);
      if (!group) byte.title = hex(address, 4);
      (group ?? bytes).append(byte);
      characters += value >= 32 && value <= 126 ? String.fromCharCode(value) : ".";
    }
    const decoded = document.createElement("span");
    decoded.textContent = characters;
    line.append(location, bytes, decoded);
    fragment.append(line);
  }
  rows.replaceChildren(fragment);
  paintLinkedBytes();
  showRegisterPreview();
  get("memory-state").textContent = memoryMode;
  resetMemoryButton.hidden = !assembled || memory === assembled.memory;
}

function jump(address: number, includeRegisters = false) {
  selectedAddress = address;
  const rowHeight = parseFloat(getComputedStyle(rows).getPropertyValue("--row"));
  scroll.scrollTop = includeRegisters ? 0 : Math.max(0, (Math.floor(address / 16) - 2) * rowHeight);
  addressInput.value = hex(address, 4);
  renderMemory();
}

function compile(resetMemory = false) {
  error = undefined;
  linkedLine = 0;
  addressLines.fill(0);
  lineRanges.clear();
  if (resetMemory) {
    lastLoad = undefined;
    memory = new Uint8Array(65536);
  }
  try {
    const { image, byteCount, emissions } = assembleWithMap(source.value);
    const { memory: loaded, entry } = readImage(image);
    assembled = { image, memory: loaded, entry };
    showCpuRegisters(entry, 0);
    lineRanges = new Map(emissions.map(range => [range.line, range]));
    for (const { line, address, length } of emissions) addressLines.fill(line, address, address + length);
    memory = loaded;
    memoryMode = "Assembled image";
    status.dataset.kind = "ok";
    status.textContent = `${byteCount.toLocaleString()} bytes · Entry ${hex(entry, 4)}`;
    if (!lastLoad) jump(entry, entry < 0x80);
    lastLoad = loaded;
  } catch (failure) {
    assembled = undefined;
    showCpuRegisters();
    error = failure instanceof AssemblyDiagnostic ? failure : undefined;
    if (lastLoad) memory = lastLoad;
    memoryMode = lastLoad ? "Last successful assembly" : "No assembled image";
    status.dataset.kind = "error";
    status.textContent = error ? `Line ${error.line}, Col ${error.column} · ${error.detail}` : (failure as Error).message;
    if (resetMemory) jump(0x40);
  }
  errorButton.hidden = !error;
  run.disabled = !assembled || Boolean(worker);
  renderEditor();
  renderMemory();
  showCursor();
}

function runProgram() {
  if (!assembled || worker) return;
  output.textContent = "";
  const activeWorker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  worker = activeWorker;
  setRunStatus("Running…");
  activeWorker.onmessage = ({ data }) => {
    if (worker !== activeWorker) return;
    stopRun();
    output.textContent = data.output;
    memory = data.memory;
    showCpuRegisters(data.ilc, data.ccr);
    memoryMode = data.error ? "Memory at fault" : "After run";
    setRunStatus(data.error || `Exited · ${data.steps.toLocaleString()} instructions`, Boolean(data.error));
    renderMemory();
  };
  activeWorker.onerror = event => {
    event.preventDefault();
    if (worker !== activeWorker) return;
    stopRun();
    setRunStatus(event.message || "Unable to start the simulator", true);
  };
  timeout = window.setTimeout(() => {
    if (worker !== activeWorker) return;
    stopRun();
    setRunStatus("Execution timed out", true);
  }, 3000);
  activeWorker.postMessage({ image: assembled.image, input: input.value });
}

get("add-tab").addEventListener("click", () => addTab());
setTheme(document.documentElement.dataset.theme === "dark");
theme.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  setTheme(dark);
  try {
    localStorage.setItem(themeKey, dark ? "dark" : "light");
  } catch {
    // The switch still applies to the current page when storage is unavailable.
  }
});
picker.addEventListener("change", () => {
  if (picker.value) addTab(examples[picker.value]);
  picker.value = "";
});
nameInput.addEventListener("input", () => {
  active().name = uniqueName(nameInput.value, workspace.active);
  get("tab-" + workspace.active).textContent = active().name;
  get("close-" + workspace.active).setAttribute("aria-label", `Close ${active().name}`);
  save();
});
nameInput.addEventListener("blur", () => { nameInput.value = active().name; });
nameInput.addEventListener("keydown", event => { if (event.key === "Enter") nameInput.blur(); });
input.addEventListener("input", () => {
  active().input = input.value;
  save();
});
source.addEventListener("input", () => {
  stopRun();
  active().source = source.value;
  save();
  compile();
  setRunStatus(output.textContent ? "Output from last run" : "Ready");
});
editor.addEventListener("pointermove", event => {
  if (event.pointerType === "touch") return;
  editorPointerY = event.clientY;
  linkAtEditorPointer();
});
editor.addEventListener("pointerleave", () => {
  editorPointerY = undefined;
  linkLine(0, "source");
});
source.addEventListener("scroll", () => {
  syncEditor();
  linkAtEditorPointer();
});
for (const event of ["keyup", "click", "select", "focus"]) source.addEventListener(event, showCursor);
source.addEventListener("keydown", event => {
  if (event.key === "Tab" && !event.shiftKey) {
    event.preventDefault();
    document.execCommand("insertText", false, "    ");
  }
});
document.addEventListener("keydown", event => {
  if (!closeDialog.open && (event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    runProgram();
  }
});
errorButton.addEventListener("click", () => {
  if (!error) return;
  const lines = source.value.split("\n");
  const start = lines.slice(0, error.line - 1).reduce((size, line) => size + line.length + 1, 0);
  const at = start + error.column - 1;
  source.focus();
  source.setSelectionRange(at, at);
  source.scrollTop = Math.max(0, (error.line - 3) * parseFloat(getComputedStyle(source).lineHeight));
  syncEditor();
  showCursor();
});
get<HTMLFormElement>("memory-jump").addEventListener("submit", event => {
  event.preventDefault();
  const value = addressInput.value.trim().replace(/^0x/i, "");
  if (!/^[0-9a-f]{1,4}$/i.test(value)) {
    addressInput.setCustomValidity("Enter an address from 0000 to FFFF.");
    addressInput.reportValidity();
    return;
  }
  jump(parseInt(value, 16));
});
addressInput.addEventListener("input", () => addressInput.setCustomValidity(""));
follow.checked = false;
follow.addEventListener("change", () => {
  if (!follow.checked) linkLine(0, "hex");
});
get("show-registers").addEventListener("click", () => jump(0));
resetMemoryButton.addEventListener("click", () => {
  if (!assembled || worker) return;
  memory = assembled.memory;
  showCpuRegisters(assembled.entry, 0);
  memoryMode = "Assembled image";
  renderMemory();
  scroll.focus({ preventScroll: true });
});
scroll.addEventListener("pointermove", event => {
  if (event.pointerType === "touch") return;
  hexPointer = { x: event.clientX, y: event.clientY };
  linkAtHexPointer();
});
scroll.addEventListener("pointerleave", () => {
  hexPointer = undefined;
  hoveredRegister = undefined;
  showRegisterPreview();
  linkLine(0, "hex");
});
scroll.addEventListener("scroll", () => {
  renderMemory();
  linkAtHexPointer();
});
new ResizeObserver(renderMemory).observe(scroll);
run.addEventListener("click", runProgram);

openTab(active());
