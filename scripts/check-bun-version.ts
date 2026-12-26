const versionFile = new URL("../.bun-version", import.meta.url);
const required = (await Bun.file(versionFile).text()).trim();

if (!Bun.semver.satisfies(Bun.version, required)) {
  console.error(
    `Bun ${required} is required (.bun-version), found ${Bun.version}.\n` + "Run: bun upgrade"
  );
  process.exit(1);
}
