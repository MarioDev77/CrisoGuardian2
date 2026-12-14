import React from 'react';import { createRoot } from 'react-dom/client';import App from './app/App';import GamepadLayer from './components/GamepadLayer';import './styles/global.css';import { setupAutoUpdate } from './app/swUpdate';
setupAutoUpdate();
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/><GamepadLayer/></React.StrictMode>);
