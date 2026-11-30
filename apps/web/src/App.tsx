import { Home } from './screens/Home';
import { ThemeProvider } from './theme/ThemeProvider';

export function App() {
  return (
    <ThemeProvider>
      <Home />
    </ThemeProvider>
  );
}
