/** Records the state the leak check in global-teardown.ts compares against (see temp-guard.ts). */
import { leakCandidates, runTemp, sweepStaleRuns, systemTemp } from './temp-guard';

export default function globalSetup(): void {
  const swept = sweepStaleRuns();
  if (swept.length) {
    console.warn(`Removed Temp folders of ${swept.length} interrupted test run(s): ${swept}`);
  }
  process.env.PIXLANCE_RUN_START = new Date().toISOString();
  process.env.PIXLANCE_TEMP_BASELINE = JSON.stringify(leakCandidates(systemTemp()));
  console.log(`Browser test Temp folder: ${runTemp()}`);
}
