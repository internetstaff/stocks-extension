import { initTranslations } from '../../stocks@infinicode.de/lib/translations.js'

// Translations are identity so tests can match on the English source strings
initTranslations(s => s)

// GNOME Shell installs String.prototype.format for extensions
String.prototype.format = imports.format.format
