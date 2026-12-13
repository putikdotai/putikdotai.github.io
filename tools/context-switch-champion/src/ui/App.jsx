import React, { useEffect, useState } from 'react';
import Backdrop from './Backdrop.jsx';
import Home, { Brief, Settings } from './Home.jsx';
import Play from './Play.jsx';
import Results from './Results.jsx';
import Profile from './Profile.jsx';
import Science from './Science.jsx';
import GymView, { GymPick } from './GymView.jsx';
import { load, save, addResult, today } from '../engine/storage.js';
import { CONFIG_VERSION } from '../engine/config.js';
import { setSound, unlock } from './audio.js';
import { env, toTop } from '../env.js';
import './home.css';

const seedFor = (mode) => mode === 'daily' ? `daily-${today()}-${CONFIG_VERSION}` : mode === 'bench' ? `benchmark-1-${CONFIG_VERSION}` : `${mode}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

export default function App() {
  const [data, setData] = useState(load);
  const [view, setView] = useState({ name: 'home' });
  const [energy, setEnergy] = useState(0);
  const settings = data.settings;
  const calm = settings.calm;
  useEffect(() => { setSound(settings.sound); }, [settings.sound]);
  const first = React.useRef(true);
  useEffect(() => { if (first.current) first.current = false; else toTop(); if (view.name !== 'play') setEnergy(0); }, [view.name, view.key]);
  const setSettings = (s) => { const d = { ...data, settings: s }; setData(d); save(d); };
  const go = (name, arg) => {
    unlock();
    if (name === 'brief') return setView({ name: 'brief', mode: arg });
    if (name === 'gym') return setView(arg ? { name: 'gymplay', module: arg, key: Date.now() } : { name: 'gym' });
    setView({ name });
  };
  const start = (mode) => { unlock(); setView({ name: 'play', mode, seed: seedFor(mode), key: Date.now() }); };
  const finish = (r) => { const d = { ...data, best: { ...data.best }, daily: { ...data.daily }, history: data.history.slice() }; const best = addResult(d, r); setData(d); setView({ name: 'results', r, best, key: Date.now() }); };
  let el;
  switch (view.name) {
    case 'brief': el = <Brief mode={view.mode} onStart={() => start(view.mode)} onBack={() => go('home')} />; break;
    case 'play': el = <Play key={view.key} mode={view.mode} seed={view.seed} settings={settings} onEnd={finish} onQuit={() => go('home')} setEnergy={setEnergy} />; break;
    case 'results': el = <Results key={view.key} r={view.r} best={view.best} onReplay={() => start(view.r.mode)} onHome={() => go('home')} onGym={(m) => go('gym', m)} />; break;
    case 'profile': el = <Profile data={data} onBack={() => go('home')} onBench={() => go('brief', 'bench')} onGym={(m) => go('gym', m)} />; break;
    case 'science': el = <Science onBack={() => go('home')} />; break;
    case 'settings': el = <Settings settings={settings} setSettings={setSettings} onBack={() => go('home')} onReset={() => { const d = { ...load(), best: {}, daily: {}, history: [], played: 0, settings }; save(d); setData(d); }} />; break;
    case 'gym': el = <GymPick onPick={(m) => go('gym', m)} onBack={() => go('home')} />; break;
    case 'gymplay': el = <GymView key={view.key} module={view.module} settings={settings} onBack={() => go('gym')} onHome={() => go('home')} />; break;
    default: el = <Home data={data} go={go} setSettings={setSettings} />;
  }
  return (<div className={'csc ' + (env.embedded ? 'embedded' : 'standalone') + (calm ? ' calm' : '')}><Backdrop energy={energy} calm={calm} />{el}</div>);
}
