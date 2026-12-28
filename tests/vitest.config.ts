import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // 60s (not the default 5s, nor even 30s) because the Functions emulator pays a real cold-start
    // cost per distinct callable on first invocation — a test that chains tenantsCreate ->
    // tenantsSetBlocked -> tenantsSetVisibility pays that cost three times, which measured ~22s in
    // isolation and tips past 30s once the full suite's shared emulator is under load from other
    // tests running in the same file. Confirmed via instrumented logging that the callables
    // themselves complete near-instantly once warm — this is cold-start latency, not a hang.
    testTimeout: 60000,
    // Both test files hit the same shared, stateful Firebase emulators (Firestore/Auth/Functions
    // on fixed ports) rather than isolated instances. Running them in parallel lets one file's
    // clearFirestore()/account-reset calls wipe data mid-flight from the other — fileParallelism
    // must stay off here (unlike a typical unit-test suite) or results become flaky/order-dependent.
    fileParallelism: false,
  },
})
