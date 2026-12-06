import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';

// Rules modeled on GNOME Shell's own ESLint config / the extension review guidelines.
export default [
    js.configs.recommended,
    {
        files: ['stocks@infinicode.de/**/*.js'],
        plugins: {'@stylistic': stylistic},
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {
                global: 'readonly',
                log: 'readonly',
                logError: 'readonly',
                print: 'readonly',
                printerr: 'readonly',
                console: 'readonly',
                TextDecoder: 'readonly',
                TextEncoder: 'readonly',
                setTimeout: 'readonly',
                clearTimeout: 'readonly',
                setInterval: 'readonly',
                clearInterval: 'readonly',
                imports: 'readonly',
                ARGV: 'readonly',
            },
        },
        rules: {
            'no-var': 'error',
            'prefer-const': 'error',
            'eqeqeq': ['error', 'always', {null: 'ignore'}],
            'no-unused-vars': ['error', {vars: 'all', args: 'none', caughtErrors: 'none'}],

            // Code style: matches the codebase's existing "standard"-like style
            // (2 spaces, no semicolons, single quotes).
            '@stylistic/indent': ['error', 2, {SwitchCase: 1}],
            '@stylistic/semi': ['error', 'never'],
            '@stylistic/quotes': ['error', 'single', {avoidEscape: true, allowTemplateLiterals: 'always'}],
            '@stylistic/space-before-function-paren': ['error', 'always'],
            '@stylistic/brace-style': ['error', '1tbs', {allowSingleLine: true}],
            '@stylistic/keyword-spacing': 'error',
            '@stylistic/space-infix-ops': 'error',
            '@stylistic/space-before-blocks': 'error',
            '@stylistic/arrow-spacing': 'error',
            '@stylistic/comma-spacing': 'error',
            '@stylistic/key-spacing': 'error',
            '@stylistic/space-in-parens': ['error', 'never'],
            '@stylistic/no-trailing-spaces': 'error',
            '@stylistic/eol-last': 'error',
            '@stylistic/no-multiple-empty-lines': ['error', {max: 2}],
        },
    },
];
