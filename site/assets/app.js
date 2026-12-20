import { initQuoteActions } from './features/quote-card.js';
import { startRouter } from './core/router.js';
import { initNotice } from './features/notice.js';
import { initAmbient } from './features/ambient.js';
import { initMusic } from './features/music.js';
import { initSearch } from './features/search-dialog.js';
import { initBackToTop, initDrawer } from './features/navigation.js';
import { initOffline } from './features/offline.js';

initQuoteActions();
startRouter();
initNotice();
initAmbient();
initMusic();
initSearch();
initBackToTop();
initDrawer();
initOffline();
