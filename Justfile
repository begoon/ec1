set positional-arguments

default:
    @just --list

# Assemble a source file. Pass an optional output path and assembler options.
assemble source *arguments:
    bun ec1asm.ts "$@"

# Run a load image. Pass simulator options after the image.
run image *options:
    bun ec1sim.ts "$@"

# Run a load image with instruction tracing enabled.
trace image *options:
    image=$1; shift; bun ec1sim.ts "$image" --trace "$@"

# Run the assembler, simulator, and load-format tests.
test:
    bun test

# Rebuild the browser bundles served from docs/.
build-playground:
    bun build playground/app.ts playground/worker.ts --target browser --loader .asm:text --outdir docs --minify

# Run the playground locally. Set PORT to choose another port.
playground: build-playground
    bun playground/serve.ts

# Assemble and run all examples in a temporary directory.
demo:
    #!/usr/bin/env sh
    set -eu
    scratch=$(mktemp -d "${TMPDIR:-/tmp}/ec1-demo.XXXXXX")
    trap 'rm -r "$scratch"' 0
    for example in sum echo sieve; do
        bun ec1asm.ts "examples/$example.asm" "$scratch/$example.hex"
    done
    bun ec1asm.ts examples/pythagoras.asm "$scratch/pythagoras.hex" --with examples/pythagoras-support.asm
    printf 'sum (4 + 5): '
    printf '4 5\n' | bun ec1sim.ts "$scratch/sum.hex"
    printf 'echo (Z): '
    printf 'Z' | bun ec1sim.ts "$scratch/echo.hex"
    printf 'primes (up to 30): '
    printf '30\n' | bun ec1sim.ts "$scratch/sieve.hex"
    printf 'pythagoras (3, 4, 5): '
    bun ec1sim.ts "$scratch/pythagoras.hex"
    printf '\n'

# Package the VS Code extension into the given directory.
vsix directory=".":
    #!/usr/bin/env sh
    set -eu
    mkdir -p "$1"
    output=$(cd "$1" && pwd)
    cd vscode-ec1
    npx --yes --package @vscode/vsce@4.1.1 -- vsce package --allow-missing-repository --out "$output"

# Install a VSIX in the current VS Code profile.
install-vsix package="":
    #!/usr/bin/env sh
    set -eu
    package=$1
    if [ -z "$package" ]; then
        package=$(bun -e 'import manifest from "./vscode-ec1/package.json"; console.log(`${manifest.name}-${manifest.version}.vsix`)')
    fi
    code --install-extension "$package"

# Bundle the npm packages @ec-1/asm and @ec-1/sim into packages/*/dist.
build-packages:
    cd packages/asm && bun run build
    cd packages/sim && bun run build

# Bump both npm packages to the next patch version, tag it and push; the
# publish workflow then releases them through npm trusted publishing.
release: test build-packages
    #!/usr/bin/env sh
    set -eu
    test "$(git branch --show-current)" = main || { echo "release from main" >&2; exit 1; }
    git diff --quiet && git diff --cached --quiet || { echo "commit or stash changes first" >&2; exit 1; }
    git pull --ff-only
    (cd packages/asm && npm version patch --no-git-tag-version >/dev/null)
    (cd packages/sim && npm version patch --no-git-tag-version >/dev/null)
    version=$(node -p 'require("./packages/asm/package.json").version')
    test "$version" = "$(node -p 'require("./packages/sim/package.json").version')" || { echo "package versions differ" >&2; exit 1; }
    git commit -qam "chore: release $version to npm"
    git tag "v$version"
    git push origin main "v$version"
