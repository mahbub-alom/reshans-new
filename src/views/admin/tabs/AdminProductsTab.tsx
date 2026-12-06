'use client';

import React, { useState, useRef } from 'react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  AlertCircle,
  Image as ImageIcon,
  Video,
  Upload,
  Loader2,
  X,
} from 'lucide-react';
import { Product } from '../../../types';
import { useShop } from '../../../context/ShopContext';

const PAGE_OPTIONS = ['Shop', 'Men', 'Women', 'Collections'] as const;
const FABRIC_OPTIONS = ['100% Cotton', 'Organic Linen', 'Pure Silk', 'Peruvian Alpaca & Wool', 'Denim Twill', 'Cashmere Blend', 'Cotton Waffle', 'Spandex Stretch'];
const FIT_OPTIONS = ['Regular Fit', 'Slim Fit', 'Relaxed Fit', 'Oversized', 'Tailored'];

const COLOR_NAME_TO_HEX: Record<string, string> = {
  black: '#141414',
  white: '#FFFFFF',
  red: '#DC2626',
  maroon: '#800000',
  crimson: '#991B1B',
  green: '#16A34A',
  'deep forest': '#093624',
  forest: '#093624',
  olive: '#556B2F',
  emerald: '#059669',
  blue: '#2563EB',
  navy: '#1E3A8A',
  'navy blue': '#1E3A8A',
  sky: '#38BDF8',
  teal: '#0D9488',
  yellow: '#EAB308',
  gold: '#D4AF37',
  mustard: '#CA8A04',
  cream: '#FFFDD0',
  beige: '#F5F5DC',
  oatmeal: '#D6C8B4',
  brown: '#78350F',
  tan: '#D2B48C',
  pink: '#EC4899',
  rose: '#F43F5E',
  purple: '#7C3AED',
  lavender: '#C084FC',
  orange: '#EA580C',
  grey: '#6B7280',
  gray: '#6B7280',
  charcoal: '#374151',
  silver: '#CBD5E1',
};

interface MediaItem {
  url: string;
  file?: File;
}

interface ColorVariantForm {
  name: string;
  hex: string;
  images: MediaItem[];
}

const uploadFileToCloudinary = async (file: File): Promise<string> => {
  const uploadData = new FormData();
  uploadData.append('file', file);
  uploadData.append('location', 'products');
  const res = await fetch('/api/upload', {
    method: 'POST',
    body: uploadData,
  });
  const data = await res.json();
  if (!res.ok || !data.success || !data.url) {
    throw new Error(data.error || `Failed to upload "${file.name}"`);
  }
  return data.url;
};

export const AdminProductsTab: React.FC = () => {
  const {
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    categories,
    brands,
    formatPrice,
    showToast,
  } = useShop();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPageFilter, setSelectedPageFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Submit & media state
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // Form State (empty by default so Add Product only shows placeholders)
  const initialForm = {
    name: '',
    page: '' as '' | 'Shop' | 'Men' | 'Women' | 'Collections',
    category: '',
    categoryId: '',
    brand: '',
    price: '' as number | '',
    originalPrice: '' as number | '',
    discount: '',
    badge: undefined as 'new' | 'hot' | 'sale' | undefined,
    frontImage: '',
    backImage: '',
    galleryImages: [] as MediaItem[],
    video: null as MediaItem | null,
    description: '',
    fabric: '',
    fit: '',
    sizes: [] as string[],
    colors: [] as ColorVariantForm[],
    inStock: true,
    stockCount: '' as number | '',
    isTrending: true,
    isBestSeller: false,
    isNewArrival: true,
  };

  const [formData, setFormData] = useState(initialForm);

  // Active categories filtered by currently selected page in form
  const pageCategories = formData.page
    ? categories.filter(
        (c) => (c.page || 'Shop').toLowerCase() === formData.page.toLowerCase()
      )
    : [];

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormData(initialForm);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prod: Product) => {
    setEditingProduct(prod);
    const prodPage = (prod.page as any) || 'Shop';
    const prodCategory = prod.category;
    const matchedCat = categories.find((c) => c.name === prodCategory || c.id === prod.categoryId);

    setFormData({
      name: prod.name,
      page: prodPage,
      category: matchedCat?.name || prod.category || '',
      categoryId: matchedCat?.id || prod.categoryId || '',
      brand: prod.brand || '',
      price: prod.price,
      originalPrice: prod.originalPrice || '',
      discount: prod.discount || '',
      badge: prod.badge,
      frontImage: prod.frontImage,
      backImage: prod.backImage || prod.frontImage,
      galleryImages: [
        prod.frontImage,
        ...(prod.backImage && prod.backImage !== prod.frontImage ? [prod.backImage] : []),
        ...(prod.galleryImages || []),
      ]
        .filter((img, idx, arr) => Boolean(img) && arr.indexOf(img) === idx)
        .map((url) => ({ url })),
      video: prod.video ? { url: prod.video } : null,
      description: prod.description || '',
      fabric: prod.fabric || '',
      fit: prod.fit || '',
      sizes: prod.sizes || [],
      colors: (prod.colors || []).map((c) => ({
        name: c.name || '',
        hex: c.hex || '#093624',
        images: (c.images && c.images.length > 0 ? c.images : c.image ? [c.image] : []).map((url) => ({ url })),
      })),
      inStock: prod.inStock,
      stockCount: prod.stockCount !== undefined ? prod.stockCount : '',
      isTrending: !!prod.isTrending,
      isBestSeller: !!prod.isBestSeller,
      isNewArrival: !!prod.isNewArrival,
    });
    setIsModalOpen(true);
  };

  // Handle Page Change in Product Form
  const handlePageChange = (newPage: '' | 'Shop' | 'Men' | 'Women' | 'Collections') => {
    if (!newPage) {
      setFormData((prev) => ({
        ...prev,
        page: '',
        category: '',
        categoryId: '',
      }));
      return;
    }
    const relevantCats = categories.filter(
      (c) => (c.page || 'Shop').toLowerCase() === newPage.toLowerCase()
    );
    const firstCat = relevantCats[0];
    setFormData((prev) => ({
      ...prev,
      page: newPage,
      category: firstCat ? firstCat.name : '',
      categoryId: firstCat ? firstCat.id : '',
    }));
  };

  // Handle Category Change in Product Form
  const handleCategoryChange = (catName: string) => {
    const matched = categories.find(
      (c) => c.name === catName && (c.page || 'Shop').toLowerCase() === formData.page.toLowerCase()
    );
    setFormData((prev) => ({
      ...prev,
      category: catName,
      categoryId: matched?.id || '',
    }));
  };

  // Stage product images locally (uploaded to Cloudinary on form submit)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        showToast('Please select valid image files (PNG, JPG, WEBP).', 'error');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        showToast(
          `"${file.name}" exceeds 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
          'error'
        );
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
    }

    const stagedItems: MediaItem[] = files.map((file) => ({
      url: URL.createObjectURL(file),
      file,
    }));

    setFormData((prev) => {
      const merged = [...prev.galleryImages, ...stagedItems];
      return {
        ...prev,
        galleryImages: merged,
        frontImage: merged[0]?.url || '',
        backImage: merged[1]?.url || merged[0]?.url || '',
      };
    });

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveGalleryImage = (idx: number) => {
    setFormData((prev) => {
      const removed = prev.galleryImages[idx];
      if (removed?.file && removed.url.startsWith('blob:')) {
        URL.revokeObjectURL(removed.url);
      }
      const next = prev.galleryImages.filter((_, i) => i !== idx);
      return {
        ...prev,
        galleryImages: next,
        frontImage: next[0]?.url || '',
        backImage: next[1]?.url || next[0]?.url || '',
      };
    });
  };

  // Stage product video locally (uploaded to Cloudinary on form submit)
  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      showToast('Please select a valid video file (MP4, WEBM, MOV).', 'error');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      showToast(
        `Video exceeds 25 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
        'error'
      );
      if (videoInputRef.current) videoInputRef.current.value = '';
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setFormData((prev) => {
      if (prev.video?.file && prev.video.url.startsWith('blob:')) {
        URL.revokeObjectURL(prev.video.url);
      }
      return {
        ...prev,
        video: { url: previewUrl, file },
      };
    });

    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  // Color Variant Helpers
  const handleAddColorVariant = () => {
    setFormData((prev) => ({
      ...prev,
      colors: [...prev.colors, { name: '', hex: '#093624', images: [] }],
    }));
  };

  const handleRemoveColorVariant = (idx: number) => {
    setFormData((prev) => {
      const target = prev.colors[idx];
      target?.images.forEach((img) => {
        if (img.file && img.url.startsWith('blob:')) URL.revokeObjectURL(img.url);
      });
      return {
        ...prev,
        colors: prev.colors.filter((_, i) => i !== idx),
      };
    });
  };

  const handleColorNameChange = (idx: number, rawName: string) => {
    const matchedHex = COLOR_NAME_TO_HEX[rawName.trim().toLowerCase()];
    setFormData((prev) => ({
      ...prev,
      colors: prev.colors.map((c, i) =>
        i === idx ? { ...c, name: rawName, ...(matchedHex ? { hex: matchedHex } : {}) } : c
      ),
    }));
  };

  const handleColorHexChange = (idx: number, hex: string) => {
    setFormData((prev) => ({
      ...prev,
      colors: prev.colors.map((c, i) => (i === idx ? { ...c, hex } : c)),
    }));
  };

  const handleColorImagesUpload = (
    idx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        showToast('Please select valid image files (PNG, JPG, WEBP).', 'error');
        e.target.value = '';
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        showToast(`"${file.name}" exceeds 10 MB limit.`, 'error');
        e.target.value = '';
        return;
      }
    }

    const stagedItems: MediaItem[] = files.map((file) => ({
      url: URL.createObjectURL(file),
      file,
    }));

    setFormData((prev) => ({
      ...prev,
      colors: prev.colors.map((c, i) =>
        i === idx ? { ...c, images: [...c.images, ...stagedItems] } : c
      ),
    }));
    e.target.value = '';
  };

  const handleRemoveColorImage = (colorIdx: number, imgIdx: number) => {
    setFormData((prev) => ({
      ...prev,
      colors: prev.colors.map((c, i) => {
        if (i !== colorIdx) return c;
        const removed = c.images[imgIdx];
        if (removed?.file && removed.url.startsWith('blob:')) {
          URL.revokeObjectURL(removed.url);
        }
        return { ...c, images: c.images.filter((_, j) => j !== imgIdx) };
      }),
    }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Product name is required', 'error');
      return;
    }

    if (!formData.price || Number(formData.price) <= 0) {
      showToast('Please enter a valid price', 'error');
      return;
    }

    if (!formData.page) {
      showToast('Please select a page placement', 'error');
      return;
    }

    if (!formData.category) {
      showToast(`Please select a category for page ${formData.page}`, 'error');
      return;
    }

    const hasAnyImage =
      formData.galleryImages.length > 0 ||
      formData.colors.some((c) => c.images.length > 0);

    if (!hasAnyImage) {
      showToast('Product image is required', 'error');
      return;
    }

    setIsSaving(true);
    try {
      // 1. Upload all staged product gallery images to Cloudinary
      const resolvedGalleryUrls = await Promise.all(
        formData.galleryImages.map(async (item) =>
          item.file ? await uploadFileToCloudinary(item.file) : item.url
        )
      );

      // 2. Upload staged video if any
      let resolvedVideoUrl: string | undefined;
      if (formData.video) {
        resolvedVideoUrl = formData.video.file
          ? await uploadFileToCloudinary(formData.video.file)
          : formData.video.url;
      }

      // 3. Upload staged color variant images
      const activeColors = formData.colors.filter(
        (c) => c.name.trim() || c.hex.trim() || c.images.length > 0
      );
      const formattedColors = await Promise.all(
        activeColors.map(async (c, idx) => {
          const urls = await Promise.all(
            c.images.map(async (item) =>
              item.file ? await uploadFileToCloudinary(item.file) : item.url
            )
          );
          return {
            name: c.name.trim() || `Color ${idx + 1}`,
            hex: c.hex.trim() || '#093624',
            image: urls[0] || undefined,
            images: urls.length > 0 ? urls : undefined,
          };
        })
      );

      const resolvedFrontImage =
        resolvedGalleryUrls[0] || formattedColors.find((c) => c.image)?.image || '';
      const resolvedBackImage =
        resolvedGalleryUrls[1] ||
        formattedColors.find((c) => c.images && c.images.length > 1)?.images?.[1] ||
        resolvedFrontImage;

      const resolvedBrand = formData.brand || brands[0]?.name || 'Reshans Atelier';
      const resolvedFabric = formData.fabric || '100% Cotton';
      const resolvedFit = formData.fit || 'Regular Fit';
      const resolvedSizes = formData.sizes.length > 0 ? formData.sizes : ['S', 'M', 'L', 'XL'];
      const resolvedStock = formData.stockCount === '' ? 0 : Number(formData.stockCount);

      const payload = {
        name: formData.name.trim(),
        page: formData.page,
        category: formData.category,
        categoryId: formData.categoryId,
        brand: resolvedBrand,
        price: Number(formData.price),
        originalPrice: formData.originalPrice ? Number(formData.originalPrice) : undefined,
        discount: formData.discount || undefined,
        badge: formData.badge,
        frontImage: resolvedFrontImage,
        backImage: resolvedBackImage,
        galleryImages: resolvedGalleryUrls.length > 0 ? resolvedGalleryUrls : undefined,
        video: resolvedVideoUrl,
        description: formData.description.trim(),
        fabric: resolvedFabric,
        fit: resolvedFit,
        sizes: resolvedSizes,
        colors: formattedColors,
        inStock: formData.inStock,
        stockCount: resolvedStock,
        isTrending: formData.isTrending,
        isBestSeller: formData.isBestSeller,
        isNewArrival: formData.isNewArrival,
        department: (formData.page === 'Men'
          ? 'men'
          : formData.page === 'Women'
          ? 'women'
          : 'all') as 'men' | 'women' | 'all',
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
      } else {
        await addProduct({
          ...payload,
          rating: 5,
          reviewsCount: 1,
        });
      }

      setIsModalOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to save product media', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Filter products
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesPage =
      selectedPageFilter === 'all' ||
      (p.page || 'Shop').toLowerCase() === selectedPageFilter.toLowerCase();

    const matchesCat = selectedCategory === 'all' || p.category === selectedCategory;

    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'in_stock' && p.inStock) ||
      (stockFilter === 'out_of_stock' && !p.inStock);

    return matchesSearch && matchesPage && matchesCat && matchesStock;
  });

  const availableSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

  const toggleSize = (size: string) => {
    setFormData((prev) => ({
      ...prev,
      sizes: prev.sizes.includes(size)
        ? prev.sizes.filter((s) => s !== size)
        : [...prev.sizes, size],
    }));
  };

  return (
    <div className="space-y-6">
      {/* 1. Header with Filters & Add Button */}
      <div className="bg-white border border-[#EBEBEB] p-4 sm:p-5 rounded-xs shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products by name, SKU..."
            className="w-full pl-9 pr-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] text-xs font-satoshi rounded-xs text-[#141414] focus:outline-none focus:border-[#093624]"
          />
        </div>

        {/* Dropdowns & CTA */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Page Filter */}
          <select
            value={selectedPageFilter}
            onChange={(e) => setSelectedPageFilter(e.target.value)}
            className="px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] text-xs font-satoshi-med rounded-xs text-[#141414] focus:outline-none focus:border-[#093624]"
          >
            <option value="all">All Pages</option>
            {PAGE_OPTIONS.map((pg) => (
              <option key={pg} value={pg}>
                {pg === 'Women' ? "Reshan's She" : pg} Page
              </option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] text-xs font-satoshi-med rounded-xs text-[#141414] focus:outline-none focus:border-[#093624]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({c.page || 'Shop'})
              </option>
            ))}
          </select>

          {/* Stock Filter */}
          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as any)}
            className="px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] text-xs font-satoshi-med rounded-xs text-[#141414] focus:outline-none focus:border-[#093624]"
          >
            <option value="all">All Availability</option>
            <option value="in_stock">In Stock Only</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>

          {/* Add Product Button */}
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2 bg-[#093624] hover:opacity-90 text-[#F9F295] rounded-xs text-xs font-satoshi-bold uppercase tracking-wider flex items-center gap-2 transition-opacity cursor-pointer shadow-xs"
          >
            <Plus size={16} />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* 2. Products Data Table */}
      <div className="bg-white border border-[#EBEBEB] rounded-xs shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-[#EBEBEB] flex items-center justify-between">
          <div className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
            Catalog Products ({filteredProducts.length} items)
          </div>
          <span className="text-[11px] text-gray-500 font-satoshi">
            Changes immediately synchronize with customer store
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-satoshi">
            <thead className="bg-[#F9F9F9] text-brand-body uppercase font-satoshi-bold text-[10px] tracking-wider border-b border-[#EBEBEB]">
              <tr>
                <th className="py-3 px-4">Product Details</th>
                <th className="py-3 px-4">Placement (Page / Category)</th>
                <th className="py-3 px-4">Brand</th>
                <th className="py-3 px-4">Price (BDT ৳)</th>
                <th className="py-3 px-4">Stock Units</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50/80 transition-colors">
                  {/* Product Details */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-14 bg-gray-100 rounded-xs overflow-hidden shrink-0 border border-gray-100">
                        {p.frontImage ? (
                          <img
                            src={p.frontImage}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <ImageIcon size={18} />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-satoshi-bold text-[#141414] truncate max-w-[200px]">
                          {p.name}
                        </h4>
                        <span className="text-[10px] text-gray-400 font-mono block">
                          SKU: {p.sku || p.id}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Placement (Page / Category) */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="px-1.5 py-0.5 bg-[#093624] text-[#F9F295] font-satoshi-bold text-[10px] rounded-xs uppercase">
                        {p.page || 'Shop'}
                      </span>
                      <span className="font-satoshi-bold text-[#141414] text-xs">
                        {p.category}
                      </span>
                    </div>
                  </td>

                  {/* Brand */}
                  <td className="py-3 px-4">
                    <div className="text-gray-700 font-satoshi">{p.brand || 'Reshans Atelier'}</div>
                  </td>

                  {/* Price */}
                  <td className="py-3 px-4">
                    <div className="font-satoshi-bold text-[#093624] tabular-nums">
                      {formatPrice(p.price)}
                    </div>
                    {p.originalPrice && p.originalPrice > p.price && (
                      <div className="text-[10px] text-gray-400 line-through">
                        {formatPrice(p.originalPrice)}
                      </div>
                    )}
                  </td>

                  {/* Stock Units */}
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-satoshi-bold rounded-xs ${
                        p.inStock
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {p.inStock ? `${p.stockCount ?? 20} in stock` : 'Out of stock'}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-1 text-gray-500 hover:text-[#093624] cursor-pointer"
                        title="Edit Product"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(p.id)}
                        className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                        title="Delete Product"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xs border border-[#EBEBEB] shadow-2xl max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-[#EBEBEB] flex items-center justify-between bg-[#093624] text-white">
              <h3 className="text-base font-bold font-satoshi-bold text-white!">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-white/70 hover:text-white rounded-xs hover:bg-white/10 cursor-pointer"
              >
                <AlertCircle size={18} className="hidden" />
                <span>✕</span>
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Product Name */}
              <div>
                <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Slim-Fit Cotton Crew in Waffle"
                  className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                />
              </div>

              {/* Brand selection */}
              <div>
                <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                  Brand / Label
                </label>
                <select
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                >
                  <option value="">Select Brand</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Pricing in BDT */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                    Price (BDT ৳) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.price}
                    placeholder="e.g. 3500"
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData({ ...formData, price: val === '' ? '' : Number(val) });
                    }}
                    className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                    Original Price (৳)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formData.originalPrice}
                    placeholder="e.g. 4200"
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData({ ...formData, originalPrice: val === '' ? '' : Number(val) });
                    }}
                    className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                    Discount Badge
                  </label>
                  <input
                    type="text"
                    value={formData.discount}
                    onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                    placeholder="e.g. -20%"
                    className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                  />
                </div>
              </div>

              {/* Product Media Upload (Image + Video) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Image Upload Card (Single or Multiple Style/Angle Photos) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
                      Product Images *
                    </label>
                    <span className="text-[10px] font-satoshi-med text-gray-500">
                      Max 10 MB each
                    </span>
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    className="hidden"
                    id="prod-image-file"
                  />

                  {formData.galleryImages.length > 0 ? (
                    <div className="min-h-36 p-2.5 rounded-xs border border-[#EBEBEB] bg-[#F9F9F9] flex flex-wrap gap-2 items-center">
                      {formData.galleryImages.map((imgItem, idx) => (
                        <div
                          key={idx}
                          className="relative w-16 h-20 rounded-xs overflow-hidden border border-gray-200 bg-white group shrink-0"
                        >
                          <img
                            src={imgItem.url}
                            alt={`Product ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {idx === 0 && (
                            <span className="absolute bottom-0 inset-x-0 bg-[#093624]/85 text-[#F9F295] text-[9px] font-satoshi-bold text-center py-0.5">
                              Cover
                            </span>
                          )}
                          {idx === 1 && (
                            <span className="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[9px] font-satoshi-bold text-center py-0.5">
                              Hover
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveGalleryImage(idx)}
                            className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            aria-label="Remove image"
                          >
                            <X size={10} />
                          </button>
                        </div>
                      ))}

                      <label
                        htmlFor="prod-image-file"
                        className="w-16 h-20 border-2 border-dashed border-gray-300 hover:border-[#093624] rounded-xs flex flex-col items-center justify-center gap-1 text-gray-500 hover:text-[#093624] cursor-pointer transition-colors shrink-0"
                      >
                        <Plus size={16} />
                        <span className="text-[10px] font-satoshi-bold">Add</span>
                      </label>
                    </div>
                  ) : (
                    <label
                      htmlFor="prod-image-file"
                      className="h-36 border-2 border-dashed border-gray-300 hover:border-[#093624] bg-[#F9F9F9] hover:bg-[#093624]/5 rounded-xs flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#093624]/10 text-[#093624] flex items-center justify-center">
                        <ImageIcon size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-satoshi-bold text-[#141414]">
                          Click to upload images
                        </p>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          PNG, JPG, WEBP (1 or multiple)
                        </p>
                      </div>
                    </label>
                  )}
                </div>

                {/* Video Upload Card */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
                      Product Video
                    </label>
                    <span className="text-[10px] font-satoshi-med text-gray-500">
                      Max 25 MB
                    </span>
                  </div>
                  <input
                    type="file"
                    ref={videoInputRef}
                    accept="video/*"
                    onChange={handleVideoUpload}
                    className="hidden"
                    id="prod-video-file"
                  />

                  {formData.video ? (
                    <div className="relative h-36 rounded-xs border border-[#EBEBEB] bg-black overflow-hidden group">
                      <video
                        src={formData.video.url}
                        controls
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <label
                          htmlFor="prod-video-file"
                          className="px-2.5 py-1 bg-white text-[#141414] text-[10px] font-satoshi-bold rounded-xs cursor-pointer hover:bg-[#F9F295] transition-colors flex items-center gap-1 shadow-xs"
                        >
                          <Upload size={11} />
                          <span>Replace</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setFormData((prev) => {
                              if (prev.video?.file && prev.video.url.startsWith('blob:')) {
                                URL.revokeObjectURL(prev.video.url);
                              }
                              return { ...prev, video: null };
                            })
                          }
                          className="p-1 bg-red-600 text-white rounded-xs cursor-pointer hover:bg-red-700 transition-colors shadow-xs"
                          aria-label="Remove video"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="prod-video-file"
                      className="h-36 border-2 border-dashed border-gray-300 hover:border-[#093624] bg-[#F9F9F9] hover:bg-[#093624]/5 rounded-xs flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#093624]/10 text-[#093624] flex items-center justify-center">
                        <Video size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-satoshi-bold text-[#141414]">
                          Click to upload video
                        </p>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          MP4, WEBM, MOV
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </div>

              {/* Color Variants (Color Picker / Hex / Name + Multiple Photos per Color) */}
              <div className="p-4 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-satoshi-bold uppercase tracking-wider text-brand-body">
                    Color Variants
                  </label>
                  <button
                    type="button"
                    onClick={handleAddColorVariant}
                    className="px-3 py-1 bg-[#093624] text-[#F9F295] text-[11px] font-satoshi-bold rounded-xs flex items-center gap-1 hover:opacity-90 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Add Color</span>
                  </button>
                </div>

                {formData.colors.length > 0 && (
                  <div className="space-y-3">
                    {formData.colors.map((color, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-white border border-[#EBEBEB] rounded-xs space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Color Picker */}
                          <input
                            type="color"
                            value={/^#[0-9A-Fa-f]{6}$/.test(color.hex) ? color.hex : '#093624'}
                            onChange={(e) => handleColorHexChange(idx, e.target.value.toUpperCase())}
                            className="w-8 h-8 rounded-xs border border-gray-300 cursor-pointer p-0.5 bg-white shrink-0"
                            title="Pick color"
                          />

                          {/* Hex Code Input */}
                          <input
                            type="text"
                            maxLength={7}
                            value={color.hex}
                            onChange={(e) => handleColorHexChange(idx, e.target.value)}
                            placeholder="#093624"
                            className="w-24 px-2.5 py-1.5 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-mono text-[#141414] focus:outline-none focus:border-[#093624]"
                          />

                          {/* Color Name Input */}
                          <input
                            type="text"
                            value={color.name}
                            onChange={(e) => handleColorNameChange(idx, e.target.value)}
                            placeholder="Color name (e.g. Black, Maroon)"
                            className="flex-1 min-w-[140px] px-2.5 py-1.5 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi text-[#141414] focus:outline-none focus:border-[#093624]"
                          />

                          {/* Upload Photos for this Color */}
                          <label className="px-2.5 py-1.5 bg-[#093624]/10 hover:bg-[#093624]/20 text-[#093624] text-[11px] font-satoshi-bold rounded-xs cursor-pointer flex items-center gap-1 transition-colors shrink-0">
                            <Upload size={12} />
                            <span>Add Photos</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={(e) => handleColorImagesUpload(idx, e)}
                              className="hidden"
                            />
                          </label>

                          {/* Remove Color Row */}
                          <button
                            type="button"
                            onClick={() => handleRemoveColorVariant(idx)}
                            className="p-1.5 text-gray-400 hover:text-red-600 cursor-pointer"
                            aria-label="Remove color"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        {/* Uploaded Photos for this Color */}
                        {color.images.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {color.images.map((imgItem, imgIdx) => (
                              <div
                                key={imgIdx}
                                className="relative w-14 h-16 rounded-xs overflow-hidden border border-gray-200 group"
                              >
                                <img
                                  src={imgItem.url}
                                  alt={`${color.name || 'Color'} ${imgIdx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveColorImage(idx, imgIdx)}
                                  className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  aria-label="Remove photo"
                                >
                                  <X size={10} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Fabric & Fit fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                    Fabric / Material
                  </label>
                  <select
                    value={formData.fabric}
                    onChange={(e) => setFormData({ ...formData, fabric: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                  >
                    <option value="">Select Fabric</option>
                    {FABRIC_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                    Garment Fit
                  </label>
                  <select
                    value={formData.fit}
                    onChange={(e) => setFormData({ ...formData, fit: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                  >
                    <option value="">Select Fit</option>
                    {FIT_OPTIONS.map((fit) => (
                      <option key={fit} value={fit}>
                        {fit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Sizes Available */}
              <div>
                <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                  Available Sizes
                </label>
                <div className="flex flex-wrap gap-2">
                  {availableSizes.map((size) => {
                    const isSelected = formData.sizes.includes(size);
                    return (
                      <button
                        type="button"
                        key={size}
                        onClick={() => toggleSize(size)}
                        className={`px-3 py-1 text-xs font-satoshi-bold border rounded-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#093624] text-[#F9F295] border-[#093624]'
                            : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Stock and Availability */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                <div>
                  <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                    Stock Quantity
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.stockCount}
                    placeholder="e.g. 20"
                    onChange={(e) => {
                      const val = e.target.value;
                      const count = val === '' ? '' : Number(val);
                      setFormData({
                        ...formData,
                        stockCount: count,
                        inStock: count === '' ? formData.inStock : count > 0,
                      });
                    }}
                    className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                  />
                </div>

                <div className="flex items-center gap-3 pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-satoshi-bold text-[#141414]">
                    <input
                      type="checkbox"
                      checked={formData.inStock}
                      onChange={(e) => setFormData({ ...formData, inStock: e.target.checked })}
                      className="accent-[#093624] w-4 h-4 rounded-xs"
                    />
                    <span>Available in Stock</span>
                  </label>
                </div>
              </div>

              {/* Product Description */}
              <div>
                <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                  Product Description
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  placeholder="Write product description..."
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F9F9F9] border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                />
              </div>

              {/* Product Placement (Page & Category) */}
              <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-xs space-y-3">
                <h4 className="text-xs font-satoshi-bold uppercase tracking-wider text-[#093624]">
                  Product Placement
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* First dropdown: Select Page */}
                  <div>
                    <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                      Select Page *
                    </label>
                    <select
                      required
                      value={formData.page}
                      onChange={(e) => handlePageChange(e.target.value as any)}
                      className="w-full px-3 py-2 bg-white border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624]"
                    >
                      <option value="">Select Page</option>
                      {PAGE_OPTIONS.map((pg) => (
                        <option key={pg} value={pg}>
                          {pg === 'Women' ? "Reshan's She" : pg}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Second dropdown: Select Category */}
                  <div>
                    <label className="block text-xs font-satoshi-bold uppercase tracking-wider text-brand-body mb-1">
                      Select Category *
                    </label>
                    <select
                      required
                      value={formData.category}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      disabled={!formData.page}
                      className="w-full px-3 py-2 bg-white border border-[#EBEBEB] rounded-xs text-xs font-satoshi focus:outline-none focus:border-[#093624] disabled:opacity-60"
                    >
                      {!formData.page ? (
                        <option value="">Select a page first</option>
                      ) : pageCategories.length === 0 ? (
                        <option value="">No categories found</option>
                      ) : (
                        <>
                          <option value="">Select Category</option>
                          {pageCategories.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EBEBEB]">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 text-xs font-satoshi-bold uppercase tracking-wider text-gray-700 hover:bg-gray-100 rounded-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2 bg-[#093624] hover:opacity-90 text-[#F9F295] text-xs font-satoshi-bold uppercase tracking-wider rounded-xs transition-opacity cursor-pointer shadow-xs disabled:opacity-70 flex items-center gap-2"
                >
                  {isSaving && <Loader2 size={14} className="animate-spin" />}
                  <span>
                    {isSaving
                      ? 'Saving...'
                      : editingProduct
                      ? 'Save Changes'
                      : 'Create Product'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xs border border-[#EBEBEB] shadow-xl max-w-sm w-full p-6 text-center animate-in fade-in duration-150">
            <div className="w-12 h-12 bg-[#F9F295]/60 text-[#093624] rounded-full flex items-center justify-center mx-auto mb-3">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-base font-bold font-satoshi-bold text-[#141414] mb-1">
              Delete Product?
            </h3>
            <p className="text-xs text-gray-500 font-satoshi mb-5">
              This product will be immediately removed from the customer catalog and shop filters.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 border border-gray-300 text-xs font-satoshi-bold text-gray-700 hover:bg-gray-100 rounded-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteProduct(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-4 py-2 bg-[#141414] hover:bg-black text-[#F9F295] text-xs font-satoshi-bold rounded-xs cursor-pointer shadow-xs"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
