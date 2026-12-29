/** Only the AimSpec entry point changes executable references; file/skill names remain compatible. */
export function aimSpecReferences(text: string): string {
  if (process.env.AIMSPEC_MODE !== '1') return text;
  return text.replace(/\bopenspec(?= (?:init|update|config|status|instructions|new|list|show|validate|archive|schema|schemas|lifecycle|store|context|doctor|view|templates|preset|workset|feedback|version|completion|change)\b)/g, 'aimspec')
    .replace(/\bopenspec(?= --(?:version|help|no-color)\b)/g, 'aimspec')
    .replaceAll('openspec <command> --help', 'aimspec <command> --help')
    .replaceAll('Bash(openspec:*)', 'Bash(aimspec:*)')
    .replaceAll('Requires openspec CLI', 'Requires AimSpec CLI');
}
/** Use only when composing framework-owned commands. */
export function workflowExecutable(): 'aimspec' | 'openspec' {
  return process.env.AIMSPEC_MODE === '1' ? 'aimspec' : 'openspec';
}
