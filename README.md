# guardrun-cli

Guardrail Rule Runner checks JSONL model samples against regex and length rules. It prints one tab-separated finding per line and exits non-zero when an error-level rule fails.

```sh
node --experimental-strip-types src/cli.ts samples.jsonl --rules rules.ini
```

Run the tests with `npm test`.
