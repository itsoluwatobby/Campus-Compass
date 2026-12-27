import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    testTimeout: 30000,
    // Both test files hit the same shared, stateful Firebase emulators (Firestore/Auth/Functions
    // on fixed ports) rather than isolated instances. Running them in parallel lets one file's
    // clearFirestore()/account-reset calls wipe data mid-flight from the other — fileParallelism
    // must stay off here (unlike a typical unit-test suite) or results become flaky/order-dependent.
    fileParallelism: false,
  },
})
