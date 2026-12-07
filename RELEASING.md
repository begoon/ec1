# Releasing to npm

A release publishes the assembler and simulator to npm as
[@ec-1/asm](https://www.npmjs.com/package/@ec-1/asm) and
[@ec-1/sim](https://www.npmjs.com/package/@ec-1/sim), so that anyone with
Node 18 or later can run them with `npx @ec-1/asm` and `npx @ec-1/sim`.
Both packages are always released together with the same version.

The browser playground and the VS Code extension are not part of this
release. The playground is served from `docs/` on `main`, and the extension
is packaged with `just vsix`.

## When to release

Release when a change to the assembler, the simulator, or the code they
share (`ec1assembler.ts`, `ec1machine.ts`, `ec1hex.ts`, `ec1isa.ts`,
`ec1real.ts`) should reach npm users.

Pick the version by what changes for someone running the commands:

- patch: fixes, and changes that leave every existing program and command
  line working as before;
- minor: new instructions, directives or options;
- major: a source program, load image or command line that worked before
  stops working.

## How it works

`packages/asm` and `packages/sim` each hold a `package.json`, a README for
npm and a small `cli.ts` that calls `main` from `ec1asm.ts` or `ec1sim.ts`.
Before every publish, `prepublishOnly` bundles `cli.ts` with Bun into a
single, dependency-free `dist/cli.js` for Node. Only `dist/`, the README
and `package.json` go into the package.

Pushing a tag `vX.Y.Z` starts the **publish** workflow
(`.github/workflows/publish.yml`):

1. `check` fails unless the tag is `v` plus the version in both
   `packages/asm/package.json` and `packages/sim/package.json`, and the
   tagged commit is on `main`. It then runs `bun test`.
2. `npm` runs in the GitHub environment `npm` and publishes both packages
   with npm trusted publishing: GitHub's OIDC token authenticates the
   upload, so there is no npm token anywhere, and npm attaches a provenance
   statement. A package that npm already has at this version counts as
   done, so rerunning the workflow after a partial failure publishes only
   what is missing.

## Patch release

From a clean `main`:

```sh
just release
```

The recipe runs the tests and builds both bundles, then refuses to go on
unless you are on `main` with no uncommitted changes. It pulls, bumps both
packages to the next patch version, commits `chore: release X.Y.Z to npm`,
tags `vX.Y.Z` and pushes `main` and the tag.

## Minor or major release

`just release` only bumps the patch version. For any other version:

1. Set `"version": "X.Y.Z"` in both `packages/asm/package.json` and
   `packages/sim/package.json`.
2. Check the release locally:

   ```sh
   just test
   just build-packages
   (cd packages/asm && npm pack --dry-run)   # only dist/cli.js, README.md, package.json
   (cd packages/sim && npm pack --dry-run)
   ```

3. Commit and push to `main`, then tag:

   ```sh
   git commit -am "chore: release X.Y.Z to npm"
   git push origin main
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

## Watch and verify

```sh
gh run watch "$(gh run list --workflow publish.yml --limit 1 --json databaseId --jq '.[0].databaseId')" --exit-status
```

The npm job log shows `+ @ec-1/asm@X.Y.Z` and `+ @ec-1/sim@X.Y.Z`. The
registry can take a few minutes to show a new version, so `npm view` and
`npx` may keep serving the previous one (or, for a brand-new package,
answer 404) for a while. Then check the published commands:

```sh
npx @ec-1/asm@X.Y.Z examples/sum.asm /tmp/sum.hex
printf '4 5\n' | npx @ec-1/sim@X.Y.Z /tmp/sum.hex   # prints 9
```

## If the publish workflow fails

- **The tag does not match the versions**: delete the tag
  (`git push --delete origin vX.Y.Z && git tag -d vX.Y.Z`), fix the
  versions on `main`, and tag again. Nothing was published.
- **The tests fail**: delete the tag the same way, fix the code on
  `main`, and release again.
- **npm fails with E403 or E404 before uploading**: the trusted publisher
  of the package must name repository `begoon/ec1`, workflow
  `publish.yml` and environment `npm`, and allow publishing. Check it with
  `npm trust list @ec-1/asm` (and `@ec-1/sim`). The job publishes with
  `--loglevel verbose` because npm explains a failed OIDC exchange only at
  that level. Do not add an npm token instead.
- **One package was published and the other failed**: fix the cause and
  rerun the failed job (`gh run rerun <run id> --failed`). The package
  already on npm is skipped.

A version on npm cannot be replaced or reused. To withdraw one, deprecate
it (`npm deprecate @ec-1/asm@X.Y.Z "<reason>"`) and release a fixed
version.

## One-time setup

Version 0.1.0 of both packages was published by hand, and both trusted
publishers were added then. This is recorded in case it has to be redone,
for example for a new package.

1. Optionally, create the GitHub environment `npm` in the repository
   settings (`gh api -X PUT repos/begoon/ec1/environments/npm`) and add
   required reviewers to gate the npm job. Without reviewers, anyone with
   write access can start a release. GitHub creates the environment by
   itself the first time the workflow runs, if it does not exist.
2. Create the npm organisation `ec-1`, which owns the `@ec-1` scope. The
   scope `@ec1` belongs to another npm user.
3. Publish the first version by hand, because npm adds a trusted publisher
   only to a package that exists. Each command asks for two-factor
   authentication:

   ```sh
   npm login
   (cd packages/asm && npm publish --access public)
   (cd packages/sim && npm publish --access public)
   ```

4. Add the trusted publishers:

   ```sh
   npm trust github @ec-1/asm --file publish.yml --repository begoon/ec1 --environment npm --allow-publish
   npm trust github @ec-1/sim --file publish.yml --repository begoon/ec1 --environment npm --allow-publish
   ```

5. Optionally, set each package on npmjs.com to disallow publishing with
   tokens.
