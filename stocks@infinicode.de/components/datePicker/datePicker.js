import Clutter from 'gi://Clutter'
import GLib from 'gi://GLib'
import GObject from 'gi://GObject'
import Shell from 'gi://Shell'
import St from 'gi://St'
import { boxOrientation } from '../../helpers/compat.js'
import { Translations } from '../../helpers/translations.js'

const DAYS_PER_WEEK = 7
const WEEKS_SHOWN = 6

const pad = value => value.toString().padStart(2, '0')

const formatDate = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const formatTime = date => `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`

// Formats with the user's locale, e.g. month names and weekday abbreviations
const formatLocalized = (date, format) => GLib.DateTime.new_local(
  date.getFullYear(),
  date.getMonth() + 1,
  date.getDate(),
  12, 0, 0
).format(format)

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

// Parses a typed YYYY-MM-DD date, returns null unless it is a real day
const parseTypedDate = text => {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text.trim())

  if (!match) {
    return null
  }

  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(year, month - 1, day)

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

// Parses the stored transaction date format (YYYY-MM-DDTHH:MM:SS, local time)
const parseDate = value => {
  const date = value ? new Date(value) : new Date()

  return isNaN(date.getTime()) ? new Date() : date
}

export const DatePicker = GObject.registerClass({
  GTypeName: 'StockExtension_DatePicker',
  Signals: {
    'date-changed': {
      param_types: [GObject.TYPE_STRING]
    }
  }
}, class DatePicker extends St.BoxLayout {
  _init ({ value }) {
    super._init({
      style_class: 'date-picker',
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    const initialDate = parseDate(value)

    // keep the time portion of an existing transaction, only the day is picked
    // a newly picked day gets a fixed time so same-day transactions order predictably
    this._time = value && !isNaN(new Date(value).getTime()) ? formatTime(initialDate) : '00:00:00'
    this._selectedDate = new Date(initialDate.getFullYear(), initialDate.getMonth(), initialDate.getDate())
    this._weekStart = Shell.util_get_week_start()
    this._dayButtons = []

    const inputRow = new St.BoxLayout({ style_class: 'date-picker-input-row' })

    this._entry = new St.Entry({
      style_class: 'form-element-entry date-picker-entry',
      hint_text: 'YYYY-MM-DD',
      text: formatDate(this._selectedDate),
      can_focus: true,
      x_expand: true
    })

    this._entry.clutter_text.connect('text-changed', () => this._onTextChanged())

    inputRow.add_child(this._entry)

    this._toggleButton = new St.Button({
      style_class: 'button date-picker-button',
      icon_name: 'x-office-calendar-symbolic',
      accessible_name: Translations.DATE_PICKER.OPEN_CALENDAR,
      can_focus: true,
      y_align: Clutter.ActorAlign.CENTER
    })

    this._toggleButton.connect('clicked', () => this._setOpen(!this._calendar.visible))

    inputRow.add_child(this._toggleButton)

    this.add_child(inputRow)

    this._calendar = new St.Widget({
      style_class: 'calendar date-picker-calendar',
      layout_manager: new Clutter.GridLayout(),
      x_align: Clutter.ActorAlign.START,
      reactive: true,
      visible: false
    })

    this._buildHeader()

    this.add_child(this._calendar)
  }

  // empty when the typed text is not a valid date, so saving reports an error
  get value () {
    return this._selectedDate ? `${formatDate(this._selectedDate)}T${this._time}` : ''
  }

  _onTextChanged () {
    if (this._updatingText) {
      return
    }

    this._selectedDate = parseTypedDate(this._entry.text)

    if (this._selectedDate && this._calendar.visible) {
      this._setOpen(true)
    }

    this.emit('date-changed', this.value)
  }

  _setOpen (open) {
    if (open) {
      // open on the month of the selected date, or today while the text is invalid
      const viewDate = this._selectedDate || new Date()
      this._viewYear = viewDate.getFullYear()
      this._viewMonth = viewDate.getMonth()
      this._rebuildDays()
    }

    this._calendar.visible = open
  }

  _buildHeader () {
    const layout = this._calendar.layout_manager

    const header = new St.BoxLayout({ style_class: 'calendar-month-header' })
    layout.attach(header, 0, 0, DAYS_PER_WEEK, 1)

    header.add_child(this._createPagerButton('media-seek-backward-symbolic', Translations.DATE_PICKER.PREVIOUS_YEAR, () => this._moveView(-1, 0)))
    header.add_child(this._createPagerButton('pan-start-symbolic', Translations.DATE_PICKER.PREVIOUS_MONTH, () => this._moveView(0, -1)))

    this._monthLabel = new St.Label({
      style_class: 'calendar-month-label',
      x_align: Clutter.ActorAlign.CENTER,
      x_expand: true,
      y_align: Clutter.ActorAlign.CENTER
    })
    header.add_child(this._monthLabel)

    header.add_child(this._createPagerButton('pan-end-symbolic', Translations.DATE_PICKER.NEXT_MONTH, () => this._moveView(0, 1)))
    header.add_child(this._createPagerButton('media-seek-forward-symbolic', Translations.DATE_PICKER.NEXT_YEAR, () => this._moveView(1, 0)))

    // weekday headings, starting at the locale's first day of the week
    const iter = new Date(2000, 0, 2) // a Sunday
    iter.setDate(iter.getDate() + this._weekStart)

    for (let col = 0; col < DAYS_PER_WEEK; col++) {
      layout.attach(new St.Label({
        style_class: 'calendar-day-heading',
        text: formatLocalized(iter, '%a')
      }), col, 1, 1, 1)

      iter.setDate(iter.getDate() + 1)
    }
  }

  _createPagerButton (iconName, accessibleName, callback) {
    const button = new St.Button({
      style_class: 'pager-button',
      icon_name: iconName,
      accessible_name: accessibleName,
      can_focus: true
    })

    button.connect('clicked', callback)

    return button
  }

  // only changes which month is shown, never the selected date
  _moveView (years, months) {
    const view = new Date(this._viewYear + years, this._viewMonth + months, 1)

    // GLib.DateTime only supports years 1..9999
    if (view.getFullYear() < 1 || view.getFullYear() > 9999) {
      return
    }

    this._viewYear = view.getFullYear()
    this._viewMonth = view.getMonth()
    this._rebuildDays()
  }

  _rebuildDays () {
    this._dayButtons.forEach(button => button.destroy())
    this._dayButtons = []

    const firstOfMonth = new Date(this._viewYear, this._viewMonth, 1)
    this._monthLabel.text = formatLocalized(firstOfMonth, '%OB %Y')

    const leadingDays = (DAYS_PER_WEEK + firstOfMonth.getDay() - this._weekStart) % DAYS_PER_WEEK
    const iter = new Date(this._viewYear, this._viewMonth, 1 - leadingDays)
    const today = new Date()
    const layout = this._calendar.layout_manager

    for (let row = 0; row < WEEKS_SHOWN; row++) {
      for (let col = 0; col < DAYS_PER_WEEK; col++) {
        const date = new Date(iter)

        let styleClass = 'calendar-day'

        if (sameDay(date, today)) {
          styleClass += ' calendar-today'
        } else if (date.getMonth() !== this._viewMonth) {
          styleClass += ' calendar-other-month'
        }

        const button = new St.Button({
          style_class: styleClass,
          label: date.getDate().toString(),
          accessible_name: formatLocalized(date, '%x'),
          can_focus: true
        })

        if (this._selectedDate && sameDay(date, this._selectedDate)) {
          button.add_style_pseudo_class('selected')
        }

        button.connect('clicked', () => this._selectDate(date))

        layout.attach(button, col, row + 2, 1, 1)
        this._dayButtons.push(button)

        iter.setDate(iter.getDate() + 1)
      }
    }
  }

  _selectDate (date) {
    this._selectedDate = date

    this._updatingText = true
    this._entry.text = formatDate(date)
    this._updatingText = false

    this._setOpen(false)

    this.emit('date-changed', this.value)
  }
})
