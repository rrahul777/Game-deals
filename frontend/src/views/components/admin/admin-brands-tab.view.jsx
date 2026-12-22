/**
 * @file src/views/components/admin/admin-brands-tab.view.jsx
 * @description Admin Brands management tab supporting Add, Edit, Delete, and pasted Brand Logo Image URLs.
 * @layer View
 * @usedBy AdminPage.
 */

import { Edit2, FolderPlus, Plus, Search, Tag, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useToastController } from '../../../controllers/toast.controller.js';
import {
  createAdminBrand,
  deleteAdminBrand,
  formatUploadOptimizationSummary,
  updateAdminBrand,
  uploadAdminImages,
} from '../../../services/admin.service.js';
import { resolveMediaUrl } from '../../../services/api.service.js';
import { slugify } from '../../../utils/slugify.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const EMPTY_BRAND_FORM = {
  id: '',
  name: '',
  slug: '',
  origin: 'Esports Peripherals',
  tagline: '',
  logoUrl: '',
  featured: true,
};

/**
 * Renders the Brands CRUD panel for Admin.
 * @param {{ brands: Array<object>, products: Array<object>, onRefresh: () => Promise<void> }} props - Props.
 * @returns {JSX.Element} Brands tab UI.
 */
export function AdminBrandsTab({ brands = [], products = [], onRefresh }) {
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_BRAND_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoOptSummary, setLogoOptSummary] = useState('');
  const showToast = useToastController((s) => s.showToast);

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter(
      (b) =>
        b.name?.toLowerCase().includes(q) ||
        b.origin?.toLowerCase().includes(q) ||
        b.slug?.toLowerCase().includes(q)
    );
  }, [brands, search]);

  const openCreate = () => {
    setForm(EMPTY_BRAND_FORM);
    setLogoOptSummary('');
    setFormOpen(true);
  };

  const openEdit = (brand) => {
    setForm({
      id: brand.id,
      name: brand.name || '',
      slug: brand.slug || '',
      origin: brand.origin || '',
      tagline: brand.tagline || '',
      logoUrl: brand.logoUrl || '',
      featured: Boolean(brand.featured),
    });
    setLogoOptSummary('');
    setFormOpen(true);
  };

  const handleUploadLogo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const brandSlug = slugify(form.slug || form.name);
    if (!brandSlug) {
      showToast({
        message: 'Please enter a Brand Name first so its folder can be created.',
        type: 'error',
      });
      return;
    }
    setUploadingLogo(true);
    try {
      const data = await uploadAdminImages([file], { type: 'brand', brandSlug });
      const url = data?.urls?.[0];
      const optSummary = formatUploadOptimizationSummary(data?.optimization);
      if (url) {
        setForm((prev) => ({ ...prev, logoUrl: url }));
        setLogoOptSummary(optSummary);
        showToast({
          message: optSummary
            ? `Uploaded brand logo (${optSummary}).`
            : 'Uploaded brand logo into brand folder cleanly.',
          type: 'success',
        });
      }
    } catch (err) {
      showToast({ message: err.message || 'Brand logo upload failed.', type: 'error' });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) {
      showToast({ message: 'Brand name must be at least 2 characters.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        origin: form.origin.trim(),
        tagline: form.tagline.trim(),
        logoUrl: form.logoUrl.trim(),
        featured: form.featured,
      };
      if (form.id) {
        await updateAdminBrand(form.id, payload);
        showToast({ message: `Updated brand "${payload.name}"`, type: 'success' });
      } else {
        await createAdminBrand(payload);
        showToast({ message: `Added new brand "${payload.name}"`, type: 'success' });
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not save brand.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (brand) => {
    try {
      await deleteAdminBrand(brand.id);
      showToast({ message: `Deleted brand "${brand.name}"`, type: 'info' });
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not delete brand.', type: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Icon
            icon={Search}
            size="dense"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brands..."
            aria-label="Search admin brands"
            className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
          />
        </div>

        <div data-admin-tour="admin-brands-add">
          <Button onClick={openCreate}>
            <Icon icon={Plus} size="dense" />
            Add New Brand
          </Button>
        </div>
      </div>

      {/* Add / Edit Brand Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="dt-card space-y-4 border-primary/45 bg-surface-2/40 p-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-heading text-lg font-bold text-text">
              {form.id ? `Edit Brand: ${form.name}` : 'Add New Brand'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close brand form"
              className="rounded-control p-1 text-text-muted hover:bg-surface hover:text-text"
            >
              <Icon icon={X} size="dense" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="admin-brand-name" className="text-xs font-medium text-text-muted">
                Brand Name *
              </label>
              <input
                id="admin-brand-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g., Wooting, Keychron, Logitech"
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-brand-slug" className="text-xs font-medium text-text-muted">
                Brand Folder Slug (auto-generated if blank)
              </label>
              <input
                id="admin-brand-slug"
                type="text"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="e.g., wooting"
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 font-mono text-sm text-text"
              />
              {slugify(form.slug || form.name) && (
                <p className="inline-flex items-center gap-1 font-mono text-[11px] text-signal-text">
                  <Icon icon={FolderPlus} size={12} />
                  frontend/public/images/products/{slugify(form.slug || form.name)}/
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-brand-origin" className="text-xs font-medium text-text-muted">
                Category / Origin Label
              </label>
              <input
                id="admin-brand-origin"
                type="text"
                value={form.origin}
                onChange={(e) => setForm((f) => ({ ...f, origin: e.target.value }))}
                placeholder="e.g., Competitive Keyboards"
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="admin-brand-logo" className="text-xs font-medium text-text-muted">
                  Brand Logo Image URL (Paste URL or Upload)
                </label>
                <label
                  htmlFor="admin-brand-upload"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary-text hover:bg-primary/20"
                >
                  <Icon icon={Upload} size={12} />
                  {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                  <input
                    id="admin-brand-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    disabled={uploadingLogo}
                    onChange={handleUploadLogo}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="admin-brand-logo"
                  type="text"
                  value={form.logoUrl}
                  onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                  placeholder="https://example.com/brand-logo.png or upload"
                  className="min-h-[42px] flex-1 rounded-control border border-border bg-surface px-3 text-sm text-text"
                />
                {form.logoUrl && (
                  <img
                    src={resolveMediaUrl(form.logoUrl)}
                    alt="Brand logo preview"
                    width={40}
                    height={40}
                    className="h-10 w-10 shrink-0 rounded-control border border-border bg-white object-contain p-1"
                  />
                )}
              </div>
              <p className="text-[11px] text-text-muted">
                Logos and pasted image URLs are auto-optimized to fast WebP (max 600px) on
                upload/save.
                {logoOptSummary && (
                  <span className="ml-1.5 font-mono font-semibold text-success-text">
                    {logoOptSummary}
                  </span>
                )}
              </p>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="admin-brand-tagline" className="text-xs font-medium text-text-muted">
                Tagline / Summary
              </label>
              <input
                id="admin-brand-tagline"
                type="text"
                value={form.tagline}
                onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                placeholder="Short description shown on /brands page..."
                className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-text">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                className="h-4 w-4 accent-primary"
              />
              Featured Partner Brand
            </label>

            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={saving}>
                {form.id ? 'Save Brand Changes' : 'Create Brand'}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Brands Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredBrands.map((brand) => {
          const itemCount = products.filter((p) => p.brandSlug === brand.slug).length;
          return (
            <article
              key={brand.id}
              data-scroll-card
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface flex flex-col justify-between gap-4 p-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {brand.logoUrl ? (
                      <img
                        src={brand.logoUrl}
                        alt={brand.name}
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 rounded-control border border-border bg-white object-contain p-1"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary/15 text-primary-text">
                        <Icon icon={Tag} size="dense" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <h4 className="truncate font-heading text-base font-bold text-text">
                        {brand.name}
                      </h4>
                      <p className="truncate font-mono text-[11px] text-text-muted">
                        /{brand.slug}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {brand.featured && <Badge tone="signal">Featured</Badge>}
                    <Badge tone="neutral">{itemCount} items</Badge>
                  </div>
                </div>
                <p className="text-xs font-semibold text-primary-text">{brand.origin}</p>
                {brand.tagline && (
                  <p className="line-clamp-2 text-xs text-text-muted">{brand.tagline}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border/70 pt-3">
                <Button variant="secondary" size="sm" onClick={() => openEdit(brand)}>
                  <Icon icon={Edit2} size={14} />
                  Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => handleDelete(brand)}>
                  <Icon icon={Trash2} size={14} />
                  Delete
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
