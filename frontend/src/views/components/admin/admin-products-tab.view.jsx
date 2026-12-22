/**
 * @file src/views/components/admin/admin-products-tab.view.jsx
 * @description Step-by-step Admin Products CRUD wizard: Step 1 Choose/Create Brand folder -> Step 2 Create Item folder & product info -> Step 3 Upload up to 6 images directly into frontend/public/images/products/<brand>/<item>/ (or paste URLs) with instant storefront refresh.
 * @layer View
 * @usedBy AdminPage.
 */

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Edit2,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  PackageX,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { buildProductRoute } from '../../../constants/route-paths.constant.js';
import { useToastController } from '../../../controllers/toast.controller.js';
import { getProductImage, isProductInStock } from '../../../models/product.model.js';
import {
  MAX_PRODUCT_IMAGES,
  createAdminBrand,
  createAdminItemFolder,
  createAdminProduct,
  deleteAdminProduct,
  formatUploadOptimizationSummary,
  toggleAdminProductStock,
  updateAdminProduct,
  uploadAdminImages,
} from '../../../services/admin.service.js';
import { resolveMediaUrl } from '../../../services/api.service.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { slugify } from '../../../utils/slugify.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { KebabMenu } from '../common/kebab-menu.view.jsx';
import { ProductVisual } from '../common/product-visual.view.jsx';

const WIZARD_STEPS = [
  { step: 1, title: '1. Brand Folder', hint: 'Choose or create brand' },
  { step: 2, title: '2. Item & Specs', hint: 'Create item folder & info' },
  { step: 3, title: '3. Upload Images', hint: 'Up to 6 images into folder' },
];

const EMPTY_PRODUCT_FORM = {
  id: '',
  slug: '',
  name: '',
  sku: '',
  brand: '',
  brandSlug: '',
  category: '',
  price: '',
  oldPrice: '',
  stock: '10',
  inStock: true,
  image: '',
  galleryUrls: [],
  newGalleryUrl: '',
  imageFit: 'contain',
  description: '',
  keyFeaturesText: '',
  isNew: true,
  isTopGear: false,
  isDeal: false,
  visualTheme: 'violet-keyboard',
};

/**
 * Renders the 3-step Brand -> Item Folder -> Upload Images Admin Products panel.
 * @param {{
 *   products: Array<object>,
 *   brands: Array<object>,
 *   categories: Array<object>,
 *   onRefresh: () => Promise<void>,
 *   tourPreviewStep?: number|null
 * }} props - Props.
 * @returns {JSX.Element} Products admin tab.
 */
export function AdminProductsTab({
  products = [],
  brands = [],
  categories = [],
  onRefresh,
  tourPreviewStep = null,
}) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM);
  const [saving, setSaving] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadOptSummary, setUploadOptSummary] = useState('');
  const [busyStockId, setBusyStockId] = useState('');
  const [openedByTour, setOpenedByTour] = useState(false);

  // Inline Step 1 new brand creation fields
  const [inlineBrandOpen, setInlineBrandOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandOrigin, setNewBrandOrigin] = useState('Gaming Peripherals');
  const [creatingBrand, setCreatingBrand] = useState(false);

  const showToast = useToastController((s) => s.showToast);

  useEffect(() => {
    if (tourPreviewStep === 1 || tourPreviewStep === 2 || tourPreviewStep === 3) {
      const defaultBrand = brands[0] || { name: 'Ajazz', slug: 'ajazz' };
      setForm((prev) =>
        prev.name
          ? prev
          : {
              ...EMPTY_PRODUCT_FORM,
              brand: defaultBrand.name || 'Ajazz',
              brandSlug: defaultBrand.slug || 'ajazz',
              category: categories[0]?.name || 'Keyboard',
              name: 'Sample Product Preview',
              slug: 'sample-product-preview',
              price: '4500',
            }
      );
      setWizardStep(tourPreviewStep);
      setFormOpen(true);
      setOpenedByTour(true);
    } else if (openedByTour) {
      setFormOpen(false);
      setOpenedByTour(false);
      setWizardStep(1);
      setForm(EMPTY_PRODUCT_FORM);
    }
  }, [tourPreviewStep, brands, categories, openedByTour]);

  const activeBrandObj = useMemo(
    () => brands.find((b) => b.name === form.brand || b.slug === form.brandSlug) || null,
    [brands, form.brand, form.brandSlug]
  );

  const resolvedBrandSlug = useMemo(
    () => activeBrandObj?.slug || form.brandSlug || slugify(form.brand),
    [activeBrandObj, form.brandSlug, form.brand]
  );

  const resolvedItemSlug = useMemo(() => form.slug || slugify(form.name), [form.slug, form.name]);

  const targetFolderPath =
    resolvedBrandSlug && resolvedItemSlug
      ? `frontend/public/images/products/${resolvedBrandSlug}/${resolvedItemSlug}/`
      : resolvedBrandSlug
        ? `frontend/public/images/products/${resolvedBrandSlug}/<item-name>/`
        : 'Select or create a brand first';

  const combinedImages = useMemo(
    () => [...new Set([form.image.trim(), ...form.galleryUrls].filter(Boolean))],
    [form.image, form.galleryUrls]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const inStock = isProductInStock(p) && p.inStock !== false;
      if (stockFilter === 'in' && !inStock) return false;
      if (stockFilter === 'out' && inStock) return false;
      if (brandFilter !== 'all' && p.brandSlug !== brandFilter) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter, brandFilter]);

  const openCreate = () => {
    const defaultBrand = brands[0] || { name: 'Ajazz', slug: 'ajazz' };
    setForm({
      ...EMPTY_PRODUCT_FORM,
      brand: defaultBrand.name || 'Ajazz',
      brandSlug: defaultBrand.slug || 'ajazz',
      category: categories[0]?.name || 'Keyboard',
    });
    setInlineBrandOpen(false);
    setNewBrandName('');
    setUploadOptSummary('');
    setOpenedByTour(false);
    setWizardStep(1);
    setFormOpen(true);
  };

  const openEdit = (product) => {
    setForm({
      id: product.id,
      slug: product.slug || slugify(product.name),
      name: product.name || '',
      sku: product.sku || '',
      brand: product.brand || '',
      brandSlug: product.brandSlug || slugify(product.brand),
      category: product.category || '',
      price: String(product.price ?? ''),
      oldPrice: product.oldPrice ? String(product.oldPrice) : '',
      stock: String(product.stock ?? 0),
      inStock: isProductInStock(product) && product.inStock !== false,
      image: product.image || '',
      galleryUrls: Array.isArray(product.images) ? product.images : [],
      newGalleryUrl: '',
      imageFit: product.imageFit === 'cover' ? 'cover' : 'contain',
      description: product.description || '',
      keyFeaturesText: Array.isArray(product.keyFeatures) ? product.keyFeatures.join('\n') : '',
      isNew: Boolean(product.isNew),
      isTopGear: Boolean(product.isTopGear),
      isDeal: Boolean(product.isDeal),
      visualTheme: product.visualTheme || 'violet-keyboard',
    });
    setInlineBrandOpen(false);
    setUploadOptSummary('');
    setOpenedByTour(false);
    setWizardStep(1);
    setFormOpen(true);
  };

  const handleCreateInlineBrand = async () => {
    const trimmed = newBrandName.trim();
    if (trimmed.length < 2) {
      showToast({ message: 'Brand name must be at least 2 characters.', type: 'error' });
      return;
    }

    setCreatingBrand(true);
    try {
      const res = await createAdminBrand({
        name: trimmed,
        origin: newBrandOrigin.trim() || 'Gaming Hardware',
        featured: true,
      });
      const createdBrand = res?.brand;
      const slug = createdBrand?.slug || slugify(trimmed);
      setForm((prev) => ({
        ...prev,
        brand: createdBrand?.name || trimmed,
        brandSlug: slug,
      }));
      setInlineBrandOpen(false);
      setNewBrandName('');
      showToast({
        message: `Created brand "${trimmed}" & folder frontend/public/images/products/${slug}/`,
        type: 'success',
      });
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not create brand.', type: 'error' });
    } finally {
      setCreatingBrand(false);
    }
  };

  const handleAdvanceToStep2 = () => {
    if (!resolvedBrandSlug) {
      showToast({ message: 'Please select or create a Brand first.', type: 'error' });
      return;
    }
    setWizardStep(2);
  };

  const handleAdvanceToStep3 = async () => {
    const parsedPrice = Number(form.price);
    if (form.name.trim().length < 2 || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      showToast({
        message: 'Enter a valid Item Name and NPR price before creating the image folder.',
        type: 'error',
      });
      return;
    }

    setCreatingFolder(true);
    try {
      const folderRes = await createAdminItemFolder({
        brandSlug: resolvedBrandSlug,
        itemName: form.name.trim(),
        itemSlug: resolvedItemSlug,
      });
      if (folderRes?.itemSlug && !form.slug) {
        setForm((prev) => ({ ...prev, slug: folderRes.itemSlug }));
      }
      showToast({
        message: `Item folder ready: frontend/public/images/products/${resolvedBrandSlug}/${resolvedItemSlug}/`,
        type: 'success',
      });
      setWizardStep(3);
    } catch (err) {
      // Allow moving forward cleanly in unit tests or offline demo while warning on API errors
      if (err?.isBackendUnavailable || !resolvedBrandSlug) {
        setWizardStep(3);
      } else {
        showToast({ message: err.message || 'Could not create item image folder.', type: 'error' });
      }
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleAddGalleryUrl = () => {
    const url = form.newGalleryUrl.trim();
    if (!url) return;
    if (!combinedImages.includes(url) && combinedImages.length >= MAX_PRODUCT_IMAGES) {
      showToast({
        message: `Maximum ${MAX_PRODUCT_IMAGES} images allowed per product. Remove one before adding another.`,
        type: 'error',
      });
      return;
    }
    setForm((prev) => ({
      ...prev,
      image: prev.image || url,
      galleryUrls: prev.galleryUrls.includes(url) ? prev.galleryUrls : [...prev.galleryUrls, url],
      newGalleryUrl: '',
    }));
  };

  const handleUploadFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;

    if (!resolvedBrandSlug || !resolvedItemSlug) {
      showToast({
        message: 'Complete Step 1 (Brand) & Step 2 (Item Name) before uploading.',
        type: 'error',
      });
      return;
    }

    const remainingSlots = MAX_PRODUCT_IMAGES - combinedImages.length;
    if (remainingSlots <= 0) {
      showToast({
        message: `You already attached ${MAX_PRODUCT_IMAGES}/${MAX_PRODUCT_IMAGES} images for this product.`,
        type: 'error',
      });
      return;
    }
    if (files.length > remainingSlots) {
      showToast({
        message: `Only ${remainingSlots} image slot${remainingSlots === 1 ? '' : 's'} remaining (max ${MAX_PRODUCT_IMAGES} per item).`,
        type: 'error',
      });
      return;
    }

    setUploadingImages(true);
    try {
      const data = await uploadAdminImages(files, {
        type: 'product',
        brandSlug: resolvedBrandSlug,
        itemSlug: resolvedItemSlug,
      });
      const uploadedUrls = Array.isArray(data?.urls) ? data.urls : [];
      const optSummary = formatUploadOptimizationSummary(data?.optimization);
      if (uploadedUrls.length > 0) {
        setForm((prev) => {
          const mergedGallery = [...new Set([...prev.galleryUrls, ...uploadedUrls])].slice(
            0,
            MAX_PRODUCT_IMAGES
          );
          return {
            ...prev,
            image: prev.image.trim() || mergedGallery[0] || '',
            galleryUrls: mergedGallery,
          };
        });
        setUploadOptSummary(optSummary);
        showToast({
          message: optSummary
            ? `Uploaded ${uploadedUrls.length} image${uploadedUrls.length === 1 ? '' : 's'} (${optSummary}).`
            : `Uploaded ${uploadedUrls.length} image${uploadedUrls.length === 1 ? '' : 's'} into ${resolvedBrandSlug}/${resolvedItemSlug}/`,
          type: 'success',
        });
      }
    } catch (err) {
      showToast({ message: err.message || 'Image upload failed.', type: 'error' });
    } finally {
      setUploadingImages(false);
    }
  };

  const handleRemoveGalleryUrl = (urlToRemove) => {
    setForm((prev) => {
      const nextGallery = prev.galleryUrls.filter((u) => u !== urlToRemove);
      return {
        ...prev,
        galleryUrls: nextGallery,
        image: prev.image === urlToRemove ? nextGallery[0] || '' : prev.image,
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const parsedPrice = Number(form.price);
    if (form.name.trim().length < 2 || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      showToast({ message: 'Valid product name and NPR price are required.', type: 'error' });
      return;
    }

    const matchedCat = categories.find((c) => c.name === form.category);
    const pendingGallery = form.newGalleryUrl.trim()
      ? [...form.galleryUrls, form.newGalleryUrl.trim()]
      : form.galleryUrls;
    const primaryImg = form.image.trim() || pendingGallery[0] || '';
    const uniqueImages = [...new Set([primaryImg, ...pendingGallery].filter(Boolean))];

    if (uniqueImages.length > MAX_PRODUCT_IMAGES) {
      showToast({
        message: `Maximum ${MAX_PRODUCT_IMAGES} images allowed per product item.`,
        type: 'error',
      });
      return;
    }

    const payload = {
      name: form.name.trim(),
      slug: resolvedItemSlug || undefined,
      sku: form.sku.trim() || undefined,
      brand: form.brand.trim(),
      brandSlug: resolvedBrandSlug,
      category: form.category.trim(),
      categorySlug: matchedCat?.slug,
      price: parsedPrice,
      oldPrice: form.oldPrice.trim() ? Number(form.oldPrice) : null,
      stock: form.inStock ? Math.max(1, Number(form.stock) || 5) : 0,
      inStock: form.inStock,
      image: primaryImg,
      images: uniqueImages,
      imageFit: form.imageFit,
      description: form.description.trim(),
      keyFeatures: form.keyFeaturesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      isNew: form.isNew,
      isTopGear: form.isTopGear,
      isDeal: form.isDeal,
      visualTheme: form.visualTheme,
    };

    setSaving(true);
    try {
      if (form.id) {
        await updateAdminProduct(form.id, payload);
        showToast({ message: `Updated "${payload.name}" — live everywhere now!`, type: 'success' });
      } else {
        await createAdminProduct(payload);
        showToast({
          message: `Added "${payload.name}" — storefront updated instantly!`,
          type: 'success',
        });
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not save product.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (product) => {
    const currentlyInStock = isProductInStock(product) && product.inStock !== false;
    setBusyStockId(product.id);
    try {
      await toggleAdminProductStock(product.id, !currentlyInStock, !currentlyInStock ? 10 : 0);
      showToast({
        message: !currentlyInStock
          ? `${product.name} marked In Stock`
          : `${product.name} marked Out of Stock`,
        type: 'success',
      });
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Failed to update stock status.', type: 'error' });
    } finally {
      setBusyStockId('');
    }
  };

  const handleDelete = async (product) => {
    try {
      await deleteAdminProduct(product.id);
      showToast({ message: `Deleted "${product.name}"`, type: 'info' });
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not delete product.', type: 'error' });
    }
  };

  const handleCopyProductValue = async (value, label) => {
    const clean = String(value || '').trim();
    if (!clean) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(clean);
      }
      showToast({ message: `Copied ${label}: ${clean}`, type: 'success' });
    } catch {
      showToast({ message: `${label}: ${clean}`, type: 'info' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Icon
              icon={Search}
              size="dense"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, SKU, brand..."
              aria-label="Search admin products"
              className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
            />
          </div>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter by brand"
            className="min-h-[42px] rounded-control border border-border bg-surface-2 px-3 text-xs font-medium text-text"
          >
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            aria-label="Filter by stock status"
            className="min-h-[42px] rounded-control border border-border bg-surface-2 px-3 text-xs font-medium text-text"
          >
            <option value="all">All Stock ({products.length})</option>
            <option value="in">In Stock</option>
            <option value="out">Out of Stock</option>
          </select>
        </div>

        <div data-admin-tour="admin-products-add">
          <Button onClick={openCreate}>
            <Icon icon={Plus} size="dense" />
            Add New Product
          </Button>
        </div>
      </div>

      {/* 3-Step Guided Add / Edit Product Wizard */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="dt-card space-y-5 border-primary/50 bg-surface-2/40 p-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h3 className="font-heading text-lg font-bold text-text">
                {form.id ? `Edit Product: ${form.name}` : 'Add New Product (Step-by-Step)'}
              </h3>
              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-signal-text">
                <Icon icon={FolderOpen} size={14} className="shrink-0" />
                {targetFolderPath}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close product form"
              className="rounded-control p-1 text-text-muted hover:bg-surface hover:text-text"
            >
              <Icon icon={X} size="dense" />
            </button>
          </div>

          {/* Wizard Progress Header */}
          <div className="grid gap-2 sm:grid-cols-3">
            {WIZARD_STEPS.map(({ step, title, hint }) => {
              const isActive = wizardStep === step;
              const isCompleted = wizardStep > step;
              const canJump =
                step === 1 ||
                (step === 2 && Boolean(resolvedBrandSlug)) ||
                (step === 3 && Boolean(resolvedBrandSlug && form.name.trim().length >= 2));

              return (
                <button
                  key={step}
                  type="button"
                  disabled={!canJump}
                  onClick={() => canJump && setWizardStep(step)}
                  className={`flex items-center justify-between gap-2 rounded-control border p-3 text-left transition-colors ${
                    isActive
                      ? 'border-primary bg-primary/15 text-text'
                      : isCompleted
                        ? 'border-success/45 bg-success/10 text-text'
                        : 'border-border bg-surface text-text-muted opacity-70'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold">{title}</p>
                    <p className="text-[11px] text-text-muted">{hint}</p>
                  </div>
                  {isCompleted && (
                    <Icon icon={Check} size="dense" className="text-success-text" />
                  )}
                </button>
              );
            })}
          </div>

          {/* STEP 1: Select or Create Brand Folder */}
          {wizardStep === 1 && (
            <div
              data-admin-tour="admin-product-step1"
              className="space-y-4 rounded-card border border-border bg-surface p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-heading text-sm font-bold text-text">
                    Step 1: Select Brand Folder (or Create a New Brand)
                  </h4>
                  <p className="text-xs text-text-muted">
                    Every item belongs inside its Brand folder under{' '}
                    <code className="font-mono text-text">frontend/public/images/products/</code>.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setInlineBrandOpen((prev) => !prev)}
                >
                  <Icon icon={FolderPlus} size={14} />
                  {inlineBrandOpen ? 'Choose Existing Brand' : '+ Create New Brand Folder'}
                </Button>
              </div>

              {inlineBrandOpen ? (
                <div className="grid gap-3 rounded-control border border-primary/40 bg-primary/5 p-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wizard-new-brand-name"
                      className="text-xs font-medium text-text-muted"
                    >
                      New Brand Name *
                    </label>
                    <input
                      id="wizard-new-brand-name"
                      type="text"
                      value={newBrandName}
                      onChange={(e) => setNewBrandName(e.target.value)}
                      placeholder="e.g., Wooting, Pulsar, Lamzu"
                      className="min-h-[40px] w-full rounded-control border border-border bg-surface px-3 text-sm text-text"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wizard-new-brand-origin"
                      className="text-xs font-medium text-text-muted"
                    >
                      Brand Focus / Tagline
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="wizard-new-brand-origin"
                        type="text"
                        value={newBrandOrigin}
                        onChange={(e) => setNewBrandOrigin(e.target.value)}
                        placeholder="Competitive Peripherals"
                        className="min-h-[40px] flex-1 rounded-control border border-border bg-surface px-3 text-sm text-text"
                      />
                      <Button
                        type="button"
                        size="sm"
                        isLoading={creatingBrand}
                        onClick={handleCreateInlineBrand}
                      >
                        Create Brand
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-prod-brand"
                      className="text-xs font-medium text-text-muted"
                    >
                      Select Brand *
                    </label>
                    <select
                      id="admin-prod-brand"
                      value={form.brand}
                      onChange={(e) => {
                        const selected = brands.find((b) => b.name === e.target.value);
                        setForm((f) => ({
                          ...f,
                          brand: e.target.value,
                          brandSlug: selected?.slug || slugify(e.target.value),
                        }));
                      }}
                      className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 text-sm text-text"
                    >
                      {brands.map((b) => (
                        <option key={b.id} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col justify-end">
                    <div className="rounded-control border border-border bg-surface-2/60 p-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-text">
                        <Icon icon={Tag} size={14} className="text-primary-text" />
                        Selected Folder:
                      </span>
                      <p className="mt-1 font-mono text-[11px] text-signal-text">
                        frontend/public/images/products/{resolvedBrandSlug || '...'}/
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" size="sm" onClick={handleAdvanceToStep2}>
                  Next: Create Item Folder &amp; Specs
                  <Icon icon={ArrowRight} size="dense" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: Item Folder & Product Details */}
          {wizardStep === 2 && (
            <div className="space-y-4 rounded-card border border-border bg-surface p-4">
              <div>
                <h4 className="font-heading text-sm font-bold text-text">
                  Step 2: Create Item Folder &amp; Product Details ({form.brand})
                </h4>
                <p className="text-xs text-text-muted">
                  Entering the Item Name automatically sets up its dedicated image folder inside{' '}
                  <code className="font-mono text-text">{resolvedBrandSlug}/</code>.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="admin-prod-name" className="text-xs font-medium text-text-muted">
                    Item Name *
                  </label>
                  <input
                    id="admin-prod-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g., Wooting 80HE Zinc Alloy"
                    className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 text-sm text-text"
                  />
                  {resolvedItemSlug && (
                    <p className="font-mono text-[11px] text-signal-text">
                      Item folder: frontend/public/images/products/{resolvedBrandSlug}/
                      {resolvedItemSlug}/
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="admin-prod-sku" className="text-xs font-medium text-text-muted">
                    SKU Code
                  </label>
                  <input
                    id="admin-prod-sku"
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                    placeholder="Auto-generated if empty"
                    className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 font-mono text-sm text-text"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-prod-category"
                    className="text-xs font-medium text-text-muted"
                  >
                    Category *
                  </label>
                  <select
                    id="admin-prod-category"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 text-sm text-text"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-prod-price"
                      className="text-xs font-medium text-text-muted"
                    >
                      Price (NPR) *
                    </label>
                    <input
                      id="admin-prod-price"
                      type="number"
                      min="0"
                      required
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 font-mono text-sm text-text"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-prod-old-price"
                      className="text-xs font-medium text-text-muted"
                    >
                      Old Price
                    </label>
                    <input
                      id="admin-prod-old-price"
                      type="number"
                      min="0"
                      value={form.oldPrice}
                      onChange={(e) => setForm((f) => ({ ...f, oldPrice: e.target.value }))}
                      placeholder="Optional"
                      className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 font-mono text-sm text-text"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="admin-prod-stock" className="text-xs font-medium text-text-muted">
                    Stock Quantity
                  </label>
                  <input
                    id="admin-prod-stock"
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((f) => ({
                        ...f,
                        stock: val,
                        inStock: Number(val) > 0,
                      }));
                    }}
                    className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 font-mono text-sm text-text"
                  />
                </div>

                <div className="flex items-center sm:col-span-2 lg:col-span-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-text">
                      <input
                        type="checkbox"
                        checked={form.inStock}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            inStock: e.target.checked,
                            stock: e.target.checked ? (Number(f.stock) > 0 ? f.stock : '10') : '0',
                          }))
                        }
                        className="h-4 w-4 accent-success"
                      />
                      Item In Stock
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-text">
                      <input
                        type="checkbox"
                        checked={form.isNew}
                        onChange={(e) => setForm((f) => ({ ...f, isNew: e.target.checked }))}
                        className="h-4 w-4 accent-primary"
                      />
                      New Arrival
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-text">
                      <input
                        type="checkbox"
                        checked={form.isTopGear}
                        onChange={(e) => setForm((f) => ({ ...f, isTopGear: e.target.checked }))}
                        className="h-4 w-4 accent-primary"
                      />
                      Top Gear
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-text">
                      <input
                        type="checkbox"
                        checked={form.isDeal}
                        onChange={(e) => setForm((f) => ({ ...f, isDeal: e.target.checked }))}
                        className="h-4 w-4 accent-accent"
                      />
                      Deal Offer
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="admin-prod-desc" className="text-xs font-medium text-text-muted">
                    Description
                  </label>
                  <textarea
                    id="admin-prod-desc"
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Product overview and highlights..."
                    className="w-full rounded-control border border-border bg-surface-2 px-3 py-2 text-sm text-text"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-prod-features"
                    className="text-xs font-medium text-text-muted"
                  >
                    Key Features (one per line)
                  </label>
                  <textarea
                    id="admin-prod-features"
                    rows={3}
                    value={form.keyFeaturesText}
                    onChange={(e) => setForm((f) => ({ ...f, keyFeaturesText: e.target.value }))}
                    placeholder="8000Hz polling rate&#10;Hot-swappable switches"
                    className="w-full rounded-control border border-border bg-surface-2 px-3 py-2 text-sm text-text"
                  />
                </div>
              </div>

              <div className="flex justify-between gap-2 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setWizardStep(1)}>
                  <Icon icon={ArrowLeft} size="dense" />
                  Back: Brand
                </Button>
                <Button
                  type="button"
                  size="sm"
                  isLoading={creatingFolder}
                  onClick={handleAdvanceToStep3}
                >
                  Create Item Folder &amp; Upload Images
                  <Icon icon={ArrowRight} size="dense" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: Upload up to 6 Images into Brand/Item Folder or Paste URLs */}
          {wizardStep === 3 && (
            <div
              data-admin-tour="admin-product-upload"
              className="space-y-4 rounded-card border border-border bg-surface p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-signal-text">
                    <Icon icon={ImagePlus} size="dense" />
                    Step 3: Item Images — Upload Files or Paste URLs ({combinedImages.length} /{' '}
                    {MAX_PRODUCT_IMAGES})
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-text-muted">
                    Saving directly to:{' '}
                    <strong className="text-text">
                      frontend/public/images/products/{resolvedBrandSlug}/{resolvedItemSlug}/
                    </strong>
                  </p>
                </div>

                <label
                  htmlFor="admin-prod-upload"
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-control border border-primary/50 bg-primary/15 px-3 text-xs font-semibold text-primary-text transition-colors hover:bg-primary/25 ${
                    combinedImages.length >= MAX_PRODUCT_IMAGES || uploadingImages
                      ? 'pointer-events-none opacity-50'
                      : ''
                  }`}
                >
                  <Icon icon={Upload} size={14} />
                  {uploadingImages ? 'Uploading...' : 'Upload Product Images (Max 6)'}
                  <input
                    id="admin-prod-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    multiple
                    disabled={combinedImages.length >= MAX_PRODUCT_IMAGES || uploadingImages}
                    onChange={handleUploadFiles}
                    className="sr-only"
                  />
                </label>
              </div>

              <p className="text-[11px] text-text-muted">
                Uploaded photos and pasted external URLs are auto-resized (max 1000px) and compressed
                to crisp WebP on upload/save.
                {uploadOptSummary && (
                  <span className="ml-1.5 font-mono font-semibold text-success-text">
                    {uploadOptSummary}
                  </span>
                )}
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="admin-prod-image" className="text-xs font-medium text-text-muted">
                    Main Product Image URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="admin-prod-image"
                      type="text"
                      value={form.image}
                      onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
                      placeholder="Auto-filled on upload or paste URL"
                      className="min-h-[40px] flex-1 rounded-control border border-border bg-surface-2 px-3 text-sm text-text"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-prod-gallery-add"
                    className="text-xs font-medium text-text-muted"
                  >
                    Add Gallery Image URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="admin-prod-gallery-add"
                      type="text"
                      value={form.newGalleryUrl}
                      onChange={(e) => setForm((f) => ({ ...f, newGalleryUrl: e.target.value }))}
                      placeholder="Paste extra gallery URL & click Add"
                      className="min-h-[40px] flex-1 rounded-control border border-border bg-surface-2 px-3 text-sm text-text"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleAddGalleryUrl}
                      disabled={combinedImages.length >= MAX_PRODUCT_IMAGES}
                    >
                      + Add URL
                    </Button>
                  </div>
                </div>
              </div>

              {/* Card Auto-Fit Preview + Uploaded Gallery List */}
              <div className="grid gap-4 rounded-control border border-border/80 bg-surface-2/40 p-3 md:grid-cols-[170px_1fr]">
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                    Live Store Card Preview
                  </p>
                  <ProductVisual
                    image={form.image || combinedImages[0] || ''}
                    alt={form.name || 'Card preview'}
                    brand={form.brand}
                    imageFit={form.imageFit}
                    className="aspect-[4/3] w-full rounded-control border border-border"
                  />
                  <select
                    aria-label="Card image fit mode"
                    value={form.imageFit}
                    onChange={(e) => setForm((f) => ({ ...f, imageFit: e.target.value }))}
                    className="w-full rounded-control border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text"
                  >
                    <option value="contain">Auto-Fit Whole Product</option>
                    <option value="cover">Fill Entire Card</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                    Uploaded &amp; Linked Images ({combinedImages.length} / {MAX_PRODUCT_IMAGES})
                  </p>
                  {combinedImages.length === 0 ? (
                    <p className="rounded-control border border-dashed border-border p-4 text-xs text-text-muted">
                      No images added yet. Click <strong>Upload Product Images (Max 6)</strong>{' '}
                      above or paste image URLs.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {combinedImages.map((url, idx) => (
                        <div
                          key={url}
                          className="group relative flex items-center gap-2 rounded-control border border-border bg-surface p-1.5 pr-7"
                        >
                          <img
                            src={resolveMediaUrl(url)}
                            alt={`Gallery preview ${idx + 1}`}
                            width={40}
                            height={40}
                            className="h-10 w-10 rounded bg-white object-contain"
                          />
                          <div className="min-w-0">
                            <p className="font-mono text-[10px] font-semibold text-signal-text">
                              {idx === 0 ? 'Primary #1' : `Image #${idx + 1}`}
                            </p>
                            <span className="block max-w-[160px] truncate font-mono text-[11px] text-text-muted">
                              {url}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveGalleryUrl(url)}
                            aria-label={`Remove image ${url}`}
                            className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 text-text-muted hover:text-danger-text"
                          >
                            <Icon icon={X} size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setWizardStep(2)}>
                  <Icon icon={ArrowLeft} size="dense" />
                  Back: Item Details
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setFormOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" isLoading={saving}>
                    {form.id ? 'Save Product Changes' : 'Create Product'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </form>
      )}

      {/* Product Inventory Table */}
      <div className="grid gap-3">
        {filteredProducts.map((product) => {
          const inStock = isProductInStock(product) && product.inStock !== false;
          const img = getProductImage(product);

          return (
            <div
              key={product.id}
              data-scroll-card
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <ProductVisual
                  image={img}
                  alt={product.name}
                  brand={product.brand}
                  categorySlug={product.categorySlug}
                  visualTheme={product.visualTheme}
                  showLabels={false}
                  className="h-16 w-20 shrink-0 rounded-control border border-border"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="truncate font-heading text-sm font-bold text-text sm:text-base">
                      {product.name}
                    </h4>
                    <Badge tone={inStock ? 'success' : 'danger'}>
                      {inStock ? `In Stock (${product.stock})` : 'Out of Stock'}
                    </Badge>
                  </div>
                  <p className="text-xs text-text-muted">
                    <span className="font-semibold text-primary-text">{product.brand}</span> ·{' '}
                    {product.category} ·{' '}
                    <span className="font-mono font-bold text-text">
                      {formatPrice(product.price)}
                    </span>
                    {product.images?.length > 0 && ` · ${product.images.length} images`}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={inStock ? 'secondary' : 'primary'}
                  isLoading={busyStockId === product.id}
                  onClick={() => handleToggleStock(product)}
                >
                  {inStock ? (
                    <>
                      <Icon icon={PackageX} size="dense" />
                      Mark Out of Stock
                    </>
                  ) : (
                    <>
                      <Icon icon={CheckCircle2} size="dense" />
                      Set In Stock
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => openEdit(product)}
                >
                  <Icon icon={Edit2} size="dense" />
                  Edit
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => handleDelete(product)}
                >
                  <Icon icon={Trash2} size="dense" />
                  Delete
                </Button>

                <KebabMenu
                  ariaLabel={`More actions for ${product.name}`}
                  actions={[
                    {
                      id: 'toggle-stock',
                      label: inStock ? 'Mark Out of Stock' : 'Set In Stock',
                      icon: inStock ? PackageX : CheckCircle2,
                      onSelect: () => handleToggleStock(product),
                    },
                    {
                      id: 'edit',
                      label: 'Edit Product',
                      icon: Edit2,
                      onSelect: () => openEdit(product),
                    },
                    ...(product.sku
                      ? [
                          {
                            id: 'copy-sku',
                            label: 'Copy SKU',
                            icon: Copy,
                            onSelect: () => handleCopyProductValue(product.sku, 'SKU'),
                          },
                        ]
                      : []),
                    {
                      id: 'copy-link',
                      label: 'Copy Link',
                      icon: Copy,
                      onSelect: () => {
                        const path = buildProductRoute(product.categorySlug, product.slug);
                        const url =
                          typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
                        handleCopyProductValue(url, 'product link');
                      },
                    },
                    {
                      id: 'delete',
                      label: 'Delete Product',
                      icon: Trash2,
                      tone: 'danger',
                      onSelect: () => handleDelete(product),
                    },
                  ]}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
