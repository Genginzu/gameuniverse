import packageJson from "../package.json";

const required = packageJson.engines.bun;

if (!Bun.semver.satisfies(Bun.version, required)) {
  console.error(
    `Bun ${required} is required (package.json engines.bun), found ${Bun.version}.\n` +
      "Run: bun upgrade"
  );
  process.exit(1);
}
