import { AppProvider, useApp } from './context/AppContext';
import { Header, FooterBar, GlobalOverlays } from './components/Chrome';
import { GlobalFormatWheel } from './components/FormatWheel';
import { Home } from './pages/Home';
import { Convert } from './pages/Convert';
import { Formats } from './pages/Formats';
import { Integrations } from './pages/Integrations';
import { Privacy } from './pages/Privacy';
import { Settings } from './pages/Settings';
import { Guide } from './pages/Guide';
import { ExternalDragOverlay } from './components/ExternalDragOverlay';

function PageSwitch() {
  const { route } = useApp();
  switch (route.page) {
    case 'home':
      return <Home />;
    case 'convert':
      return <Convert />;
    case 'formats':
      return <Formats />;
    case 'integrations':
      return <Integrations />;
    case 'privacy':
      return <Privacy />;
    case 'guide':
      return <Guide />;
    case 'settings':
      return <Settings />;
    default:
      return <Home />;
  }
}

function Shell() {
  return (
    <div className="paper-grain min-h-screen bg-paper text-ink flex flex-col">
      <Header />
      <main className="flex-1">
        <PageSwitch />
      </main>
      <FooterBar />
      <GlobalOverlays />
      <GlobalFormatWheel />
    </div>
  );
}

export function App() {
  const isDragOverlay = new URLSearchParams(window.location.search).has('drag-overlay');

  if (isDragOverlay) {
    return (
      <AppProvider>
        <ExternalDragOverlay />
      </AppProvider>
    );
  }

  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

export default App;
