/**
 * @file src/views/components/admin/admin-free-games-tab.view.jsx
 * @description Admin Free Games management tab supporting Add, Edit, Delete, tier assignment, and copy-pasted Game Cover Image URLs.
 * @layer View
 * @usedBy AdminPage.
 */

import { Edit2, ImagePlus, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useToastController } from '../../../controllers/toast.controller.js';
import {
  createAdminFreeGame,
  deleteAdminFreeGame,
  formatUploadOptimizationSummary,
  updateAdminFreeGame,
  uploadAdminImages,
} from '../../../services/admin.service.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { GameCoverArt } from '../promo/game-cover-art.view.jsx';

const EMPTY_GAME_FORM = {
  id: '',
  title: '',
  platform: 'Steam PC Key',
  genre: 'Action RPG',
  tier: '1',
  regularPrice: '550',
  coverImage: '',
  accentColor: '#7C5CFF',
  description: '',
};

/**
 * Renders Admin CRUD UI for Free Digital Games with pasted cover image URL previews.
 * @param {{ games: Array<object>, onRefresh: () => Promise<void> }} props - Props.
 * @returns {JSX.Element} Free Games tab UI.
 */
export function AdminFreeGamesTab({ games = [], onRefresh }) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_GAME_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverOptSummary, setCoverOptSummary] = useState('');
  const showToast = useToastController((s) => s.showToast);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return games.filter((g) => {
      if (tierFilter !== 'all' && Number(g.tier) !== Number(tierFilter)) return false;
      if (!q) return true;
      return (
        g.title?.toLowerCase().includes(q) ||
        g.platform?.toLowerCase().includes(q) ||
        g.genre?.toLowerCase().includes(q)
      );
    });
  }, [games, search, tierFilter]);

  const openCreate = () => {
    setForm(EMPTY_GAME_FORM);
    setCoverOptSummary('');
    setFormOpen(true);
  };

  const openEdit = (game) => {
    setForm({
      id: game.id,
      title: game.title || '',
      platform: game.platform || 'Steam PC Key',
      genre: game.genre || '',
      tier: String(game.tier || 1),
      regularPrice: String(game.regularPrice ?? 500),
      coverImage: game.coverImage || '',
      accentColor: game.accentColor || '#7C5CFF',
      description: game.description || '',
    });
    setCoverOptSummary('');
    setFormOpen(true);
  };

  const handleUploadCover = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    try {
      const data = await uploadAdminImages([file], { type: 'game' });
      const url = data?.urls?.[0];
      const optSummary = formatUploadOptimizationSummary(data?.optimization);
      if (url) {
        setForm((prev) => ({ ...prev, coverImage: url }));
        setCoverOptSummary(optSummary);
        showToast({
          message: optSummary
            ? `Uploaded game cover (${optSummary}).`
            : 'Uploaded game cover image cleanly.',
          type: 'success',
        });
      }
    } catch (err) {
      showToast({ message: err.message || 'Cover upload failed.', type: 'error' });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const parsedPrice = Number(form.regularPrice);
    if (form.title.trim().length < 2 || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      showToast({ message: 'Valid game title and NPR value are required.', type: 'error' });
      return;
    }

    const payload = {
      title: form.title.trim(),
      platform: form.platform.trim(),
      genre: form.genre.trim(),
      tier: Number(form.tier),
      regularPrice: parsedPrice,
      coverImage: form.coverImage.trim(),
      accentColor: form.accentColor.trim() || '#7C5CFF',
      description: form.description.trim(),
    };

    setSaving(true);
    try {
      if (form.id) {
        await updateAdminFreeGame(form.id, payload);
        showToast({ message: `Updated free game "${payload.title}"`, type: 'success' });
      } else {
        await createAdminFreeGame(payload);
        showToast({ message: `Added free game "${payload.title}"`, type: 'success' });
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not save free game.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (game) => {
    try {
      await deleteAdminFreeGame(game.id);
      showToast({ message: `Deleted "${game.title}"`, type: 'info' });
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not delete free game.', type: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:max-w-xs">
            <Icon
              icon={Search}
              size="dense"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search free games..."
              aria-label="Search admin free games"
              className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
            />
          </div>

          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            aria-label="Filter free games by tier"
            className="min-h-[42px] rounded-control border border-border bg-surface-2 px-3 text-xs font-medium text-text"
          >
            <option value="all">All Tiers ({games.length})</option>
            <option value="1">Tier 1 (NPR 2,500+ · ≤600)</option>
            <option value="2">Tier 2 (NPR 5,000+ · ≤2,000)</option>
            <option value="3">Tier 3 (NPR 10,000+ · ≤3,500)</option>
          </select>
        </div>

        <div data-admin-tour="admin-games-add">
          <Button onClick={openCreate}>
            <Icon icon={Plus} size="dense" />
            Add Free Game
          </Button>
        </div>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="dt-card space-y-4 border-primary/50 bg-surface-2/40 p-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-heading text-lg font-bold text-text">
              {form.id ? `Edit Free Game: ${form.title}` : 'Add New Free Digital Game'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close free game form"
              className="rounded-control p-1 text-text-muted hover:bg-surface hover:text-text"
            >
              <Icon icon={X} size="dense" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="admin-game-title" className="text-xs font-medium text-text-muted">
                Game Title *
              </label>
              <input
                id="admin-game-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g., Sekiro: Shadows Die Twice"
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-game-platform" className="text-xs font-medium text-text-muted">
                Platform *
              </label>
              <input
                id="admin-game-platform"
                type="text"
                required
                value={form.platform}
                onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
                placeholder="Steam PC Key / Epic Games"
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-game-genre" className="text-xs font-medium text-text-muted">
                Genre
              </label>
              <input
                id="admin-game-genre"
                type="text"
                value={form.genre}
                onChange={(e) => setForm((f) => ({ ...f, genre: e.target.value }))}
                placeholder="Action RPG"
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-game-tier" className="text-xs font-medium text-text-muted">
                Unlock Tier *
              </label>
              <select
                id="admin-game-tier"
                value={form.tier}
                onChange={(e) => setForm((f) => ({ ...f, tier: e.target.value }))}
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
              >
                <option value="1">Tier 1 (Spend 2,500+ · Up to Rs. 600)</option>
                <option value="2">Tier 2 (Spend 5,000+ · Up to Rs. 2,000)</option>
                <option value="3">Tier 3 (Spend 10,000+ · Up to Rs. 3,500)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-game-price" className="text-xs font-medium text-text-muted">
                Retail Value (NPR) *
              </label>
              <input
                id="admin-game-price"
                type="number"
                min="0"
                required
                value={form.regularPrice}
                onChange={(e) => setForm((f) => ({ ...f, regularPrice: e.target.value }))}
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 font-mono text-sm text-text"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="admin-game-cover" className="text-xs font-medium text-text-muted">
                  Game Cover Image URL (Paste URL or Upload)
                </label>
                <label
                  htmlFor="admin-game-upload"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary-text hover:bg-primary/20"
                >
                  <Icon icon={Upload} size={12} />
                  {uploadingCover ? 'Uploading...' : 'Upload Cover'}
                  <input
                    id="admin-game-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    disabled={uploadingCover}
                    onChange={handleUploadCover}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Icon icon={ImagePlus} size="dense" className="shrink-0 text-signal-text" />
                <input
                  id="admin-game-cover"
                  type="text"
                  value={form.coverImage}
                  onChange={(e) => setForm((f) => ({ ...f, coverImage: e.target.value }))}
                  placeholder="https://... or upload cover file"
                  className="min-h-[42px] flex-1 rounded-control border border-border bg-surface px-3 text-sm text-text"
                />
              </div>
              <p className="text-[11px] text-text-muted">
                Covers and pasted URLs are auto-optimized to fast WebP (max 1000px) on upload/save.
                {coverOptSummary && (
                  <span className="ml-1.5 font-mono font-semibold text-success-text">
                    {coverOptSummary}
                  </span>
                )}
              </p>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="admin-game-desc" className="text-xs font-medium text-text-muted">
                Description
              </label>
              <textarea
                id="admin-game-desc"
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-text"
              />
            </div>

            <div className="flex items-center gap-3">
              <GameCoverArt
                game={{
                  title: form.title || 'Preview',
                  genre: form.genre,
                  coverImage: form.coverImage,
                  accentColor: form.accentColor,
                }}
                className="h-20 w-28 rounded-xl border border-border"
              />
              <span className="text-xs text-text-muted">Live cover preview</span>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={saving}>
              {form.id ? 'Save Free Game' : 'Add Free Game'}
            </Button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredGames.map((game) => (
          <article
            key={game.id}
            data-scroll-card
            data-spotlight
            className="dt-card dt-card-interactive dt-spotlight-surface flex flex-col justify-between overflow-hidden"
          >
            <div className="relative aspect-[16/9] border-b border-border">
              <GameCoverArt game={game} className="h-full w-full" />
              <div className="absolute right-2.5 top-2.5">
                <Badge tone={game.tier === 3 ? 'accent' : game.tier === 2 ? 'primary' : 'signal'}>
                  Tier {game.tier} · {formatPrice(game.regularPrice)}
                </Badge>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between gap-3 p-4">
              <div>
                <h4 className="font-heading text-base font-bold text-text">{game.title}</h4>
                <p className="text-xs text-text-muted">
                  {game.platform} · {game.genre}
                </p>
              </div>
              <div className="flex justify-end gap-2 border-t border-border/70 pt-3">
                <Button variant="secondary" size="sm" onClick={() => openEdit(game)}>
                  <Icon icon={Edit2} size={14} />
                  Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => handleDelete(game)}>
                  <Icon icon={Trash2} size={14} />
                  Delete
                </Button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
