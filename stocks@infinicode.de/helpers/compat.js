import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'

// St.BoxLayout gained the `orientation` property in GNOME 48 and dropped
// `vertical` in GNOME 51. Pick whichever the running shell supports.
const HAS_ORIENTATION = !!GObject.Object.find_property.call(St.BoxLayout, 'orientation')

export const boxOrientation = orientation => HAS_ORIENTATION
  ? { orientation }
  : { vertical: orientation === Clutter.Orientation.VERTICAL }
