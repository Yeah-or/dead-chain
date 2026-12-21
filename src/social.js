import { canShareOrder, cardAlt, cardImage, createPost } from './post-copy.js';

const $ = id => document.getElementById(id);
const names = { game: 'The game', run: 'My run', win: 'Victory', order: 'Killer order', first: 'Best · #1', podium: 'Best · Top 3' };
const medal = mine => Number.isSafeInteger(mine?.value) && mine.value > 0 && mine.value < 1e10 && (mine.rank === 1 ? 'first' : [2,3].includes(mine.rank) && 'podium');
const avatar = /^https:\/\/pbs\.twimg\.com\/profile_images\//;

// Composer links never post on behalf of the player. X can load the artwork
// from the shared page even if the player has never linked an account.
export function createSocial() {
  const picker = $('post-kind'), post = $('post-x'), card = $('post-card'), preview = $('post-image');
  const links = [...document.querySelectorAll('[data-x-profile]')];
  let result, place, chosen, choices;
  function draw() {
    if (!result) return;
    const { won, order, score } = result;
    const options = [won && 'win', !won && canShareOrder(order) && 'order', medal(place),
      (score.survival || score.distance) && 'run', 'game'].filter(Boolean);
    if (options.join() !== choices) {
      choices = options.join();
      picker.replaceChildren(...options.map(key => {
        const el = document.createElement('option');
        el.value = key;
        el.textContent = names[key];
        return el;
      }));
    }
    if (!options.includes(chosen)) chosen = null;
    const kind = chosen || options[0];
    picker.value = kind;
    const draft = createPost(kind, { ...result, ...place });
    post.href = draft.intent;
    post.title = draft.text;
    if (card.download !== 'Dead-Chain-' + kind + '.jpg') {
      card.download = 'Dead-Chain-' + kind + '.jpg';
      preview.alt = cardAlt[kind];
      card.ariaLabel = 'Download card. ' + preview.alt;
      preview.src = card.href = './' + cardImage(kind);
    }
  }
  picker.onchange = () => { chosen = picker.value; draw(); };
  function board(key, mine) {
    const link = $('rank-post'), kind = medal(mine) || 'game';
    const draft = createPost(kind, { ...mine, board: key });
    link.href = draft.intent;
    link.title = draft.text;
    link.textContent = kind === 'game' ? 'Share Dead Chain on X' : 'Share my #' + mine.rank + ' on X';
    link.hidden = false;
  }

  let api, profile = null, enabled = false, sharing = false, busy = false, loaded = false;
  function note(text = '') {
    for (const item of document.querySelectorAll('[data-x-note]')) {
      item.hidden = !text;
      item.textContent = text;
    }
  }
  function render() {
    for (const el of links) {
      el.hidden = !enabled || (!sharing && !profile);
      el.disabled = busy;
      el.textContent = profile ? '@' + profile.username : 'Link X';
      el.title = profile ? 'Unlink X from your scores' : 'Show your X handle and photo on the leaderboard';
      if (profile && avatar.test(profile.avatar)) {
        const img = document.createElement('img');
        img.alt = ''; img.width = img.height = 21; img.referrerPolicy = 'no-referrer';
        img.onerror = () => { img.hidden = true; };
        img.src = profile.avatar;
        el.prepend(img);
      }
    }
  }
  const call = path => api.request('/x/' + path, { credential: api.credential() });
  async function lookup(path, userAction) {
    busy = true;
    render();
    try {
      const response = await call(path);
      profile = /^[A-Za-z0-9_]{1,15}$/.test(response.username || '') ? response : null;
      loaded = true;
      api.updated(response);
      if (userAction) note(profile ? 'X linked to your public scores.' :
        path === 'unlink' ? 'X removed. Your scores are unchanged.' : 'X was not linked.');
    } catch {
      loaded = false;
      note('Could not check your X profile. Try again later.');
    } finally {
      busy = false;
      render();
    }
  }
  async function connect() {
    if (!api || !enabled || busy) return;
    if (profile) {
      if (window.confirm('Remove @' + profile.username + ' and your photo from all leaderboard entries on this runner?')) await lookup('unlink', true);
      return;
    }
    if (!sharing || !window.confirm('Show your X handle and avatar on your existing and future public scores? You can unlink later. Dead Chain cannot post for you.')) return;
    const popup = window.open('about:blank', '_blank', 'popup,width=560,height=720');
    if (!popup) { note('Allow pop-ups to link X.'); return; }
    busy = true;
    render();
    note('Finish connecting in X.');
    let interval, stopped = false;
    function finish() {
      if (stopped) return;
      stopped = true;
      clearInterval(interval);
      window.removeEventListener('message', receive);
      window.removeEventListener('focus', focus);
      lookup('profile', true);
    }
    function receive(e) {
      if (e.source === popup && e.origin === new URL(api.url).origin && e.data?.type === 'dead-chain-x') finish();
    }
    function focus() {
      if (popup.closed) finish();
    }
    try {
      const target = new URL((await call('start')).url);
      if (target.origin !== 'https://x.com' || target.pathname !== '/i/oauth2/authorize' || popup.closed) throw Error();
      const until = Date.now() + 600000;
      popup.location.replace(target.href);
      window.addEventListener('message', receive);
      window.addEventListener('focus', focus);
      interval = setInterval(() => {
        if (Date.now() >= until || (popup.closed && document.hasFocus())) finish();
      }, 1000);
    } catch {
      popup.close();
      busy = false;
      note('Could not start X sign-in. Try again later.');
      render();
    }
  }
  return {
    bind(service) { api = service; for (const link of links) link.onclick = connect; },
    get profile() { return profile; },
    sharing(value) { if (sharing !== value) { sharing = value; render(); } },
    features(on) {
      if (enabled !== on) { enabled = on; render(); }
      if (enabled && !loaded && !busy && api.hasCredential()) lookup('profile', false);
    },
    presentResult(won, score, details) { result = { ...details, won, score }; draw(); },
    dismissResult() { result = place = chosen = choices = null; note(); },
    place(board, mine) { place = mine && { board, rank: mine.rank, value: mine.value }; draw(); },
    board,
  };
}
