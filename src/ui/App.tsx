import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import * as db from '../db';
import { buildSamples } from '../samples';
import { addSamples, load } from '../store';
import * as Icon from './icons';
import { Overlays } from './overlay';
import { useRoute } from './router';
import { WardrobePage } from './Wardrobe';
import { OutfitsPage } from './Outfits';
import { Editor } from './Editor';
import { ShufflePage } from './Shuffle';
import { BuyList, BuyCheck } from './Buy';
import { BackupPage } from './Backup';

const TABS = [
  { id: 'wardrobe', label: 'Wardrobe', icon: Icon.Wardrobe },
  { id: 'outfits', label: 'Outfits', icon: Icon.Outfits },
  { id: 'shuffle', label: 'Shuffle', icon: Icon.Shuffle },
  { id: 'buy', label: 'Buy check', icon: Icon.Tag },
  { id: 'backup', label: 'Backup', icon: Icon.Backup },
];

let starting: Promise<void> | null = null;
const start = () => (starting ??= (async () => {
  await load();
  if (!(await db.getMeta('seeded'))) {
    const { items, images } = await buildSamples();
    await addSamples(items, images);
    await db.setMeta('seeded', true);
  }
})());

function UpdateNotice() {
  const { needRefresh: [ready, setReady], updateServiceWorker } = useRegisterSW();
  if (!ready) return null;
  return (
    <div className="update" role="status">
      <span>A new version is ready.</span>
      <button onClick={() => void updateServiceWorker(true)}>Reload</button>
      <button onClick={() => setReady(false)}>Later</button>
    </div>
  );
}

export function App() {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [page, id] = useRoute();
  useEffect(() => { start().then(() => setState('ready'), (e) => { console.error(e); starting = null; setState('failed'); }); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [page, id]);

  if (state === 'loading') return <div className="splash" aria-busy="true" />;
  if (state === 'failed') {
    return (
      <div className="splash">
        <div className="empty">
          <h2>Your wardrobe can’t be opened</h2>
          <p>The browser is blocking storage on this device. Turn off private browsing, or free up some space, then try again.</p>
          <button className="btn primary" onClick={() => location.reload()}>Try again</button>
        </div>
      </div>
    );
  }

  const focus = page === 'outfit' || (page === 'buy' && !!id);
  return (
    <div className={`app ${focus ? 'focus' : ''}`}>
      <nav className="tabs" aria-label="Main">
        <span className="brand">Flatlay</span>
        {TABS.map((t) => {
          const on = page === t.id || (page === 'outfit' && t.id === 'outfits');
          return <a key={t.id} href={`#/${t.id}`} aria-current={on ? 'page' : undefined}><t.icon /><span>{t.label}</span></a>;
        })}
      </nav>
      <main>
        {page === 'outfits' ? <OutfitsPage />
          : page === 'outfit' && id ? <Editor key={id} id={id} />
          : page === 'shuffle' ? <ShufflePage />
          : page === 'buy' && id ? <BuyCheck key={id} id={id} />
          : page === 'buy' ? <BuyList />
          : page === 'backup' ? <BackupPage />
          : <WardrobePage />}
      </main>
      <UpdateNotice />
      <Overlays />
    </div>
  );
}
