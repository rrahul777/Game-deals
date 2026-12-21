/**
 * @file src/views/pages/play-game.page.test.jsx
 * @description Integration UI and unit tests for `/play` PlayGamePage, game key verification, owner-send gating, mode mapping, and playable HTML5 Canvas mounting.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { STORAGE_KEYS } from '../../constants/app-config.constant.js';
import { useAuthController } from '../../controllers/auth.controller.js';
import { resolveArcadeConfigForGame } from '../../models/arcade-game.model.js';
import {
  readUnlockedArcadeGames,
  saveArcadeBestScore,
} from '../../services/game-key.service.js';
import { PlayGamePage } from './play-game.page.jsx';

describe('Play Portal (/play) Key Unlocking & In-Browser Arcade Engine', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useAuthController.getState().signOut();
  });

  it('maps all free game types and custom admin titles into the 4 playable arcade modes', () => {
    expect(resolveArcadeConfigForGame({ gameId: 'game-hollow-knight' }).modeId).toBe('blade-arena');
    expect(resolveArcadeConfigForGame({ gameId: 'game-forza-horizon-5' }).modeId).toBe(
      'turbo-pursuit'
    );
    expect(resolveArcadeConfigForGame({ gameId: 'game-stardew-valley' }).modeId).toBe(
      'crystal-quest'
    );
    expect(resolveArcadeConfigForGame({ gameId: 'game-ea-sports-fc-26' }).modeId).toBe(
      'reflex-striker'
    );

    // Custom admin-added games classify cleanly via title/genre fallback
    expect(
      resolveArcadeConfigForGame({
        gameId: 'custom-drift-king',
        title: 'Street Car Racing',
        genre: 'Arcade Racing',
      }).modeId
    ).toBe('turbo-pursuit');
    expect(
      resolveArcadeConfigForGame({
        gameId: 'custom-cozy-isle',
        title: 'Mystery Platformer',
        genre: 'Puzzle Platformer',
      }).modeId
    ).toBe('crystal-quest');
  });

  it('blocks pending keys until owner sends them, then unlocks /play canvas and persists best scores', async () => {
    const ordersSeed = [
      {
        orderNumber: 'GD-2026-3101',
        gameKeys: [
          {
            gameId: 'game-hollow-knight',
            title: 'Hollow Knight',
            platform: 'Steam PC Key',
            genre: 'Metroidvania',
            accentColor: '#6366F1',
            regularPrice: 550,
            keyCode: 'GD-HOLL-AA11BB',
            status: 'pending',
            playCount: 0,
          },
          {
            gameId: 'game-forza-horizon-5',
            title: 'Forza Horizon 5',
            platform: 'Steam PC Key',
            genre: 'Open-World Racing',
            accentColor: '#EF4444',
            regularPrice: 2450,
            keyCode: 'GD-FORZ-CC22DD',
            status: 'sent',
            playCount: 0,
          },
        ],
      },
    ];
    window.localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(ordersSeed));

    render(
      <MemoryRouter initialEntries={['/play']}>
        <Routes>
          <Route path="/play" element={<PlayGamePage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Enter Your Game Key/i })).toBeInTheDocument();

    // 1. Pending key cannot be unlocked yet
    const input = screen.getByLabelText(/Game Activation Key/i);
    fireEvent.change(input, { target: { value: 'gd-holl-aa11bb' } });
    fireEvent.click(screen.getByRole('button', { name: /Unlock & Play Game/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/store owner has not sent or activated it yet/i)
      ).toBeInTheDocument();
    });
    expect(screen.queryByTestId('arcade-game-canvas')).not.toBeInTheDocument();

    // 2. Owner-sent key unlocks Forza Horizon 5 & launches interactive canvas
    fireEvent.change(input, { target: { value: 'GD-FORZ-CC22DD' } });
    fireEvent.click(screen.getByRole('button', { name: /Unlock & Play Game/i }));

    await waitFor(() => {
      expect(screen.getByTestId('arcade-game-canvas')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /Ready to Play Forza Horizon 5/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start Game/i })).toBeInTheDocument();

    // Clicking Start Game starts live play overlay -> Hide ready overlay
    fireEvent.click(screen.getByRole('button', { name: /Start Game/i }));
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Ready to Play Forza Horizon 5/i })
      ).not.toBeInTheDocument();
    });

    // High score persistence updates cleanly
    const updated = saveArcadeBestScore('game-forza-horizon-5', 420, 'guest');
    expect(updated[0].bestScore).toBe(420);
    expect(readUnlockedArcadeGames('guest')[0].bestScore).toBe(420);
  });

  it('auto-unlocks via ?key= query link from owner email and switches between unlocked games', async () => {
    const ordersSeed = [
      {
        orderNumber: 'GD-2026-3102',
        gameKeys: [
          {
            gameId: 'game-hollow-knight',
            title: 'Hollow Knight',
            platform: 'Steam PC Key',
            genre: 'Metroidvania',
            accentColor: '#6366F1',
            regularPrice: 550,
            keyCode: 'GD-HOLL-777AAA',
            status: 'sent',
            playCount: 0,
          },
          {
            gameId: 'game-ea-sports-fc-26',
            title: 'EA Sports FC 26',
            platform: 'EA App / Steam Key',
            genre: 'Sports Simulation',
            accentColor: '#16A34A',
            regularPrice: 3200,
            keyCode: 'GD-EASP-888BBB',
            status: 'sent',
            playCount: 0,
          },
        ],
      },
    ];
    window.localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(ordersSeed));

    render(
      <MemoryRouter initialEntries={['/play?key=GD-HOLL-777AAA']}>
        <Routes>
          <Route path="/play" element={<PlayGamePage />} />
        </Routes>
      </MemoryRouter>
    );

    // Auto-unlocked via URL query param
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Ready to Play Hollow Knight/i })).toBeInTheDocument();
    });

    // Unlock second game and verify library switcher changes active canvas
    const input = screen.getByLabelText(/Game Activation Key/i);
    fireEvent.change(input, { target: { value: 'GD-EASP-888BBB' } });
    fireEvent.click(screen.getByRole('button', { name: /Unlock & Play Game/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Ready to Play EA Sports FC 26/i })
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Your Unlocked Games \(2\)/i)).toBeInTheDocument();

    // Click Hollow Knight card inside library switcher to return to Action Arena mode
    fireEvent.click(screen.getByText('GD-HOLL-777AAA').closest('button'));
    expect(screen.getByRole('heading', { name: /Ready to Play Hollow Knight/i })).toBeInTheDocument();
  });
});
