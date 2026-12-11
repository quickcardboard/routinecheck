import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/dm-sans';
import './styles.css';
import { Capacitor } from '@capacitor/core';
import { App } from './App';

// The label reader runs several times faster on several CPU threads, which
// needs cross-origin isolation. GitHub Pages can't send the headers for it,
// so a tiny service worker adds them. The first visit reloads once, as soon
// as the worker takes over; browsers that still don't isolate stay on one thread.
// Not in the Android app, which reads labels with the phone's own reader.
if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator && window.isSecureContext && !window.crossOriginIsolated) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('./coi-sw.js')
    .then(() => {
      if (hadController) return; // already served by it: this browser doesn't isolate
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    })
    .catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
