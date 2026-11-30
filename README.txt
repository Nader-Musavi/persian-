Persian Course PWA — first working prototype

Deployment:
1. Upload the contents of this folder to a Netlify site (not the parent folder itself).
2. The site must be served over HTTPS for PWA installation and Service Worker features.
3. Open the Netlify URL in Chrome/Edge on a phone and use the browser's Install/Add to Home Screen option.

Current prototype:
- Russian interface
- Lesson 1 sections and 24 audio-linked flashcards
- Audio plays first; card back is shown when audio finishes
- Local progress storage in IndexedDB
- Basic daily review scheduling
- Progress page
- Backup export/import (JSON; native share sheet when supported)
- About and usage guide pages
- Service Worker caching and separate content manifest

Important:
- Progress is stored on the learner's device. Clearing site data or changing device can remove it; export backups regularly.
- This is a first prototype. Please test it on a real phone and confirm all audio/card mappings before sharing with students.
- App version and lesson-content version are separate. Adding lesson content should not require changing APP_VERSION.
