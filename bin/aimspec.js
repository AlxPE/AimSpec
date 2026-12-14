#!/usr/bin/env node
// The fork has its own executable; it does not replace a global openspec binary.
process.env.AIMSPEC_MODE = '1';
process.env.DO_NOT_TRACK = '1';
process.env.OPENSPEC_TELEMETRY = '0';
process.env.OPENSPEC_SKILLS_SCOPE ??= 'project';
const { runAimSpec } = await import('../dist/aimspec/cli.js');
try { await runAimSpec(); }
catch (error) { console.error(`AimSpec: ${error.message}`); process.exitCode = 1; }
