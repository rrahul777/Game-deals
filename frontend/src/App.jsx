/**
 * @file src/App.jsx
 * @description Root React application wrapping BrowserRouter, AppRoutes, theme sync, and backend catalog/session hydration.
 * @layer View
 * @usedBy src/main.jsx.
 */

import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { useAuthController } from './controllers/auth.controller.js';
import { useCartController } from './controllers/cart.controller.js';
import './controllers/theme.controller.js';
import { AppRoutes } from './routes/app-routes.config.jsx';
import { syncFreeGamesFromBackend } from './services/free-games.service.js';
import { syncCatalogFromBackend } from './services/product.service.js';

/**
 * Root storefront application component.
 * @returns {JSX.Element} Router-wrapped storefront app.
 */
export function App() {
  const refreshSession = useAuthController((s) => s.refreshSession);

  useEffect(() => {
    refreshSession().then((authedUser) => {
      if (authedUser && authedUser.role !== 'admin') {
        useCartController.getState().syncWithAuthUser(authedUser, authedUser);
      }
    });
    syncCatalogFromBackend().catch(() => {});
    syncFreeGamesFromBackend().catch(() => {});
  }, [refreshSession]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
