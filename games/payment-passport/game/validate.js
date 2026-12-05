/* Payment Passport: question validation.
   Runs at start-up in the browser and in tools/test.js. Invalid questions are dropped from play
   and reported in the console and on the About screen. */
(function (root) {
  const PP = (root.PP = root.PP || {});
  const FORMATS = ['country', 'method', 'currency', 'history', 'scenario', 'odd', 'tf', 'match', 'order'];
  const CHOICE = ['country', 'method', 'currency', 'history', 'scenario', 'odd', 'tf'];

  function norm(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9À-ɏ]+/g, ' ').trim();
  }

  PP.validateBank = function (bank, sources, countries) {
    const errors = [];
    const warnings = [];
    const ids = new Set();
    const texts = new Map();
    const codes = new Set(countries.map((c) => c.code).concat(['global']));
    const valid = [];

    for (const q of bank.questions) {
      const e = [];
      const where = q.id || '(no id)';
      if (!q.id) e.push('missing id');
      else if (ids.has(q.id)) e.push('duplicate id');
      ids.add(q.id);
      if (!codes.has(q.m)) e.push('unknown market ' + q.m);
      if (!FORMATS.includes(q.f)) e.push('unknown format ' + q.f);
      if (![1, 2, 3, 4].includes(q.d)) e.push('difficulty must be 1-4');
      if (!q.q || q.q.length < 8) e.push('question text missing');
      const key = norm(q.q);
      if (texts.has(key)) e.push('duplicate question text (same as ' + texts.get(key) + ')');
      texts.set(key, q.id);
      if (!['published', 'draft'].includes(q.status)) e.push('bad status');

      if (CHOICE.includes(q.f)) {
        if (!Array.isArray(q.o) || q.o.length < 2) e.push('needs at least 2 options');
        else {
          const seen = new Set(q.o.map(norm));
          if (seen.size !== q.o.length) e.push('duplicate options');
          if (!q.o.includes(q.a)) e.push('answer not among options');
          if (q.f === 'tf' && (q.o.length !== 2 || !q.o.includes('True') || !q.o.includes('False'))) e.push('true/false needs exactly True and False');
          if (q.f !== 'tf' && q.o.length !== 4) warnings.push(where + ': choice question without 4 options');
        }
      }
      if (q.f === 'match') {
        if (!Array.isArray(q.pairs) || q.pairs.length < 3) e.push('match needs at least 3 pairs');
        else {
          const l = new Set(q.pairs.map((p) => norm(p[0])));
          const r = new Set(q.pairs.map((p) => norm(p[1])));
          if (l.size !== q.pairs.length || r.size !== q.pairs.length) e.push('match items must be unique on both sides');
          if (q.pairs.some((p) => !p[0] || !p[1])) e.push('empty match item');
        }
      }
      if (q.f === 'order') {
        if (!Array.isArray(q.items) || q.items.length < 3) e.push('order needs at least 3 items');
        else if (new Set(q.items.map(norm)).size !== q.items.length) e.push('order items must be unique');
      }

      if (q.status === 'published') {
        if (!q.exp) e.push('published question needs an explanation');
        if (!Array.isArray(q.src) || !q.src.length) e.push('published question needs at least one source');
        else
          for (const s of q.src) {
            const src = sources[s];
            if (!src) e.push('unknown source ' + s);
            else if (!/^https:\/\/[^\s]+\.[^\s]+/.test(src.url) || !src.org) e.push('source ' + s + ' needs an https url and organisation');
          }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(q.verified || '')) e.push('published question needs a verified date');
      }

      if (e.length) errors.push(where + ': ' + e.join('; '));
      else valid.push(q);
    }

    const published = valid.filter((q) => q.status === 'published');
    return { errors, warnings, published, drafts: valid.filter((q) => q.status === 'draft') };
  };
})(typeof window !== 'undefined' ? window : globalThis);
