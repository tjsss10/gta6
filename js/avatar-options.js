/* Avatar options shared by the browser (window.AVATAR_OPTIONS) and the API validator (require). */
(function (root) {
  var O = {
    outfit: [
      { id: 'tommy', label: 'Hawaiian shirt', era: 'Vice City · 2002', who: 'Tommy Vercetti' },
      { id: 'gta1', label: 'Leather & red tee', era: 'GTA · 1997', who: 'The original criminals' },
      { id: 'gta3', label: 'Silent leather jacket', era: 'GTA III · 2001', who: 'Claude' },
      { id: 'cj', label: 'White vest', era: 'San Andreas · 2004', who: 'Carl "CJ" Johnson' },
      { id: 'grove', label: 'Grove Street green', era: 'San Andreas · 2004', who: 'Grove Street' },
      { id: 'niko', label: 'Track jacket', era: 'GTA IV · 2008', who: 'Niko Bellic' },
      { id: 'michael', label: 'Grey suit', era: 'GTA V · 2013', who: 'Michael De Santa' },
      { id: 'franklin', label: 'Tee & gold chain', era: 'GTA V · 2013', who: 'Franklin Clinton' },
      { id: 'trevor', label: 'Stained tee', era: 'GTA V · 2013', who: 'Trevor Philips' },
      { id: 'lucia', label: 'Black tank top', era: 'GTA VI · 2026', who: 'Lucia Caminos' },
      { id: 'jason', label: 'Keys denim shirt', era: 'GTA VI · 2026', who: 'Jason Duval' },
      { id: 'inmate', label: 'Penitentiary orange', era: 'GTA VI · 2026', who: 'Leonida Penitentiary' }
    ],
    hair: [
      { id: 'short', label: 'Short' }, { id: 'slick', label: 'Slicked back' }, { id: 'buzz', label: 'Buzz cut' },
      { id: 'curly', label: 'Curly' }, { id: 'afro', label: 'Afro' }, { id: 'long', label: 'Long' },
      { id: 'ponytail', label: 'Ponytail' }, { id: 'bun', label: 'Bun' }, { id: 'receding', label: 'Receding' },
      { id: 'bald', label: 'Bald' }
    ],
    hairColor: [
      { id: 'black', label: 'Black', color: '#1d1714' }, { id: 'dark', label: 'Dark brown', color: '#3b2619' },
      { id: 'brown', label: 'Brown', color: '#6b4428' }, { id: 'blonde', label: 'Blonde', color: '#d9b46a' },
      { id: 'red', label: 'Red', color: '#a8432a' }, { id: 'grey', label: 'Grey', color: '#a9a5a2' },
      { id: 'pink', label: 'Vice pink', color: '#ff4f9a' }
    ],
    skin: [
      { id: 's3', label: 'Tan', color: '#c98e66' }, { id: 's1', label: 'Light', color: '#f6d3b8' },
      { id: 's2', label: 'Fair', color: '#e8b48f' }, { id: 's4', label: 'Brown', color: '#a0694a' },
      { id: 's5', label: 'Deep', color: '#7a4a32' }, { id: 's6', label: 'Dark', color: '#523223' }
    ],
    face: [
      { id: 'smile', label: 'Smile' }, { id: 'grin', label: 'Grin' }, { id: 'smirk', label: 'Smirk' }, { id: 'serious', label: 'Serious' }
    ],
    facialHair: [
      { id: 'none', label: 'None' }, { id: 'stubble', label: 'Stubble' }, { id: 'mustache', label: 'Mustache' },
      { id: 'goatee', label: 'Goatee' }, { id: 'beard', label: 'Beard' }
    ],
    extra: [
      { id: 'none', label: 'None' }, { id: 'aviators', label: 'Aviators' }, { id: 'shades', label: 'Shades' },
      { id: 'cap', label: 'Cap' }, { id: 'bandana', label: 'Bandana' }, { id: 'chain', label: 'Gold chain' },
      { id: 'earring', label: 'Earring' }
    ],
    backdrop: [
      { id: 'sunset', label: 'Sunset', color: '#ff7a59' }, { id: 'vice', label: 'Vice pink', color: '#ff4f9a' },
      { id: 'keys', label: 'Keys teal', color: '#1fb5a8' }, { id: 'night', label: 'Night', color: '#3b1f66' },
      { id: 'sand', label: 'Sand', color: '#e9c48f' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = O;
  else root.AVATAR_OPTIONS = O;
})(this);
