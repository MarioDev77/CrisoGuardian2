import React from 'react';import { createRoot } from 'react-dom/client';import App from './app/App';import GamepadLayer from './components/GamepadLayer';import './styles/global.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/><GamepadLayer/></React.StrictMode>);
