import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', '.external', 'Cute-Go-main', 'badukai-main', 'android', 'katago_opencl', 'docs']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // The React Compiler's manual-memoization checker is not applicable:
      // the project does not run the React Compiler babel plugin, and the
      // checker cannot model react-i18next's `useTranslation()` return value
      // (it treats `t` as a mutable value, flagging unrelated memoized hooks
      // like "dependency may be mutated later"). exhaustive-deps below still
      // guards real missing-dependency bugs.
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
])
