import { isOverlayRoute } from './lib/bridge';
import { Console } from './pages/Console';
import { Overlay } from './pages/Overlay';

export default function App() {
  return isOverlayRoute() ? <Overlay /> : <Console />;
}
