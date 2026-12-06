import Adw from 'gi://Adw'

import { Translations } from '../../../helpers/translations.js'

export const confirmRemoval = (widget, heading, body, onConfirm) => {
  const dialog = new Adw.AlertDialog({ heading, body })

  dialog.add_response('cancel', Translations.MISC.CANCEL)
  dialog.add_response('delete', Translations.MISC.DELETE)
  dialog.set_response_appearance('delete', Adw.ResponseAppearance.DESTRUCTIVE)
  dialog.set_default_response('cancel')
  dialog.set_close_response('cancel')

  dialog.choose(widget.get_root(), null, (source, result) => {
    if (source.choose_finish(result) === 'delete') {
      onConfirm()
    }
  })
}
