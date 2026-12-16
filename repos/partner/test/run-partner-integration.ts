if (!process.env.PARTNER_TEST_ADMIN_DATABASE_URL) {
  process.stderr.write(
    'Set PARTNER_TEST_ADMIN_DATABASE_URL to run the PostgreSQL integration tests. Each run creates and retains an exclusive database.\n',
  );
  process.exitCode = 1;
} else {
  const test = Bun.spawnSync(
    [process.execPath, 'test', './test/partner-foundation.integration.spec.ts'],
    {
      cwd: process.cwd(),
      env: process.env,
      stdin: 'inherit',
      stdout: 'inherit',
      stderr: 'inherit',
    },
  );
  process.exitCode = test.exitCode;
}
