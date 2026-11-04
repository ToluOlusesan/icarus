import { createRoot } from 'react-dom/client';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource/belleza';
import './styles.css';
import './shelves.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);
