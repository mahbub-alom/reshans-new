'use client';

import React, { useState, useEffect } from 'react';
import {
  Share2,
  Plus,
  Edit,
  Trash2,
  Image as ImageIcon,
  Upload,
  X,
  Loader2,
  Eye,
  EyeOff,
  ExternalLink,
} from 'lucide-react';
import { ShopgramItem } from '../../../types';
import { useShop } from '../../../context/ShopContext';
import { getImageVariant } from '../../../lib/imageUrl';

export const AdminShopgramTab: React.FC = () => {
  const {
    shopgramItems,
    refreshShopgramItems,
    addShopgramItem,
    updateShopgramItem,
    deleteShopgramItem,
    showToast,
  } = useShop();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShopgramItem | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<ShopgramItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [imageUrl, setImageUrl] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [socialUrl, setSocialUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    refreshShopgramItems();
  }, []);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setImageUrl('');
    setPendingFile(null);
    setSocialUrl('');
    setCaption('');
    setIsActive(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: ShopgramItem) => {
    setEditingItem(item);
    setImageUrl(item.image);
    setPendingFile(null);
    setSocialUrl(item.socialUrl);
    setCaption(item.caption || '');
    setIsActive(item.isActive);
    setIsModalOpen(true);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    if (pendingFile && imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imageUrl);
    }
    setPendingFile(file);
    setImageUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl) {
      showToast('Please select an image.', 'error');
      return;
    }
    if (!socialUrl.trim()) {
      showToast('Social media link is required.', 'error');
      return;
    }

    let normalizedUrl = socialUrl.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    setIsSaving(true);
    try {
      let resolvedImage = imageUrl;
      if (pendingFile) {
        const fd = new FormData();
        fd.append('file', pendingFile);
        fd.append('location', 'banners');
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok || !data.success || !data.url) {
          throw new Error(data.error || 'Failed to upload image');
        }
        resolvedImage = data.url;
        if (imageUrl.startsWith('blob:')) {
          URL.revokeObjectURL(imageUrl);
        }
      }

      const payload = {
        image: resolvedImage,
        socialUrl: normalizedUrl,
        caption: caption.trim() || 'View Social Post',
        isActive,
      };

      const ok = editingItem
        ? await updateShopgramItem(editingItem.id, payload)
        : await addShopgramItem(payload);

      if (ok) {
        setPendingFile(null);
        setIsModalOpen(false);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to save Shopgram post', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 font-satoshi">
      {/* Header */}
      <div className="bg-white border border-[#EBEBEB] p-5 rounded-xs shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold font-satoshi-bold text-[#141414] flex items-center gap-2">
            <Share2 size={18} className="text-[#093624]" />
            <span>Social Media Gallery ({shopgramItems.length})</span>
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Upload photos with social media links (Instagram, Facebook, TikTok) displayed on the homepage feed.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2 bg-[#093624] hover:opacity-90 text-[#F9F295] rounded-xs text-xs font-satoshi-bold uppercase tracking-wider flex items-center gap-2 transition-opacity cursor-pointer self-start sm:self-auto shadow-xs"
        >
          <Plus size={16} />
          <span>Add Social Post</span>
        </button>
      </div>

      {/* Posts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {shopgramItems.map((item) => (
          <div
            key={item.id}
            className={`bg-white border rounded-xs overflow-hidden shadow-2xs flex flex-col justify-between ${
              item.isActive ? 'border-[#EBEBEB]' : 'border-gray-200 opacity-65'
            }`}
          >
            <div className="relative aspect-square bg-gray-100 overflow-hidden">
              <img
                src={getImageVariant(item.image, 'listing')}
                alt={item.caption || 'Shopgram post'}
                className="w-full h-full object-cover"
              />
              <span
                className={`absolute top-2 left-2 text-[9px] font-satoshi-bold uppercase px-1.5 py-0.5 rounded-xs ${
                  item.isActive ? 'bg-[#093624] text-[#F9F295]' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {item.isActive ? 'Active' : 'Hidden'}
              </span>
            </div>

            <div className="p-3.5 space-y-2.5 text-xs">
              <div>
                <div className="font-satoshi-bold text-[#141414] truncate">
                  {item.caption || 'Social Post'}
                </div>
                <a
                  href={item.socialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-[#093624] hover:underline flex items-center gap-1 truncate mt-0.5"
                >
                  <ExternalLink size={11} className="shrink-0" />
                  <span className="truncate">{item.socialUrl}</span>
                </a>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <button
                  onClick={() => updateShopgramItem(item.id, { isActive: !item.isActive })}
                  className="text-gray-600 hover:text-[#093624] font-satoshi-bold flex items-center gap-1 cursor-pointer"
                >
                  {item.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                  <span>{item.isActive ? 'Hide' : 'Show'}</span>
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEdit(item)}
                    className="p-1 text-gray-500 hover:text-[#093624] cursor-pointer"
                    title="Edit"
                  >
                    <Edit size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteConfirmItem(item)}
                    className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xs border border-[#EBEBEB] shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-[#EBEBEB] flex items-center justify-between bg-[#093624] text-white">
              <h3 className="text-sm font-bold font-satoshi-bold text-white!">
                {editingItem ? 'Edit Social Post' : 'Add Social Post'}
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

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs font-satoshi">
              {/* Image Dropzone */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-satoshi-bold uppercase tracking-wider text-brand-body">
                    Post Image *
                  </label>
                  <span className="text-[10px] text-gray-500">Max 10 MB</span>
                </div>
                <input
                  type="file"
                  id="shopgram-img-input"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                {imageUrl ? (
                  <div className="relative h-40 rounded-xs border border-[#EBEBEB] bg-[#F9F9F9] overflow-hidden group">
                    <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <label
                        htmlFor="shopgram-img-input"
                        className="px-3 py-1.5 bg-white text-[#141414] text-[11px] font-satoshi-bold rounded-xs cursor-pointer hover:bg-[#F9F295] flex items-center gap-1"
                      >
                        <Upload size={12} />
                        <span>Replace</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setImageUrl('');
                          setPendingFile(null);
                        }}
                        className="p-1.5 bg-red-600 text-white rounded-xs cursor-pointer hover:bg-red-700"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="shopgram-img-input"
                    className="h-40 border-2 border-dashed border-gray-300 hover:border-[#093624] bg-[#F9F9F9] rounded-xs flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <ImageIcon size={20} className="text-[#093624]" />
                    <span className="text-xs font-satoshi-bold text-[#141414]">
                      Click to upload image
                    </span>
                  </label>
                )}
              </div>

              {/* Social Media Link */}
              <div>
                <label className="block font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                  Social Media Link *
                </label>
                <input
                  type="url"
                  required
                  value={socialUrl}
                  onChange={(e) => setSocialUrl(e.target.value)}
                  placeholder="https://instagram.com/... or https://facebook.com/..."
                  className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs focus:outline-none focus:border-[#093624]"
                />
              </div>

              {/* Caption / Label */}
              <div>
                <label className="block font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                  Link Label / Caption
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="e.g. Follow on Social Media"
                  className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs focus:outline-none focus:border-[#093624]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer font-satoshi-bold text-[#141414]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#093624] w-4 h-4 rounded-xs"
                />
                <span>Active on Homepage</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-1.5 border border-gray-300 text-gray-700 font-satoshi-bold rounded-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-1.5 bg-[#093624] text-[#F9F295] font-satoshi-bold rounded-xs cursor-pointer disabled:opacity-70 flex items-center gap-1.5"
                >
                  {isSaving && <Loader2 size={13} className="animate-spin" />}
                  <span>{isSaving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add Post'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xs border border-[#EBEBEB] shadow-2xl max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-[#EBEBEB] flex items-center justify-between bg-red-600 text-white">
              <h4 className="text-sm font-bold font-satoshi-bold text-white!">Delete Social Post</h4>
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs font-satoshi">
              <p className="text-[#141414]">
                Are you sure you want to delete this Shopgram post?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmItem(null)}
                  className="px-4 py-1.5 border border-gray-300 text-gray-700 font-satoshi-bold rounded-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteShopgramItem(deleteConfirmItem.id);
                    setDeleteConfirmItem(null);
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
