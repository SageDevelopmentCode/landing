/** Lets `node --test` import the app's TypeScript: tries `.ts` when a TypeScript file imports without an extension, and maps `@/` to the repo root. */
import { registerHooks } from 'node:module'

const ROOT = new URL('../../', import.meta.url).href

registerHooks({
  resolve(specifier, context, next) {
    if (!context.parentURL?.endsWith('.ts')) return next(specifier, context)
    if (specifier.startsWith('@/')) specifier = ROOT + specifier.slice(2)
    if (/^(\.{1,2}\/|file:)/.test(specifier) && !/\.\w+$/.test(specifier)) {
      return next(`${specifier}.ts`, context)
    }
    return next(specifier, context)
  },
})
