/* Don't Trust Anything! — English (UK), inherits US copy with British spelling overrides */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});
  const I = DTA.I18n;
  const base = I.raw('en-US') || {};
  const uk = Object.assign({}, base, {
    'dress.random': 'Randomise',
    'dress.color.head': 'Headwear Colour',
    'dress.color.neck': 'Neckwear Colour',
    'env.european.desc': 'Cream-coloured cobblestones and flower boxes; even the traps are dressed up.',
    'deathtip.default': 'Tip: Don’t be discouraged. The map never changes — memorise the spot and go again!',
    'help.rating.intro': 'After clearing a stage, you get a reliability score and title based on how many times you died. More deaths, lower tier:',
    'name.sug.0': 'Suspicious Little Fox',
    'name.sug.7': 'Cool-Headed Wolf',
    'trap.controlInvert.name': 'Inverted Controls'
  });
  I.register('en-GB', uk);
})(typeof window !== 'undefined' ? window : globalThis);
