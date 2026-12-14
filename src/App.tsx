import { useRoute, go } from './router';
import { Home } from './screens/Home';
import { SessionForm } from './screens/SessionForm';
import { StrainDetail, StrainList } from './screens/Strains';
import { StrainForm } from './screens/StrainForm';
import { History } from './screens/History';
import { Compare } from './screens/Compare';
import { BlindDetail, BlindList, BlindNew } from './screens/Blind';
import { Data, More } from './screens/Data';

const TABS = [
  { path: '', label: 'Log', icon: '＋', match: ['', 'session'] },
  { path: 'strains', label: 'Strains', icon: '❀', match: ['strains', 'strain'] },
  { path: 'history', label: 'History', icon: '☰', match: ['history'] },
  { path: 'compare', label: 'Compare', icon: '▥', match: ['compare'] },
  { path: 'more', label: 'More', icon: '…', match: ['more', 'blind', 'data'] },
];

function Screen({ r }: { r: string[] }) {
  const [a, b, c] = r;
  switch (a) {
    case undefined:
      return <Home />;
    case 'session':
      return b ? <SessionForm key={b} id={b} /> : <Home />;
    case 'strains':
      return <StrainList />;
    case 'strain':
      if (b && c === 'edit') return <StrainForm key={b} id={b} />;
      return b ? <StrainDetail id={b} /> : <StrainList />;
    case 'history':
      return <History />;
    case 'compare':
      return <Compare />;
    case 'more':
      return <More />;
    case 'blind':
      if (b === 'new') return <BlindNew />;
      return b ? <BlindDetail key={b} id={b} /> : <BlindList />;
    case 'data':
      return <Data />;
    default:
      return <Home />;
  }
}

export function App() {
  const r = useRoute();
  const top = r[0] ?? '';
  // Forms have their own sticky footer; hide the tab bar there.
  const inForm = (top === 'session' && r[1]) || (top === 'strain' && r[2] === 'edit') || (top === 'blind' && r[1] === 'new');
  return (
    <>
      <main>
        <Screen r={r} />
      </main>
      {!inForm && (
        <nav className="tabbar">
          {TABS.map((t) => (
            <button key={t.label} className={t.match.includes(top) ? 'on' : ''} onClick={() => go(t.path)}>
              <span className="tab-icon">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
