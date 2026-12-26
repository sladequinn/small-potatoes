import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['test/balance.sim.ts'], silent: false, reporters: ['verbose'] } })
