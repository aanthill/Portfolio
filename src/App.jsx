import PaperBackground from './components/PaperBackground';
import ThemeToggle from './components/ThemeToggle';

export default function App() {
  return (
    <>
      <PaperBackground />
      <ThemeToggle className="fixed right-4 top-4 z-50" />
      <main className="min-h-screen" />
    </>
  );
}
