import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';

const GI_SHELL = ['gi://St', 'gi://Clutter', 'gi://Meta', 'gi://Shell'];
const GI_GTK = ['gi://Gtk', 'gi://Gtk*', 'gi://Adw', 'gi://Gdk', 'gi://Gdk*'];

const restrict = (paths, patterns) => ({
    'no-restricted-imports': ['error', {paths, patterns}],
});

const gi = (names, message) => names.map(name => ({name, message}));
const layerImport = (group, message) => ({group: [group], message, caseSensitive: true});

// Layer boundaries (see GNOME extension review guidelines):
// ui/ + extension.js run in the shell, prefs/ + prefs.js in the Extensions app.
const overrides = [
    {
        files: ['stocks@infinicode.de/lib/**/*.js'],
        rules: restrict([], [
            {group: ['gi://*', '!gi://GLib'], message: 'lib/ is process-agnostic: only gi://GLib is allowed', caseSensitive: true},
            {group: ['resource:///*'], message: 'lib/ must not depend on shell or prefs resources', caseSensitive: true},
            layerImport('**/ui/**', 'lib/ must not import from ui/'),
            layerImport('**/prefs/**', 'lib/ must not import from prefs/'),
            layerImport('**/services/**', 'lib/ must not import from services/'),
        ]),
    },
    {
        files: ['stocks@infinicode.de/services/**/*.js'],
        rules: restrict(
            [
                ...gi([...GI_SHELL, ...GI_GTK, 'gi://Pango'], 'services/ is shared by shell and prefs: no UI toolkit imports'),
            ],
            [
                {group: ['gi://Gtk*', 'gi://Gdk*', 'gi://Pango*'], message: 'services/ is shared by shell and prefs: no UI toolkit imports', caseSensitive: true},
                {group: ['resource:///*'], message: 'services/ must not depend on shell or prefs resources', caseSensitive: true},
                layerImport('**/ui/**', 'services/ must not import from ui/'),
                layerImport('**/prefs/**', 'services/ must not import from prefs/'),
            ],
        ),
    },
    {
        files: ['stocks@infinicode.de/ui/**/*.js', 'stocks@infinicode.de/extension.js'],
        rules: restrict(
            gi(GI_GTK, 'Shell code must not import Gtk/Adw/Gdk (they are not available in the shell process)'),
            [
                {group: ['gi://Gtk*', 'gi://Gdk*'], message: 'Shell code must not import Gtk/Gdk', caseSensitive: true},
                {group: ['resource:///org/gnome/Shell/Extensions/*'], message: 'Extension prefs resources are only available in the Extensions app, not the shell', caseSensitive: true},
                layerImport('**/prefs/**', 'ui/ runs in the shell and must not import prefs/ code'),
            ],
        ),
    },
    {
        files: ['stocks@infinicode.de/prefs/**/*.js', 'stocks@infinicode.de/prefs.js'],
        rules: restrict(
            gi(GI_SHELL, 'prefs runs in the Extensions app, not the shell'),
            [
                {group: ['resource:///org/gnome/shell/*'], message: 'prefs runs in the Extensions app, not the shell', caseSensitive: true},
                layerImport('**/ui/**', 'prefs must not import ui/ code (shell-only)'),
            ],
        ),
    },
];

// Rules modeled on GNOME Shell's own ESLint config / the extension review guidelines.
export default [
    js.configs.recommended,
    {
        files: ['stocks@infinicode.de/**/*.js', 'tests/**/*.js'],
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
    ...overrides,
];
