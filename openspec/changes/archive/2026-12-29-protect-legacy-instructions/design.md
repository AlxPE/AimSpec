Reuse the inherited released-output check for legacy commands, instruction files and marker blocks. Apply it before either native operation, including preview. A forced update is not an ownership claim. Avoid guessing which instructions are disposable. Leave custom blocks untouched and report affected files for manual reconciliation.

Verification: 224 tests passed across AimSpec and legacy cleanup, including customized marker preservation during all three operations. Clean TypeScript and lint checks passed. The release gate separately exercises historical upgrade paths.
