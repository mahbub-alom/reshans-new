'use client';

import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Plus,
  Edit,
  Trash2,
  Image as ImageIcon,
  Upload,
  X,
  Loader2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { LookbookProduct, LookbookSet } from '../../../types';
import { useShop } from '../../../context/ShopContext';
import { getImageVariant } from '../../../lib/imageUrl';

interface MediaField {
  url: string;
  file?: File;
}

interface ProductFormState {
  id: string;
  name: string;
  price: string;
  originalPrice: string;
  badge: string;
  description: string;
  sizes: string[];
  image: MediaField | null;
}

const AVAILABLE_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const createEmptyProduct = (): ProductFormState => ({
  id: `look-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  name: '',
  price: '',
  originalPrice: '',
  badge: '',
  description: '',
  sizes: ['S', 'M', 'L', 'XL'],
  image: null,
});

const uploadToVps = async (file: File, location: 'products' | 'banners'): Promise<string> => {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('location', location);
  const res = await fetch('/api/upload', { method: 'POST', body: fd });
  const data = await res.json();
  if (!res.ok || !data.success || !data.url) {
    throw new Error(data.error || 'Failed to upload image');
  }
  return data.url;
};

export const AdminLookbookTab: React.FC = () => {
  const {
    lookbookSets,
    refreshLookbookSets,
    addLookbookSet,
    updateLookbookSet,
    deleteLookbookSet,
    formatPrice,
    showToast,
  } = useShop();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<LookbookSet | null>(null);
  const [deleteConfirmSet, setDeleteConfirmSet] = useState<LookbookSet | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [lookbookTitle, setLookbookTitle] = useState('');
  const [lookbookImg, setLookbookImg] = useState<MediaField | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [prod1, setProd1] = useState<ProductFormState>(createEmptyProduct);
  const [prod2, setProd2] = useState<ProductFormState>(createEmptyProduct);

  useEffect(() => {
    refreshLookbookSets();
  }, []);

  const handleOpenAdd = () => {
    setEditingSet(null);
    setLookbookTitle('');
    setLookbookImg(null);
    setIsActive(true);
    setProd1(createEmptyProduct());
    setProd2(createEmptyProduct());
    setIsModalOpen(true);
  };

  const handleOpenEdit = (set: LookbookSet) => {
    setEditingSet(set);
    setLookbookTitle(set.lookbookTitle);
    setLookbookImg(set.lookbookImg ? { url: set.lookbookImg } : null);
    setIsActive(set.isActive);

    const p1 = set.products[0];
    const p2 = set.products[1];

    setProd1(
      p1
        ? {
            id: p1.id,
            name: p1.name,
            price: String(p1.price),
            originalPrice: p1.originalPrice ? String(p1.originalPrice) : '',
            badge: p1.badge || '',
            description: p1.description || '',
            sizes: p1.sizes && p1.sizes.length > 0 ? p1.sizes : ['S', 'M', 'L', 'XL'],
            image: p1.image ? { url: p1.image } : null,
          }
        : createEmptyProduct()
    );

    setProd2(
      p2
        ? {
            id: p2.id,
            name: p2.name,
            price: String(p2.price),
            originalPrice: p2.originalPrice ? String(p2.originalPrice) : '',
            badge: p2.badge || '',
            description: p2.description || '',
            sizes: p2.sizes && p2.sizes.length > 0 ? p2.sizes : ['S', 'M', 'L', 'XL'],
            image: p2.image ? { url: p2.image } : null,
          }
        : createEmptyProduct()
    );

    setIsModalOpen(true);
  };

  const validateAndStageImage = (
    e: React.ChangeEvent<HTMLInputElement>,
    current: MediaField | null,
    setter: (val: MediaField | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      showToast('Only JPEG, JPG, PNG, and WebP images are allowed.', 'error');
      e.target.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size must not exceed 10 MB.', 'error');
      e.target.value = '';
      return;
    }

    if (current?.file && current.url.startsWith('blob:')) {
      URL.revokeObjectURL(current.url);
    }
    setter({ url: URL.createObjectURL(file), file });
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!lookbookTitle.trim()) {
      showToast('Lookbook title is required.', 'error');
      return;
    }
    if (!lookbookImg) {
      showToast('Left side lookbook image is required.', 'error');
      return;
    }
    if (!prod1.name.trim() || !prod1.price || Number(prod1.price) <= 0 || !prod1.image) {
      showToast('Please complete Product 1 (name, valid price, and image).', 'error');
      return;
    }
    if (!prod2.name.trim() || !prod2.price || Number(prod2.price) <= 0 || !prod2.image) {
      showToast('Please complete Product 2 (name, valid price, and image).', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const [resolvedLeftImg, resolvedP1Img, resolvedP2Img] = await Promise.all([
        lookbookImg.file ? uploadToVps(lookbookImg.file, 'banners') : Promise.resolve(lookbookImg.url),
        prod1.image.file ? uploadToVps(prod1.image.file, 'products') : Promise.resolve(prod1.image.url),
        prod2.image.file ? uploadToVps(prod2.image.file, 'products') : Promise.resolve(prod2.image.url),
      ]);

      const buildProduct = (p: ProductFormState, imgUrl: string): LookbookProduct => ({
        id: p.id,
        name: p.name.trim(),
        price: Number(p.price),
        originalPrice: p.originalPrice ? Number(p.originalPrice) : undefined,
        badge: p.badge.trim() || undefined,
        description: p.description.trim() || undefined,
        sizes: p.sizes.length > 0 ? p.sizes : ['S', 'M', 'L', 'XL'],
        image: imgUrl,
        rating: 5,
      });

      const payload = {
        lookbookTitle: lookbookTitle.trim(),
        lookbookImg: resolvedLeftImg,
        products: [buildProduct(prod1, resolvedP1Img), buildProduct(prod2, resolvedP2Img)] as [
          LookbookProduct,
          LookbookProduct,
        ],
        isActive,
      };

      const ok = editingSet
        ? await updateLookbookSet(editingSet.id, payload)
        : await addLookbookSet(payload);

      if (ok) {
        setIsModalOpen(false);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to save lookbook combo', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const renderProductFormCard = (
    label: string,
    state: ProductFormState,
    setState: React.Dispatch<React.SetStateAction<ProductFormState>>,
    inputId: string
  ) => (
    <div className="p-4 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs space-y-3">
      <h4 className="text-xs font-satoshi-bold uppercase tracking-wider text-[#093624] border-b border-gray-200 pb-2">
        {label}
      </h4>

      <div>
        <label className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
          Product Name *
        </label>
        <input
          type="text"
          value={state.name}
          onChange={(e) => setState((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="e.g. Classic Linen Shirt"
          className="w-full px-3 py-2 bg-white border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
        />
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
            Price (৳) *
          </label>
          <input
            type="number"
            min={1}
            value={state.price}
            onChange={(e) => setState((prev) => ({ ...prev, price: e.target.value }))}
            placeholder="e.g. 2650"
            className="w-full px-2.5 py-2 bg-white border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
            Original (৳)
          </label>
          <input
            type="number"
            min={1}
            value={state.originalPrice}
            onChange={(e) => setState((prev) => ({ ...prev, originalPrice: e.target.value }))}
            placeholder="e.g. 3100"
            className="w-full px-2.5 py-2 bg-white border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
            Badge
          </label>
          <input
            type="text"
            value={state.badge}
            onChange={(e) => setState((prev) => ({ ...prev, badge: e.target.value }))}
            placeholder="e.g. -15%"
            className="w-full px-2.5 py-2 bg-white border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
          />
        </div>
      </div>

      {/* Product Image */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body">
            Product Image *
          </label>
          <span className="text-[10px] text-gray-500">Max 10 MB</span>
        </div>
        <input
          type="file"
          id={inputId}
          accept="image/*"
          onChange={(e) =>
            validateAndStageImage(e, state.image, (img) =>
              setState((prev) => ({ ...prev, image: img }))
            )
          }
          className="hidden"
        />

        {state.image ? (
          <div className="relative h-28 rounded-xs border border-[#EBEBEB] bg-white overflow-hidden group">
            <img
              src={state.image.url}
              alt={state.name || label}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
              <label
                htmlFor={inputId}
                className="px-2.5 py-1 bg-white text-[#141414] text-[10px] font-satoshi-bold rounded-xs cursor-pointer hover:bg-[#F9F295] flex items-center gap-1"
              >
                <Upload size={11} />
                <span>Replace</span>
              </label>
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, image: null }))}
                className="p-1 bg-red-600 text-white rounded-xs cursor-pointer hover:bg-red-700"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        ) : (
          <label
            htmlFor={inputId}
            className="h-28 border-2 border-dashed border-gray-300 hover:border-[#093624] bg-white rounded-xs flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <ImageIcon size={18} className="text-[#093624]" />
            <span className="text-[11px] font-satoshi-bold text-[#141414]">
              Click to upload image
            </span>
          </label>
        )}
      </div>

      {/* Sizes */}
      <div>
        <label className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
          Sizes
        </label>
        <div className="flex flex-wrap gap-1.5">
          {AVAILABLE_SIZES.map((sz) => {
            const active = state.sizes.includes(sz);
            return (
              <button
                key={sz}
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    sizes: active ? prev.sizes.filter((s) => s !== sz) : [...prev.sizes, sz],
                  }))
                }
                className={`px-2 py-0.5 text-[10px] font-satoshi-bold border rounded-xs cursor-pointer ${
                  active
                    ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                    : 'bg-white text-gray-600 border-gray-300'
                }`}
              >
                {sz}
              </button>
            );
          })}
        </div>
      </div>

      {/* Description for Popup */}
      <div>
        <label className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
          Popup Details
        </label>
        <textarea
          rows={2}
          value={state.description}
          onChange={(e) => setState((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="Short description shown in popup..."
          className="w-full px-2.5 py-1.5 bg-white border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6 font-satoshi">
      {/* Header */}
      <div className="bg-white border border-[#EBEBEB] p-5 rounded-xs shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold font-satoshi-bold text-[#141414] flex items-center gap-2">
            <ShoppingBag size={18} className="text-[#093624]" />
            <span>Shop This Look (Combo Sets)</span>
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Each set pairs 1 lookbook image with 2 combo products ordered together on Shop Now.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2 bg-[#093624] hover:opacity-90 text-[#F9F295] rounded-xs text-xs font-satoshi-bold uppercase tracking-wider flex items-center gap-2 transition-opacity cursor-pointer self-start sm:self-auto shadow-xs"
        >
          <Plus size={16} />
          <span>Add Lookbook Combo</span>
        </button>
      </div>

      {/* Lookbook Sets Grid */}
      {lookbookSets.length === 0 ? (
        <div className="bg-white border border-[#EBEBEB] p-12 text-center rounded-xs shadow-2xs">
          <ShoppingBag size={32} className="mx-auto text-gray-300 mb-2" />
          <h4 className="text-sm font-bold font-satoshi-bold text-[#141414]">
            No custom lookbook combos yet
          </h4>
          <p className="text-xs text-gray-500 mt-1">
            Click &ldquo;Add Lookbook Combo&rdquo; to create your first 2-product lookbook set.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {lookbookSets.map((set) => {
            const comboTotal = set.products.reduce((sum, p) => sum + (Number(p.price) || 0), 0);
            return (
              <div
                key={set.id}
                className={`bg-white border rounded-xs p-4 shadow-2xs flex flex-col sm:flex-row gap-4 ${
                  set.isActive ? 'border-[#EBEBEB]' : 'border-gray-200 opacity-65'
                }`}
              >
                {/* Left Lookbook Image */}
                <div className="w-full sm:w-36 h-48 bg-gray-100 rounded-xs overflow-hidden shrink-0 border border-gray-200 relative">
                  <img
                    src={getImageVariant(set.lookbookImg, 'listing')}
                    alt={set.lookbookTitle}
                    className="w-full h-full object-cover"
                  />
                  <span
                    className={`absolute top-2 left-2 text-[9px] font-satoshi-bold uppercase px-1.5 py-0.5 rounded-xs ${
                      set.isActive ? 'bg-[#093624] text-[#F9F295]' : 'bg-gray-200 text-gray-700'
                    }`}
                  >
                    {set.isActive ? 'Active' : 'Hidden'}
                  </span>
                </div>

                {/* Right Info & 2 Combo Products */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h4 className="text-sm font-bold font-satoshi-bold text-[#141414] truncate">
                        {set.lookbookTitle}
                      </h4>
                      <span className="text-xs font-satoshi-bold text-[#093624] shrink-0">
                        Combo: {formatPrice(comboTotal)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {set.products.map((p) => (
                        <div
                          key={p.id}
                          className="p-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs flex items-center gap-2"
                        >
                          <img
                            src={getImageVariant(p.image, 'thumbnail')}
                            alt={p.name}
                            className="w-10 h-12 object-cover rounded-xs shrink-0 border border-gray-200"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-satoshi-bold text-[#141414] truncate">
                              {p.name}
                            </div>
                            <div className="text-[11px] font-satoshi-bold text-[#093624]">
                              {formatPrice(p.price)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                    <button
                      onClick={() => updateLookbookSet(set.id, { isActive: !set.isActive })}
                      className="text-gray-600 hover:text-[#093624] font-satoshi-bold flex items-center gap-1 cursor-pointer"
                    >
                      {set.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>{set.isActive ? 'Hide' : 'Show'}</span>
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEdit(set)}
                        className="p-1.5 text-gray-500 hover:text-[#093624] cursor-pointer"
                        title="Edit Combo"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmSet(set)}
                        className="p-1.5 text-gray-400 hover:text-red-600 cursor-pointer"
                        title="Delete Combo"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xs border border-[#EBEBEB] shadow-2xl max-w-3xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-[#EBEBEB] flex items-center justify-between bg-[#093624] text-white">
              <h3 className="text-sm font-bold font-satoshi-bold text-white!">
                {editingSet ? 'Edit Lookbook Combo' : 'Add Lookbook Combo'}
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-white/70 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs font-satoshi">
              {/* Left Lookbook Image + Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                      Lookbook Title *
                    </label>
                    <input
                      type="text"
                      value={lookbookTitle}
                      onChange={(e) => setLookbookTitle(e.target.value)}
                      placeholder="e.g. Summer Street Look Dhaka"
                      className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs focus:outline-none focus:border-[#093624]"
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-satoshi-bold text-[#141414]">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="accent-[#093624] w-4 h-4 rounded-xs"
                    />
                    <span>Active on Homepage</span>
                  </label>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-satoshi-bold uppercase tracking-wider text-brand-body">
                      Left Side Lookbook Image *
                    </label>
                    <span className="text-[10px] text-gray-500">Max 10 MB</span>
                  </div>
                  <input
                    type="file"
                    id="lookbook-left-img"
                    accept="image/*"
                    onChange={(e) => validateAndStageImage(e, lookbookImg, setLookbookImg)}
                    className="hidden"
                  />
                  {lookbookImg ? (
                    <div className="relative h-28 rounded-xs border border-[#EBEBEB] bg-[#F9F9F9] overflow-hidden group">
                      <img
                        src={lookbookImg.url}
                        alt="Lookbook left preview"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <label
                          htmlFor="lookbook-left-img"
                          className="px-2.5 py-1 bg-white text-[#141414] text-[10px] font-satoshi-bold rounded-xs cursor-pointer hover:bg-[#F9F295] flex items-center gap-1"
                        >
                          <Upload size={11} />
                          <span>Replace</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setLookbookImg(null)}
                          className="p-1 bg-red-600 text-white rounded-xs cursor-pointer hover:bg-red-700"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="lookbook-left-img"
                      className="h-28 border-2 border-dashed border-gray-300 hover:border-[#093624] bg-[#F9F9F9] rounded-xs flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ImageIcon size={18} className="text-[#093624]" />
                      <span className="text-[11px] font-satoshi-bold text-[#141414]">
                        Click to upload left image
                      </span>
                    </label>
                  )}
                </div>
              </div>

              {/* 2 Combo Products */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {renderProductFormCard('Product 1 (Left Card)', prod1, setProd1, 'lookbook-p1-img')}
                {renderProductFormCard('Product 2 (Right Card)', prod2, setProd2, 'lookbook-p2-img')}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 font-satoshi-bold rounded-xs cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2 bg-[#093624] text-[#F9F295] font-satoshi-bold rounded-xs cursor-pointer disabled:opacity-70 flex items-center gap-1.5"
                >
                  {isSaving && <Loader2 size={13} className="animate-spin" />}
                  <span>{isSaving ? 'Saving...' : editingSet ? 'Save Changes' : 'Create Combo'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {deleteConfirmSet && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xs border border-[#EBEBEB] shadow-2xl max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-[#EBEBEB] flex items-center justify-between bg-red-600 text-white">
              <h4 className="text-sm font-bold font-satoshi-bold text-white!">Delete Lookbook Combo</h4>
              <button
                type="button"
                onClick={() => setDeleteConfirmSet(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs font-satoshi">
              <p className="text-[#141414]">
                Are you sure you want to delete <strong>{deleteConfirmSet.lookbookTitle}</strong>?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmSet(null)}
                  className="px-4 py-1.5 border border-gray-300 text-gray-700 font-satoshi-bold rounded-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteLookbookSet(deleteConfirmSet.id);
                    setDeleteConfirmSet(null);
                  }}
                  className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white font-satoshi-bold rounded-xs cursor-pointer"
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
